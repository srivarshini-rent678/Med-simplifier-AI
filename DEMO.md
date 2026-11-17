# 🎬 5-Minute Live Demo Guide & Viva Q&A

## Pre-Demo Checklist (1 minute before starting)

1. **Warm the openFDA cache** so drug lookups are instant (~1.4s total):
   ```bash
   python scripts/warm_openfda_cache.py
   ```
   *(Confirms 26/32 generics cached from openFDA in `data/openfda_cache.json`.)*
2. **Build the frontend** (if not already built):
   ```bash
   cd frontend && npm run build && cd ..
   ```
3. **Start the server:**
   ```bash
   uvicorn app.main:app --reload
   ```
4. Open **http://127.0.0.1:8000** in one tab and **http://127.0.0.1:8000/legacy** in a second tab for comparison.

---

## 5-Minute Demo Script

### Minute 1 — The Problem & Architecture ("Why this isn't just a ChatGPT wrapper")
- Show the main dashboard at **http://127.0.0.1:8000**.
- Explain the core design principle: **the LLM never decides what drug was prescribed or whether an interaction exists**.
- Upstream stages are 100% deterministic:
  1. **OCR** (`pytesseract` + image preprocessing)
  2. **NER** (`ner_extractor.py` — brand-to-generic dictionary + fuzzy match + regex dosage/frequency)
  3. **openFDA enrichment** (`openfda_client.py` — live official FDA drug labels with local fallback)
  4. **Pairwise interaction check** (`interaction_checker.py` — deterministic rule lookup)
  5. **Groq LLM** (`llm_explainer.py` — `openai/gpt-oss-120b` only phrases the verified structured output into plain language, with an offline template fallback).

### Minute 2 — Text Analysis, Drug Interactions & openFDA Badges
- Click **Paste Text** (or choose the **Blood thinner + painkiller (major interaction)** preset):
  ```text
  Tab Warfarin 5mg OD
  Tab Ecosprin 75mg HS
  Tab Atorva 10mg HS
  Tab Pan 40mg BBF
  Tab Glycomet 500mg BD
  ```
- Click **Simplify prescription**.
- Point out on the results dashboard:
  - **Safety banner:** Immediately flags **Major: Warfarin + Aspirin** (bleeding risk) at the top.
  - **Medicine cards:** Brand → generic mapping (`Ecosprin` → `aspirin`, `Glycomet` → `metformin`) and **openFDA** source badges showing the official FDA label used.
  - **Daily Schedule:** Translates `BBF`, `OD`, `BD`, `HS` into Morning (before breakfast), Afternoon, Evening, and Bedtime slots.

### Minute 3 — Image Upload & Fixing Real OCR Errors ("Review & Correct")
- Upload `sample_images/sample_rx.png`.
- Point out that real Tesseract OCR reads all 4 medicines (`Dolo`, `Augmentin`, `Pan-D`, `Azithral`), **but** misreads `Dolo 650mg` as `Dolo860mg` (**860 mg**) and `Azithral 500mg` as `00 mg`.
- Open the **Review & Correct** panel, fix `Dolo860mg` → `Dolo 650mg` and `AzithralS00mg ODx3` → `Azithral 500mg OD`, and click **Re-analyze corrected text**.
- Show that the doses and daily schedule immediately update to **650 mg** and **500 mg OD**.

### Minute 4 — Safety on Unreadable Images (HTTP 422 vs. Original Silent Bug)
- Upload `sample_images/no_text.png` (an image with no text).
- Show the clear error banner: *"No readable text was found in the image"* (HTTP 422 `no_text`) with a button to switch to **Paste Text**.
- Mention the critical safety fix over `v0-original`: the original code caught OCR errors and silently returned **HTTP 200 with a hardcoded fake Warfarin prescription**, which could mislead a patient into thinking they were prescribed a blood thinner.

### Minute 5 — Print / Save PDF, History, Legacy Comparison & Tests
- Click **Print / Save PDF** to show the clean print stylesheet, or show **Recent analyses** in the header (stored locally in `localStorage`).
- Briefly switch to the **/legacy** tab to show the before/after UI transformation.
- Run the automated test suite in the terminal:
  ```bash
  python -m pytest tests/
  ```
  *(71 tests covering NER, interactions, OCR 422 error codes, Groq mocked responses/retries, openFDA caching/aliases/deadlines, and routes.)*

---

## Common Viva / Interview Questions & Answers

### 1. Why not send the prescription image or text directly to an LLM?
An LLM can hallucinate drug names, invent dosages, or miss a drug-drug interaction between two Indian brand names (e.g., *Ecosprin* + *Warfarin*). By keeping brand-to-generic resolution, FDA label retrieval, and pairwise interaction checking deterministic, the safety findings are reproducible and unit-testable. The LLM only rewrites verified JSON into patient-friendly sentences.

### 2. What happens if Groq or openFDA is down, rate-limited, or has no API key?
- **Groq:** If `GROQ_API_KEY` is unset, times out, or returns an error (after a single bounded retry on HTTP 429), `llm_explainer.py` automatically falls back to `_template_fallback()`, producing a complete markdown summary offline.
- **openFDA:** Lookups run in parallel threads with an **8-second overall deadline** and a **30-day local cache** (`data/openfda_cache.json`). Any network error, timeout, or non-US drug automatically falls back to `GENERIC_INFO` in `data/drug_database.py` (tagged `source: "local"`). Failed network requests are never cached so the next run can retry.

### 3. Why did openFDA find 26 out of 32 generics instead of all 32?
openFDA indexes US FDA drug labels. First, Indian/British generic names differ from US names (`paracetamol` → `acetaminophen`, `salbutamol` → `albuterol`, `clavulanic acid` → `clavulanate`), which we handle with an alias map in `app/openfda_client.py`. Second, 6 entries in our database (`domperidone`, `norfloxacin`, `pheniramine`, `phenylephrine` single-ingredient oral, `theophylline+etophylline`, and `pantoprazole+domperidone`) either aren't marketed in the US or have no matching single-ingredient US label, so they cleanly fall back to local descriptions.

### 4. What was the most important bug you fixed from the original project?
In `v0-original`, `ocr_processor.py` had a fallback that returned a hardcoded prescription (`Warfarin 5mg`, `Ecosprin 75mg`, `Atorva 10mg`) with HTTP 200 whenever Tesseract was missing or an image contained no readable text. In a medical literacy app, showing someone medicines they were never prescribed is dangerous. We replaced that with structured `OCRError` exceptions mapped to **HTTP 422** (`ocr_unavailable`, `invalid_image`, `no_text`, `ocr_failed`) and added 14 unit tests in `tests/test_ocr.py` to guarantee fake sample data is never returned.

### 5. How does the app handle OCR misreads on real prescription photos?
Even on clean printed prescriptions (`sample_images/sample_rx.png`), Tesseract misreads `Dolo 650mg` as `Dolo860mg` (860 mg). Because the LLM only sees upstream structured output, it cannot guess that 860 mg was meant to be 650 mg. To solve this safely, the React UI displays the extracted raw OCR text inside an editable **Review & Correct** panel right beside the uploaded image so the user can fix any OCR typo and re-run the analysis immediately.
