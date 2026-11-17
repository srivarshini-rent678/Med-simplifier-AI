# 🩺 MedSimplifier — Prescription & Lab Report Simplifier

Upload a photo of a prescription (or paste prescription text) to get a plain-language explanation of every medicine, official drug label descriptions from **openFDA**, a visual daily schedule, and an automatic pairwise drug-interaction check.

Built for patients who receive prescriptions full of abbreviations and unfamiliar brand names, with no easy way to verify what each medicine does or whether their medicines are safe to take together.

---

## Why This Isn't "Just an LLM Wrapper"

| Layer | What it does | LLM involved? |
|---|---|---|
| **1. OCR** (`app/ocr_processor.py`) | Extracts raw text from the prescription image (Tesseract + grayscale/contrast/sharpen preprocessing). Raises a structured `OCRError` (HTTP 422) if no readable text is found — never substitutes fake sample data. | ❌ |
| **2. NER extraction** (`app/ner_extractor.py`) | Maps Indian/international brand names to generic active ingredients (dictionary + fuzzy matching) and regex-extracts dosage (`500mg`) and frequency (`OD`, `BD`, `TDS`, `HS`, `SOS`). | ❌ |
| **3. Drug label enrichment** (`app/openfda_client.py`) | Queries the free **openFDA Drug Label API** in parallel (with a 30-day disk cache, US generic name alias map, 8-second deadline, and automatic fallback to local reference data). | ❌ |
| **4. Interaction check** (`app/interaction_checker.py`) | Deterministic pairwise lookup against a curated drug-drug interaction dataset (`major`, `moderate`, `minor`). | ❌ |
| **5. Plain-language explanation** (`app/llm_explainer.py`) | Turns the *already-verified* structured findings into a warm, patient-friendly summary via **Groq Chat Completions** (`openai/gpt-oss-120b`), or a deterministic template fallback if no API key is configured. | ✅ (thin, final step only) |

**Safety by design:** The LLM never decides what drug was prescribed or whether an interaction exists — all safety-critical steps are deterministic, auditable code upstream. In addition, the UI includes a **Review & Correct** panel so users can verify and fix OCR misreads (such as `650mg` misread as `860mg`) and re-run the analysis in one click.

---

## Architecture

```text
                 ┌──────────────────────────────────────────┐
   image/text →  │  React + TypeScript + Tailwind Frontend  │
                 │  (Served at /; original UI at /legacy)   │
                 └────────────────────┬─────────────────────┘
                                      │ POST /api/analyze/{image,text}
                                      ▼
                              ┌───────────────┐
                              │    FastAPI    │
                              └───────┬───────┘
                                      │
        ┌───────────────────┬─────────┴─────────┬───────────────────┐
        ▼                   ▼                   ▼                   ▼
  ocr_processor       ner_extractor       openfda_client    interaction_checker
  (Tesseract OCR      (brand → generic    (openFDA API +    (deterministic
   or HTTP 422)        + dose/freq)        local fallback)   pairwise lookup)
        │                   │                   │                   │
        └───────────────────┴─────────┬─────────┴───────────────────┘
                                      ▼
                               llm_explainer.py
                         (Groq openai/gpt-oss-120b OR
                          offline template fallback)
                                      │
                                      ▼
                             JSON response → UI
```

---

## Project Structure

```text
Med-simplifier-AI/
├── app/
│   ├── main.py                  # FastAPI app + routes (/, /legacy, /api/analyze/*, /api/health)
│   ├── ocr_processor.py         # Image preprocessing + Tesseract OCR (raises OCRError → HTTP 422)
│   ├── ner_extractor.py         # Brand/generic dictionary + fuzzy match + dosage/frequency regex
│   ├── openfda_client.py        # openFDA drug label client, 30-day cache, US alias map, fallback
│   ├── interaction_checker.py   # Deterministic pairwise drug-interaction lookup
│   ├── llm_explainer.py         # Groq Chat Completions client + offline template fallback
│   ├── templates/index.html     # Original vanilla HTML/JS page (served at /legacy)
│   └── static/                  # Assets for /legacy
├── data/
│   └── drug_database.py         # Curated brand → generic map (85+ brands, 32 generics) + interactions
├── frontend/                    # React 19 + Vite + TypeScript + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── components/          # Header, InputPanel, ProgressStepper, HistoryMenu, results/*
│   │   ├── lib/                 # API client, frequency parser, localStorage history, theme
│   │   ├── App.tsx
│   │   └── types.ts
│   ├── package.json
│   └── vite.config.ts           # Dev server proxy (/api → http://127.0.0.1:8000)
├── scripts/
│   └── warm_openfda_cache.py    # Pre-fetches openFDA labels into data/openfda_cache.json
├── sample_images/
│   ├── sample_rx.png            # Sample 4-drug printed prescription for testing
│   └── no_text.png              # Blank image for testing HTTP 422 (no_text) error handling
├── tests/                       # 71 automated pytest tests (backend, OCR, Groq, openFDA, routes)
├── evidence/                    # Before/after API responses, timings, and test logs per phase
├── original_docs/               # Archived documentation from the original baseline repository
├── DEMO.md                      # 5-minute live demo walkthrough & viva Q&A guide
├── .env.example                 # Template for optional environment variables
├── requirements.txt
└── test_pipeline.py             # CLI smoke test (runs pipeline without starting a server)
```

---

## Setup & Running

### 1. Backend Setup

```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt
```

**Tesseract OCR binary (required only for image uploads):**
- **Windows:** Install from [UB-Mannheim Tesseract Wiki](https://github.com/UB-Mannheim/tesseract/wiki) and ensure `tesseract` is on your `PATH`.
- **macOS:** `brew install tesseract`
- **Linux:** `sudo apt install tesseract-ocr`

*(Pasting text works even without Tesseract installed.)*

### 2. Environment Variables (Optional)

Copy `.env.example` to `.env` if you want live LLM phrasing or a higher openFDA rate limit:

| Variable | Required? | Default | Purpose |
|---|---|---|---|
| `GROQ_API_KEY` | No | *(none — uses template fallback)* | Free API key from [console.groq.com](https://console.groq.com/keys) (`gsk_...`) for natural-language explanations |
| `LLM_MODEL` | No | `openai/gpt-oss-120b` | Groq Chat Completions model ID |
| `OPENFDA_API_KEY` | No | *(none — free tier ~1,000 req/day)* | Optional free key from [open.fda.gov](https://open.fda.gov/apis/authentication/) |

### 3. Build the Frontend & Start the Server

```bash
cd frontend
npm install
npm run build
cd ..

uvicorn app.main:app --reload
```

- **Main React App:** Open **http://127.0.0.1:8000**
- **Legacy UI (for comparison):** Open **http://127.0.0.1:8000/legacy**
- **Frontend Dev Mode (live reload):** Run `uvicorn app.main:app --reload` in one terminal and `cd frontend && npm run dev` in another, then open **http://localhost:5173** (Vite proxies `/api` calls to port `8000`).

### 4. Warm the openFDA Cache Before a Demo

```bash
python scripts/warm_openfda_cache.py            # skips drugs already cached
python scripts/warm_openfda_cache.py --refresh  # re-download all 32 generics
```

Pre-fetches official US drug labels for all 32 generics into `data/openfda_cache.json` (valid for 30 days). Covers **26/32 generics** via openFDA; the remaining 6 non-US/combination entries automatically fall back to local descriptions.

### 5. Run Tests

```bash
python -m pytest tests/
```

Runs the full test suite (**71 tests** across `test_backend.py`, `test_ocr.py`, `test_llm_explainer.py`, `test_openfda_client.py`, and `test_frontend_routes.py`).

---

## Summary of Changes Over Baseline (`v0-original`)

| Phase | Area | Original Baseline (`v0-original`) | Improved Version |
|---|---|---|---|
| **Phase 1** | **Dependencies & Baseline** | `Pillow==10.4.0` and `pydantic==2.9.2` failed to build on Python 3.14; `httpx` was missing from `requirements.txt`, breaking `pytest`. | Updated to Python 3.14-compatible wheels (`Pillow==13.0.0`, `pydantic==2.14.3`), added `httpx==0.28.1` and `python-dotenv==1.2.4`, and recorded baseline evidence in `evidence/before/`. |
| **Phase 2** | **LLM Layer** | Called paid Anthropic Messages API (`claude-haiku-4-5-20251001`) via `ANTHROPIC_API_KEY`. | Replaced with free **Groq Chat Completions API** (`openai/gpt-oss-120b` via `GROQ_API_KEY`), added `.env` support, HTTP 429 retry handling, and preserved the deterministic template fallback. |
| **Phase 3** | **Drug Information Source** | All drug descriptions came only from hardcoded strings in `data/drug_database.py`. | Added `app/openfda_client.py` to fetch official US FDA drug labels in parallel with an 8-second deadline, 30-day cache (`data/openfda_cache.json`), India/UK → US generic alias map (`paracetamol` → `acetaminophen`, `salbutamol` → `albuterol`, `clavulanic acid` → `clavulanate`), source badges (`openFDA` vs `local`), and `scripts/warm_openfda_cache.py` (26/32 generics covered by openFDA). |
| **Phase 4** | **OCR Safety & Frontend** | When Tesseract was missing or an image had no readable text, `/api/analyze/image` silently returned HTTP 200 with a **hardcoded fake prescription** containing Warfarin. UI was a single static HTML page with no way to fix OCR typos. | **Safety fix:** OCR failures now raise `OCRError` and return **HTTP 422** with structured codes (`ocr_unavailable`, `invalid_image`, `no_text`, `ocr_failed`) — never fake medicine data. **New UI:** Built a React + TypeScript + Tailwind dashboard with a **Review & Correct** OCR editor, time-of-day **Daily Schedule**, source badges, **Print / Save PDF** view, local history, dark mode, and kept the original UI at `/legacy`. |
| **Phase 5** | **Verification & Docs** | Minimal test coverage (6 tests) and outdated setup docs. | Expanded to **71 automated tests**, organized before/after verification artifacts in `evidence/`, archived original docs in `original_docs/`, and added `DEMO.md`. |

---

## Known Limitations

- **Handwriting OCR is unreliable:** Tesseract works well on printed prescriptions and pharmacy/lab printouts, but struggles with messy handwriting and can misread digits (e.g., reading `650mg` as `860mg` on `sample_rx.png`). The **Review & Correct** panel and **Paste Text** mode let the user inspect and fix extracted text before relying on the report.
- **openFDA US vs. Indian drug coverage:** openFDA indexes US-marketed products. While common name differences are mapped (`paracetamol` → `acetaminophen`, `salbutamol` → `albuterol`), drugs not approved in the US (such as `domperidone` or fixed-dose `pantoprazole+domperidone`) are not in openFDA and fall back to local curated descriptions. openFDA also does not filter out historically withdrawn products (such as ranitidine).
- **Curated interaction dataset:** The drug-interaction checker covers 32 generics, 85+ brand names, and 17 clinically significant pairs for educational demonstration — it is not a complete clinical compendium.
- **Educational tool, not a medical device:** Every explanation and print report carries an explicit clinical disclaimer reminding patients to consult their doctor or pharmacist before changing how they take any medication.

---

## Credits

Based on the original Prescription & Lab Report Simplifier project by **mohitbhagat848** (archived at tag `v0-original` and in `original_docs/`).
