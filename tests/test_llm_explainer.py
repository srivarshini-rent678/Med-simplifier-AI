"""Tests for the Groq LLM layer. All HTTP calls are mocked: no real key or network needed."""

import io
import json
import urllib.error

import pytest

from app import llm_explainer

ENTITIES = [{
    "drug_mention": "Dolo", "generic": "paracetamol", "dosage": "650 mg", "frequency": "1-0-1",
    "info": {"class": "Analgesic", "plain": "A common painkiller and fever reducer.", "typical_use": "Fever, pain"},
}]
INTERACTIONS = []


class FakeResponse:
    """Stands in for the object urllib.request.urlopen returns."""
    def __init__(self, payload):
        self._body = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def groq_success(text):
    return FakeResponse({"choices": [{"index": 0, "message": {"role": "assistant", "content": text}}]})


def http_error(code, retry_after=None):
    headers = {"Retry-After": retry_after} if retry_after is not None else {}
    return urllib.error.HTTPError(llm_explainer.GROQ_URL, code, "error", headers, io.BytesIO(b"{}"))


@pytest.fixture
def fake_http(monkeypatch):
    """Replace urlopen with a scripted sequence of responses/errors; record each request."""
    state = {"script": [], "requests": [], "sleeps": []}

    def fake_urlopen(req, timeout=None):
        state["requests"].append(req)
        outcome = state["script"].pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(llm_explainer.urllib.request, "urlopen", fake_urlopen)
    monkeypatch.setattr(llm_explainer.time, "sleep", lambda s: state["sleeps"].append(s))
    monkeypatch.setattr(llm_explainer, "API_KEY", "test-key")
    return state


def test_no_key_uses_template(monkeypatch):
    monkeypatch.setattr(llm_explainer, "API_KEY", None)
    text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)
    assert text.startswith("## What this prescription contains")


def test_success_returns_groq_text_and_sends_correct_request(fake_http):
    fake_http["script"] = [groq_success("  Plain explanation from Groq.  ")]
    text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)

    assert text == "Plain explanation from Groq."
    req = fake_http["requests"][0]
    assert req.full_url == "https://api.groq.com/openai/v1/chat/completions"
    assert req.get_method() == "POST"
    assert req.get_header("Authorization") == "Bearer test-key"
    body = json.loads(req.data)
    assert body["model"] == llm_explainer.MODEL
    assert [m["role"] for m in body["messages"]] == ["system", "user"]
    assert "Dolo" in body["messages"][1]["content"]
    assert body["max_tokens"] == 1024 and "temperature" in body


def test_429_then_success_retries_once(fake_http):
    fake_http["script"] = [http_error(429, retry_after="1"), groq_success("Worked on retry.")]
    text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)

    assert text == "Worked on retry."
    assert len(fake_http["requests"]) == 2
    assert fake_http["sleeps"] == [1.0]


def test_429_twice_falls_back_to_template(fake_http):
    fake_http["script"] = [http_error(429), http_error(429)]
    text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)

    assert len(fake_http["requests"]) == 2          # retried once, no more
    assert text.startswith("## What this prescription contains")
    assert "live LLM call failed" in text


@pytest.mark.parametrize("error", [
    http_error(401),
    http_error(500),
    urllib.error.URLError("no network"),
])
def test_failure_falls_back_to_template(fake_http, error):
    fake_http["script"] = [error]
    text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)

    assert len(fake_http["requests"]) == 1          # only 429 is retried
    assert fake_http["sleeps"] == []
    assert text.startswith("## What this prescription contains")
    assert "live LLM call failed" in text


def test_empty_choices_falls_back_to_template(fake_http):
    fake_http["script"] = [FakeResponse({"choices": []})]
    text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)
    assert text.startswith("## What this prescription contains")
    assert "live LLM call failed" in text


@pytest.mark.parametrize("content", ["", "   \n", None])
def test_empty_content_is_failure_and_logs_warning(fake_http, caplog, content):
    # What gpt-oss-20b really returned: all tokens spent on reasoning, empty content
    fake_http["script"] = [FakeResponse({"choices": [{
        "message": {"role": "assistant", "content": content, "reasoning": "thinking..."},
        "finish_reason": "length"}]})]
    with caplog.at_level("WARNING", logger="app.llm_explainer"):
        text = llm_explainer.generate_explanation(ENTITIES, INTERACTIONS)

    assert text.startswith("## What this prescription contains")
    assert "live LLM call failed" in text
    assert "empty content" in caplog.text and "finish_reason=length" in caplog.text


@pytest.mark.parametrize("model, expected", [
    ("openai/gpt-oss-120b", "low"),
    ("openai/gpt-oss-20b", "low"),
    ("qwen/qwen3.8-27b", None),
])
def test_reasoning_effort_only_sent_to_gpt_oss(monkeypatch, model, expected):
    monkeypatch.setattr(llm_explainer, "MODEL", model)
    body = llm_explainer._request_body(ENTITIES, INTERACTIONS)
    assert body.get("reasoning_effort") == expected
    assert body["model"] == model


def test_default_model_is_gpt_oss_120b():
    # .env leaves LLM_MODEL empty, so the code default applies
    assert llm_explainer.MODEL == "openai/gpt-oss-120b"


def test_retry_wait_is_capped():
    assert llm_explainer._retry_wait(http_error(429, retry_after="60")) == llm_explainer.MAX_RETRY_WAIT
    assert llm_explainer._retry_wait(http_error(429)) == llm_explainer.RETRY_WAIT_SECONDS
