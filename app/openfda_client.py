"""
openFDA drug-label lookups for the "what is this medicine for" text.

For each generic name found by the NER layer, we ask the free openFDA
drug label API (https://open.fda.gov/apis/drug/label/) for the official US
label, and map it into the same {class, plain, typical_use} shape the rest of
the app already uses, plus a "source" field ("openFDA" or "local").

Design choices:
- No key needed (about 1,000 requests/day per IP). OPENFDA_API_KEY in .env raises the limit.
- Results are cached in data/openfda_cache.json, so each drug is fetched at most once a month.
- Any problem (no match, timeout, HTTP 429, network error) falls back to the
  hand-curated GENERIC_INFO entry, so the app never breaks because of openFDA.
- openFDA uses US names, so a small alias map translates Indian/UK names
  (paracetamol -> acetaminophen, salbutamol -> albuterol, ...).
"""

import json
import logging
import os
import re
import sys
import threading
import urllib.error
import urllib.parse
import urllib.request
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from datetime import datetime, timedelta, timezone

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from data.drug_database import GENERIC_INFO

try:
    from dotenv import load_dotenv
    load_dotenv()  # reads .env if present; never overrides variables already set
except ImportError:
    pass

API_URL = "https://api.fda.gov/drug/label.json"
API_KEY = os.environ.get("OPENFDA_API_KEY") or None
TIMEOUT_SECONDS = 5           # urllib timeout: per connect / per read, not the whole download
LOOKUP_DEADLINE_SECONDS = 8   # whole lookup (1-2 requests) must finish in this time, else local data
MAX_WORKERS = 5
RESULTS_PER_QUERY = 5         # a few candidates, so we can skip combination products
CACHE_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "openfda_cache.json")
CACHE_TTL = timedelta(days=30)
MAX_SENTENCES = 3
MAX_CHARS = 400

# Generic names used in India/UK -> US generic names used by openFDA
US_NAME = {
    "paracetamol": "acetaminophen",
    "salbutamol": "albuterol",
    "clavulanic acid": "clavulanate",
}

logger = logging.getLogger(__name__)
_cache = None                  # loaded lazily from CACHE_PATH
_cache_lock = threading.Lock()
# Shared pool (not a `with` block): a lookup that misses its deadline keeps running in the
# background and still fills the cache, without making the current request wait for it.
_pool = ThreadPoolExecutor(max_workers=MAX_WORKERS, thread_name_prefix="openfda")


class NoMatch(Exception):
    """openFDA has no label for this drug (it answers HTTP 404)."""


# ---------------------------------------------------------------- HTTP

def _http_get(url):
    """GET a URL and return parsed JSON. Isolated so tests can replace it."""
    req = urllib.request.Request(url, headers={"User-Agent": "MedSimplifier/1.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT_SECONDS) as resp:
        return json.loads(resp.read())


def us_components(generic):
    """'paracetamol+phenylephrine' -> ['acetaminophen', 'phenylephrine']"""
    return [US_NAME.get(p.strip().lower(), p.strip().lower()) for p in generic.split("+")]


def _search_url(parts, oral_only):
    terms = [f'openfda.generic_name:"{p}"' for p in parts]
    if oral_only:
        terms.append('openfda.route:"ORAL"')
    params = {"search": " AND ".join(terms), "limit": RESULTS_PER_QUERY}
    if API_KEY:
        params["api_key"] = API_KEY
    return f"{API_URL}?{urllib.parse.urlencode(params)}"


def _fetch_labels(parts, oral_only):
    try:
        return _http_get(_search_url(parts, oral_only)).get("results") or []
    except urllib.error.HTTPError as exc:
        if exc.code == 404:    # openFDA's answer for "no matching labels"
            return []
        raise


# ---------------------------------------------------------------- choosing a label

def _ingredients(label_generic_name):
    """'ACETAMINOPHEN, CAFFEINE AND ASPIRIN' -> ['acetaminophen', 'caffeine', 'aspirin']"""
    pieces = re.split(r",|\band\b", label_generic_name.lower())
    return [p.strip() for p in pieces if p.strip()]


def _matches(label, parts):
    """True if the label is for exactly these ingredients (salt names like 'sodium' allowed)."""
    names = label.get("openfda", {}).get("generic_name") or []
    if not names or not label.get("indications_and_usage"):
        return False
    ingredients = _ingredients(names[0])
    if len(ingredients) != len(parts):
        return False      # e.g. skip 'SITAGLIPTIN AND METFORMIN' when looking for metformin
    return all(any(re.search(rf"\b{re.escape(p)}\b", ing) for ing in ingredients) for p in parts)


def _pick_label(labels, parts):
    return next((lab for lab in labels if _matches(lab, parts)), None)


# ---------------------------------------------------------------- text cleaning

_HEADING = re.compile(r"^\s*(?:\d+(?:\.\d+)*\s+)?(?:indications\s*(?:and|&)\s*usage|indications|uses?|purposes?)(?:\(s\))?(?![a-z])\s*:?\s*", re.I)


def clean_label_text(text, max_sentences=MAX_SENTENCES, max_chars=MAX_CHARS):
    """Turn a long label section into 2-3 readable sentences."""
    t = text.replace("​", " ")
    t = re.sub(r"[■▪●•·�]", " ", t)       # bullet symbols
    for _ in range(2):                                                    # e.g. "Uses Uses ..."
        t = _HEADING.sub("", t)
    t = re.sub(r"\(\s*\d+(?:\.\d+)*\s*\)", "", t)                         # cross-refs like (1.1)
    t = re.sub(r"(?<=\s)\d+(?:\.\d+)+\s+(?=[A-Z])", "", t)                # sub-headings like 1.1 Hypertension
    t = re.sub(r"\s+", " ", t).strip()
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z])", t)
    out = " ".join(sentences[:max_sentences]).strip()
    if len(out) > max_chars:
        out = out[:max_chars].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return out[:1].upper() + out[1:]


def _to_info(label, generic):
    """Map an openFDA label into the app's {class, plain, typical_use} shape."""
    local = GENERIC_INFO.get(generic, {})
    epc = label.get("openfda", {}).get("pharm_class_epc") or []
    purpose = (label.get("purpose") or [""])[0]
    return {
        "class": " / ".join(c.replace(" [EPC]", "") for c in epc) or local.get("class"),
        "plain": clean_label_text(label["indications_and_usage"][0]),
        "typical_use": clean_label_text(purpose, 1, 120) or local.get("typical_use"),
        "source": "openFDA",
        "fda_label": (label.get("openfda", {}).get("generic_name") or [""])[0].title(),
    }


def local_info(generic):
    """The hand-curated entry, marked as local (or 'none' if we have nothing)."""
    entry = GENERIC_INFO.get(generic)
    return {**entry, "source": "local"} if entry else {"source": "none"}


# ---------------------------------------------------------------- cache

def _load_cache():
    global _cache
    if _cache is None:
        try:
            with open(CACHE_PATH, encoding="utf-8") as f:
                _cache = json.load(f)
        except (OSError, ValueError):
            _cache = {}
    return _cache


def _cache_get(generic):
    with _cache_lock:
        hit = _load_cache().get(generic)
    if not hit:
        return None
    try:
        fresh = datetime.now(timezone.utc) - datetime.fromisoformat(hit["fetched"]) < CACHE_TTL
    except (KeyError, ValueError):
        return None
    return hit if fresh else None


def _cache_put(generic, info):
    with _cache_lock:
        cache = _load_cache()
        cache[generic] = {"fetched": datetime.now(timezone.utc).isoformat(timespec="seconds"), "info": info}
        try:
            with open(CACHE_PATH, "w", encoding="utf-8") as f:
                json.dump(cache, f, indent=2, ensure_ascii=False)
        except OSError as exc:
            logger.warning("Could not write openFDA cache: %s", exc)


# ---------------------------------------------------------------- public API

def lookup(generic):
    """Drug info for one generic name: openFDA if possible, else the local entry."""
    generic = generic.lower().strip()
    cached = _cache_get(generic)
    if cached:
        return cached["info"] or local_info(generic)    # info None = cached "no match"

    parts = us_components(generic)
    try:
        label = _pick_label(_fetch_labels(parts, oral_only=True), parts)
        if label is None:                                # e.g. inhaler-only drugs
            label = _pick_label(_fetch_labels(parts, oral_only=False), parts)
    except Exception as exc:                             # timeout, 429, network, bad JSON
        logger.warning("openFDA lookup failed for %s (%s); using local data", generic, exc)
        return local_info(generic)                       # not cached: try again next time

    if label is None:
        _cache_put(generic, None)                        # genuine "not found": remember it
        return local_info(generic)
    info = _to_info(label, generic)
    _cache_put(generic, info)
    return info


def enrich_entities(entities, deadline_seconds=None):
    """Set e['info'] for every entity (entities keep their original order).

    Each distinct drug is looked up concurrently (up to MAX_WORKERS at once).
    Every lookup must finish within the deadline (default LOOKUP_DEADLINE_SECONDS,
    counted from when it was requested); a lookup that is too slow gets the local
    entry instead, while its download carries on in the background to fill the cache.
    """
    deadline_seconds = LOOKUP_DEADLINE_SECONDS if deadline_seconds is None else deadline_seconds
    generics = list(dict.fromkeys(e["generic"] for e in entities))   # distinct, first-seen order
    started = time.monotonic()
    futures = {g: _pool.submit(lookup, g) for g in generics}

    infos = {}
    for g, future in futures.items():
        remaining = max(0.0, started + deadline_seconds - time.monotonic())
        try:
            infos[g] = future.result(timeout=remaining)
        except FutureTimeout:
            logger.warning("openFDA lookup for %s exceeded %ss; using local data", g, deadline_seconds)
            infos[g] = local_info(g)
        except Exception as exc:                          # lookup() already catches; belt and braces
            logger.warning("openFDA lookup for %s failed (%s); using local data", g, exc)
            infos[g] = local_info(g)

    for e in entities:
        e["info"] = dict(infos[e["generic"]])
    return entities
