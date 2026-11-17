# Evidence Index

This directory contains recorded API inputs, outputs, timings, and test runs captured at each phase of the project so every improvement can be compared directly against the original baseline (`v0-original`).

---

## Directory Overview

| Folder | Phase & Branch | What It Records |
|---|---|---|
| [`before/`](./before/README.md) | **Phase 1 — Baseline** (`v0-original`) | Original code behavior before feature changes: missing `httpx` failure (`5 passed, 1 failed`), fix (`6 passed`), silent fake prescription returned on OCR failure (`image_response_NO_TESSERACT_fallback.json`), and real Tesseract OCR misreads (`Dolo 650mg` → `860 mg`). |
| [`after-groq/`](./after-groq/README.md) | **Phase 2 — Anthropic → Groq** (`swap-anthropic-to-groq`) | Identical inputs run with `openai/gpt-oss-120b` via Groq Chat Completions (`~1.4–1.6 s` response time), side-by-side comparison (`COMPARISON.md`), and `22 passed` pytest log. |
| [`after-openfda/`](./after-openfda/README.md) | **Phase 3 — Hardcoded Info → openFDA** (`add-openfda-druginfo`) | Official US FDA label enrichment (`source: "openFDA"` vs `"local"`), cold vs. warm cache latency benchmarks (`5.96 s` cold → `1.41 s` warm), drug-by-drug comparison (`COMPARISON.md`), and `53 passed` pytest log. |

---

## Phase 4 & Final Test Suite Coverage

Phase 4 (OCR HTTP 422 safety fix + React/TypeScript/Tailwind frontend + `/legacy` route) added unit and integration tests directly in `tests/`:

- `tests/test_backend.py` — 6 tests (NER extraction, major/safe interactions, empty input, real sample image OCR, FastAPI endpoints)
- `tests/test_ocr.py` — 14 tests (verifies `invalid_image`, `no_text`, `ocr_unavailable`, `ocr_failed` all return HTTP 422 and never leak hardcoded sample drugs)
- `tests/test_llm_explainer.py` — 16 tests (Groq payload formatting, retry on HTTP 429, fallback on missing key / timeout / malformed JSON)
- `tests/test_openfda_client.py` — 31 tests (query building, India/UK → US alias mapping, combination skipping, 30-day cache TTL, 8-second deadline fallback)
- `tests/test_frontend_routes.py` — 4 tests (`/` serves React build or build instructions, `/legacy` serves original page + `/static/script.js`)

**Total automated tests:** **71 tests** (`python -m pytest tests/`).
