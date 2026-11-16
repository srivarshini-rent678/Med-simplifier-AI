# After Phase 2 — Groq Chat Completions (`openai/gpt-oss-120b`)

Recorded 2026-11-16 on the `swap-anthropic-to-groq` branch, using the **same inputs** as `evidence/before/`
(`text_request.json`, `image_request_sample_rx.png`), Tesseract 5.4.0 installed, and a free Groq API key from `.env`.

| File | What it shows |
|---|---|
| `health_response.json` | `GET /api/health` → 200 |
| `text_response.json` | `POST /api/analyze/text` → 200 in ~1.4 s, explanation written by Groq |
| `image_response_tesseract.json` | `POST /api/analyze/image` → 200 in ~1.6 s, explanation written by Groq |
| `pytest_after_groq.txt` | 22 passed (6 original + 16 new mocked Groq tests; no real key or network used) |
| `COMPARISON.md` | Before and after explanations side by side, plus checks |

## Findings
- `raw_text`, `entities` and `interactions` are **identical** to `evidence/before/` for both inputs. Only `explanation` changed,
  because only the LLM step was replaced.
- Text input: the Groq explanation covers all 5 drugs, their doses, and both interactions with their severity.
- Image input: the LLM repeats what upstream gives it. It repeats OCR's wrong **860 mg** for Dolo (the image says 650 mg),
  but for Azithral's garbled "00 mg" it says "dosage not shown" instead of inventing a value.
  The LLM cannot correct OCR errors. That is by design: it only explains already-extracted data.
- No API key appears in any response or in the server log.
