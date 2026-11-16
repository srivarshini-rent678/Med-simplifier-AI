# Baseline ("before") evidence — original code, tag `v0-original`

Recorded 2026-11-16 on Windows 11, running the original code with no changes.

## Environment
- Python 3.14.2 (the only version on this machine). The original pins `Pillow==10.4.0` and
  `pydantic==2.9.2`, which have no Python 3.14 wheels, so the venv used Pillow 13.0.0 and
  pydantic 2.14.3 instead. All other pins are as in `requirements.txt`. Full list: `venv_freeze.txt`.
- `httpx` (needed by FastAPI's TestClient) is missing from `requirements.txt`; installed 0.28.1 in the venv only.
- No `ANTHROPIC_API_KEY` set, so the LLM step used the built-in template fallback.
- Tesseract OCR: first run **not installed** (fallback evidence); installed afterwards
  (v5.4.0.20240606) and the image test re-run with real OCR.

## Files
| File | What it shows |
|---|---|
| `pytest_original.txt` | Tests as shipped: 5 passed, 1 failed (missing `httpx`) |
| `pytest_with_httpx.txt` | Tests after adding `httpx`: 6 passed |
| `health_response.json` | `GET /api/health` → 200 |
| `text_request.json` / `text_response.json` | `POST /api/analyze/text`, 5-drug prescription → 200 |
| `image_request_sample_rx.png` / `image_response_NO_TESSERACT_fallback.json` | `POST /api/analyze/image` without Tesseract → 200, **but fake data** |
| `image_response_tesseract.json` | Same image with Tesseract installed → 200, real OCR (with errors, see below) |

## Key findings
- Text pipeline works: 5 drugs found, 2 interactions (aspirin+warfarin major, atorvastatin+azithromycin moderate).
- Without Tesseract, the image endpoint does **not** read the image. It silently returns a hardcoded
  sample prescription with a `[Demo Mode: ...]` prefix and HTTP 200.
- `test_ocr_processor_resilience` passes even without Tesseract, because the fallback text contains "Warfarin".
- With real Tesseract OCR on `sample_rx.png` (4 drugs), all 4 drugs were found, but:
  - `Dolo 650mg` was read as `Dolo860mg` → reported dose **860 mg (wrong)**
  - `Azithral 500mg OD` was read as `AzithralS00mg ODx3` → dose **"00 mg"**, frequency **missing**
  - `Rx` was read as `Re`
  The pipeline has no check that flags uncertain OCR readings, so wrong doses would reach the patient.
