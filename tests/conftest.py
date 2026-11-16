import os
import sys

import pytest

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app import llm_explainer, openfda_client


@pytest.fixture(autouse=True)
def no_real_llm_calls(monkeypatch):
    """Keep the test suite offline: ignore any real GROQ_API_KEY from .env.
    Tests that need a key set a fake one and mock the HTTP call."""
    monkeypatch.setattr(llm_explainer, "API_KEY", None)


@pytest.fixture(autouse=True)
def no_real_openfda_calls(monkeypatch, tmp_path):
    """Keep the test suite offline and away from the real cache file:
    every openFDA request fails (-> local fallback) unless a test mocks it."""
    def offline(url):
        raise OSError("network disabled in tests")
    monkeypatch.setattr(openfda_client, "_http_get", offline)
    monkeypatch.setattr(openfda_client, "CACHE_PATH", str(tmp_path / "openfda_cache.json"))
    monkeypatch.setattr(openfda_client, "_cache", None)
    monkeypatch.setattr(openfda_client, "API_KEY", None)
