"""Tests for the openFDA client. All HTTP is mocked (see conftest.py): no network is used."""

import io
import json
import socket
import threading
import time
import urllib.error
import urllib.parse

import pytest

from app import openfda_client as fda
from data.drug_database import GENERIC_INFO


def label(generic_name, indications, epc=None, purpose=None, route="ORAL"):
    """A minimal openFDA drug label, shaped like the real API's results[]."""
    lab = {
        "openfda": {"generic_name": [generic_name], "route": [route]},
        "indications_and_usage": [indications],
    }
    if epc:
        lab["openfda"]["pharm_class_epc"] = epc
    if purpose:
        lab["purpose"] = [purpose]
    return lab


def http_error(code):
    return urllib.error.HTTPError(fda.API_URL, code, "error", {}, io.BytesIO(b"{}"))


@pytest.fixture
def fake_fda(monkeypatch):
    """Script the responses to successive openFDA requests; record the queried searches."""
    state = {"script": [], "searches": [], "urls": []}

    def fake_get(url):
        state["urls"].append(url)
        state["searches"].append(urllib.parse.parse_qs(urllib.parse.urlparse(url).query)["search"][0])
        outcome = state["script"].pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return {"results": outcome}

    monkeypatch.setattr(fda, "_http_get", fake_get)
    return state


WARFARIN_LABEL = label(
    "WARFARIN SODIUM",
    "1 INDICATIONS AND USAGE Warfarin sodium tablets are indicated for: Prophylaxis and treatment of venous "
    "thrombosis (1.1). Reduction in the risk of death after myocardial infarction. Second extra sentence. "
    "Fourth sentence that should be trimmed.",
    epc=["Vitamin K Antagonist [EPC]"],
)


# ------------------------------------------------------------------ hit

def test_hit_maps_label_into_same_shape(fake_fda):
    fake_fda["script"] = [[WARFARIN_LABEL]]
    info = fda.lookup("warfarin")

    assert set(info) >= {"class", "plain", "typical_use", "source"}
    assert info["source"] == "openFDA"
    assert info["class"] == "Vitamin K Antagonist"
    assert info["plain"].startswith("Warfarin sodium tablets are indicated for")
    assert "INDICATIONS AND USAGE" not in info["plain"] and "(1.1)" not in info["plain"]
    assert "Fourth sentence" not in info["plain"]                 # trimmed to 3 sentences
    assert info["typical_use"] == GENERIC_INFO["warfarin"]["typical_use"]   # no 'purpose' -> local
    assert 'openfda.generic_name:"warfarin"' in fake_fda["searches"][0]
    assert 'openfda.route:"ORAL"' in fake_fda["searches"][0]


def test_missing_pharm_class_uses_local_class(fake_fda):
    fake_fda["script"] = [[label("METFORMIN HYDROCHLORIDE", "Metformin is indicated for type 2 diabetes.")]]
    assert fda.lookup("metformin")["class"] == GENERIC_INFO["metformin"]["class"]


def test_skips_combination_products(fake_fda):
    # Real openFDA ranks 'SITAGLIPTIN AND METFORMIN' first for "metformin"
    fake_fda["script"] = [[
        label("SITAGLIPTIN AND METFORMIN HYDROCHLORIDE", "ZITUVIMET is a combination..."),
        label("METFORMIN HYDROCHLORIDE", "Metformin hydrochloride tablets are indicated for type 2 diabetes."),
    ]]
    info = fda.lookup("metformin")
    assert info["fda_label"] == "Metformin Hydrochloride"
    assert "ZITUVIMET" not in info["plain"]


def test_otc_label_cleaned_and_purpose_used(fake_fda):
    fake_fda["script"] = [[label("ACETAMINOPHEN", "Uses ■ temporarily relieves minor aches and pains",
                                 purpose="Purpose Pain reliever/fever reducer")]]
    info = fda.lookup("paracetamol")
    assert info["plain"] == "Temporarily relieves minor aches and pains"
    assert info["typical_use"] == "Pain reliever/fever reducer"


def test_use_s_heading_is_stripped():
    assert fda.clean_label_text("Use(s) relieves heartburn") == "Relieves heartburn"


# ------------------------------------------------------------------ aliases

@pytest.mark.parametrize("generic, expected_terms", [
    ("paracetamol", ["acetaminophen"]),
    ("salbutamol", ["albuterol"]),
    ("amoxicillin+clavulanic acid", ["amoxicillin", "clavulanate"]),
    ("warfarin", ["warfarin"]),
])
def test_alias_mapping_uses_us_names(fake_fda, generic, expected_terms):
    fake_fda["script"] = [[], []]           # no match either way; we only inspect the query
    fda.lookup(generic)
    for term in expected_terms:
        assert f'openfda.generic_name:"{term}"' in fake_fda["searches"][0]
    assert "paracetamol" not in fake_fda["searches"][0] and "salbutamol" not in fake_fda["searches"][0]


def test_combination_needs_all_components(fake_fda):
    fake_fda["script"] = [[label("AMOXICILLIN AND CLAVULANATE POTASSIUM", "Indicated for bacterial infections.")]]
    info = fda.lookup("amoxicillin+clavulanic acid")
    assert info["source"] == "openFDA"
    assert fake_fda["searches"][0].count("openfda.generic_name") == 2


# ------------------------------------------------------------------ fallbacks

def test_no_match_falls_back_to_local(fake_fda):
    fake_fda["script"] = [http_error(404), http_error(404)]   # oral, then any route
    info = fda.lookup("domperidone")
    assert info == {**GENERIC_INFO["domperidone"], "source": "local"}
    assert len(fake_fda["searches"]) == 2


def test_no_oral_label_retries_any_route(fake_fda):
    fake_fda["script"] = [[], [label("ALBUTEROL SULFATE", "Indicated for bronchospasm.", route="RESPIRATORY")]]
    info = fda.lookup("salbutamol")
    assert info["source"] == "openFDA"
    assert 'openfda.route' not in fake_fda["searches"][1]


@pytest.mark.parametrize("error", [
    socket.timeout("timed out"),
    TimeoutError("timed out"),
    http_error(429),
    http_error(500),
    urllib.error.URLError("no network"),
    ValueError("bad JSON"),
])
def test_errors_fall_back_to_local_and_are_not_cached(fake_fda, error):
    fake_fda["script"] = [error, [WARFARIN_LABEL]]
    assert fda.lookup("warfarin")["source"] == "local"       # first call fails
    assert fda.lookup("warfarin")["source"] == "openFDA"     # not cached, so retried
    assert len(fake_fda["searches"]) == 2


def test_unknown_drug_with_no_local_data(fake_fda):
    fake_fda["script"] = [[], []]
    assert fda.lookup("pantoprazole+domperidone") == {"source": "none"}


def test_timeout_is_five_seconds():
    assert fda.TIMEOUT_SECONDS == 5


# ------------------------------------------------------------------ cache

def test_cache_hit_avoids_second_request(fake_fda):
    fake_fda["script"] = [[WARFARIN_LABEL]]
    first = fda.lookup("warfarin")
    second = fda.lookup("warfarin")
    assert first == second
    assert len(fake_fda["searches"]) == 1

    saved = json.load(open(fda.CACHE_PATH, encoding="utf-8"))
    assert saved["warfarin"]["info"]["source"] == "openFDA"


def test_cache_survives_restart(fake_fda, monkeypatch):
    fake_fda["script"] = [[WARFARIN_LABEL]]
    fda.lookup("warfarin")
    monkeypatch.setattr(fda, "_cache", None)                 # simulate a new process
    assert fda.lookup("warfarin")["source"] == "openFDA"
    assert len(fake_fda["searches"]) == 1


def test_no_match_is_cached(fake_fda):
    fake_fda["script"] = [[], []]
    fda.lookup("domperidone")
    assert fda.lookup("domperidone")["source"] == "local"
    assert len(fake_fda["searches"]) == 2                    # only the first lookup's 2 requests


def test_expired_cache_is_refetched(fake_fda):
    with open(fda.CACHE_PATH, "w", encoding="utf-8") as f:
        json.dump({"warfarin": {"fetched": "2000-01-01T00:00:00+00:00", "info": {"plain": "old", "source": "openFDA"}}}, f)
    fake_fda["script"] = [[WARFARIN_LABEL]]
    assert fda.lookup("warfarin")["plain"] != "old"


def test_corrupt_cache_file_is_ignored(fake_fda):
    with open(fda.CACHE_PATH, "w", encoding="utf-8") as f:
        f.write("{not json")
    fake_fda["script"] = [[WARFARIN_LABEL]]
    assert fda.lookup("warfarin")["source"] == "openFDA"


# ------------------------------------------------------------------ API key & enrichment

def test_optional_api_key_is_sent(fake_fda, monkeypatch):
    monkeypatch.setattr(fda, "API_KEY", "test-fda-key")
    fake_fda["script"] = [[WARFARIN_LABEL]]
    fda.lookup("warfarin")
    assert "api_key=test-fda-key" in fake_fda["urls"][0]


def test_no_api_key_by_default(fake_fda):
    fake_fda["script"] = [[WARFARIN_LABEL]]
    fda.lookup("warfarin")
    assert "api_key" not in fake_fda["urls"][0]


def _fake_by_drug(slow_drug=None, release=None, calls=None):
    """Fake openFDA: answers instantly per drug; `slow_drug` hangs until `release` is set."""
    labels = {"warfarin": WARFARIN_LABEL, "aspirin": label("ASPIRIN", "For minor aches and pains."),
              "metformin": label("METFORMIN HYDROCHLORIDE", "For type 2 diabetes.")}

    def fake_get(url):
        drug = next(d for d in labels if f'"{d}"' in urllib.parse.unquote_plus(url))
        if calls is not None:
            calls.append((drug, threading.current_thread().name))
        if drug == slow_drug:
            release.wait(10)
        return {"results": [labels[drug]]}
    return fake_get


def test_slow_lookup_hits_deadline_and_uses_local(monkeypatch):
    release = threading.Event()
    monkeypatch.setattr(fda, "_http_get", _fake_by_drug(slow_drug="warfarin", release=release))
    entities = [{"generic": "warfarin"}, {"generic": "aspirin"}]
    start = time.monotonic()
    try:
        fda.enrich_entities(entities, deadline_seconds=0.3)
        elapsed = time.monotonic() - start
    finally:
        release.set()                                    # let the background download finish

    assert elapsed < 2                                   # did not wait for the hanging request
    assert entities[0]["info"]["source"] == "local"      # warfarin: too slow -> fallback
    assert entities[1]["info"]["source"] == "openFDA"    # aspirin: answered in time

    # The slow download keeps running in the background and still fills the cache
    for _ in range(100):
        if "warfarin" in (fda._cache or {}):
            break
        time.sleep(0.02)
    assert fda._cache["warfarin"]["info"]["source"] == "openFDA"


def test_default_deadline_is_eight_seconds():
    assert fda.LOOKUP_DEADLINE_SECONDS == 8


def test_lookups_run_concurrently_and_keep_order(monkeypatch):
    calls = []
    monkeypatch.setattr(fda, "_http_get", _fake_by_drug(calls=calls))
    entities = [{"generic": "metformin"}, {"generic": "warfarin"}, {"generic": "aspirin"}, {"generic": "metformin"}]
    fda.enrich_entities(entities)

    assert [e["generic"] for e in entities] == ["metformin", "warfarin", "aspirin", "metformin"]
    assert [e["info"]["fda_label"] for e in entities] == [
        "Metformin Hydrochloride", "Warfarin Sodium", "Aspirin", "Metformin Hydrochloride"]
    assert sorted(d for d, _ in calls) == ["aspirin", "metformin", "warfarin"]   # each drug once
    assert all(name.startswith("openfda") for _, name in calls)                  # ran in the pool


def test_enrich_entities_sets_info_on_every_entity():
    # conftest makes all requests fail -> every entity gets local data, nothing crashes
    entities = [{"generic": "warfarin"}, {"generic": "aspirin"}, {"generic": "warfarin"}]
    fda.enrich_entities(entities)
    assert all(e["info"]["source"] == "local" for e in entities)
    assert entities[0]["info"] is not entities[2]["info"]     # separate copies
    assert fda.enrich_entities([]) == []
