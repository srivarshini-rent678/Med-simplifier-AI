import os
import sys

import pytest

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app import llm_explainer


@pytest.fixture(autouse=True)
def no_real_llm_calls(monkeypatch):
    """Keep the test suite offline: ignore any real GROQ_API_KEY from .env.
    Tests that need a key set a fake one and mock the HTTP call."""
    monkeypatch.setattr(llm_explainer, "API_KEY", None)
