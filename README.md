# 🩺 Prescription & Lab Report Simplifier

Upload a photo of a prescription (or paste text) → get a plain-language
explanation of every medicine and an automatic drug-interaction check.

Built for patients who receive a prescription full of jargon and brand names
they don't recognize, with no easy way to check if their medicines are safe
to take together.

---

## Why this isn't "just an LLM wrapper"

| Layer | What it does | LLM involved? |
|---|---|---|
| **OCR** | Extracts raw text from the prescription image (Tesseract + preprocessing) | ❌ |
| **NER extraction** | Fuzzy-matches drug names (brand → generic) and regex-extracts dosage/frequency | ❌ |
| **Interaction check** | Deterministic lookup against a curated interaction dataset, pairwise | ❌ |
| **Explanation** | Turns the *already-verified* structured findings into plain language | ✅ (thin, final step only) |

The LLM never decides what drug was prescribed or whether an interaction
exists — that's all deterministic, testable code upstream. The LLM's only
job is phrasing. This is what separates it from a "paste prescription into
ChatGPT" project, and it's the part worth explaining in an interview.

The app also runs **fully offline / without any API key** — if
`ANTHROPIC_API_KEY` isn't set, a template-based explanation generator kicks
in automatically, so grading/demoing never breaks on a missing key.

---

## Architecture

```
                ┌─────────────┐
  image/text →  │   FastAPI   │
                └──────┬──────┘
                       │
          ┌────────────┼─────────────┐
          ▼            ▼             ▼
    ocr_processor  ner_extractor  interaction_checker
    (Tesseract +   (dict + fuzzy  (curated dataset,
     preprocessing) match + regex) pairwise lookup)
          │            │             │
          └──────┬─────┴─────────────┘
                 ▼
          llm_explainer.py
     (Claude API call OR template
        fallback if no API key)
                 │
                 ▼
         JSON response → frontend
```

## Project structure

```
med-simplifier/
├── app/
│   ├── main.py              # FastAPI app + routes
│   ├── ocr_processor.py     # image → raw text
│   ├── ner_extractor.py     # raw text → structured drug entities
│   ├── interaction_checker.py  # entities → flagged interactions
│   ├── llm_explainer.py     # entities + interactions → plain-language report
│   ├── templates/index.html # frontend (vanilla JS, no build step)
│   └── static/
├── data/
│   └── drug_database.py     # curated brand/generic map + interaction dataset
├── sample_images/
│   └── sample_rx.png        # generated sample prescription for testing
├── test_pipeline.py         # end-to-end smoke test (no server needed)
├── requirements.txt
└── README.md
```

## Setup

```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt

# Tesseract OCR engine must be installed separately (it's the underlying
# OCR binary — pytesseract is just the Python wrapper):
#   Windows: https://github.com/UB-Mannheim/tesseract/wiki
#   Mac:     brew install tesseract
#   Linux:   sudo apt install tesseract-ocr

# (optional) AI explanations: copy .env.example to .env and add a free Groq key
#   GROQ_API_KEY=gsk_...       (without a key, a built-in template explanation is used)

# Build the React frontend once (needs Node.js 20+)
cd frontend
npm install
npm run build
cd ..

uvicorn app.main:app --reload
```

Open **http://127.0.0.1:8000** for the app (the original page is still at
**/legacy**). Rebuild the frontend and restart the server after frontend changes.

**Frontend development** (live reload): run `uvicorn app.main:app --reload` in one
terminal and `npm run dev` inside `frontend/` in another, then open
**http://localhost:5173** (API calls are proxied to port 8000).

Upload `sample_images/sample_rx.png` or paste text like:

```
Tab Warfarin 5mg OD
Tab Ecosprin 75mg HS
Tab Atorva 10mg HS
```

to see a **major** interaction get flagged (Warfarin + Aspirin — real,
well-documented bleeding-risk interaction).

### Test without the server

```bash
python test_pipeline.py
```

Runs the full pipeline on a hardcoded sample and prints every stage's
output — good for a quick sanity check or for showing the pipeline in a
terminal during a viva/interview.

### Before a demo: warm the openFDA cache

Drug descriptions come from the free openFDA drug label API. The first lookup of each
drug downloads full labels (a few seconds per drug); after that, answers come from
`data/openfda_cache.json` instantly for 30 days. To make the first demo request fast,
fill the cache once beforehand (usually under a minute, needs internet):

```bash
python scripts/warm_openfda_cache.py            # skips drugs already cached
python scripts/warm_openfda_cache.py --refresh  # re-download everything
```

It prints which drugs openFDA found and which use the built-in local descriptions.
If openFDA is slow or unreachable during the demo, the app falls back to the local
descriptions automatically (each lookup has an 8-second deadline).

---

## Known limitations (be upfront about these in an interview — it shows maturity)

- **Handwriting OCR is unreliable.** Tesseract handles printed
  prescriptions/lab reports well but struggles with messy doctor
  handwriting — a documented, well-known limitation of OCR generally. The
  "Paste Text" tab is the practical fallback, and a production version
  would add a handwriting-specific model (e.g. TrOCR) as a next step.
- **The drug database is a curated subset** (~35 drugs, ~10 interactions)
  for demo purposes, not a clinical-grade dataset. A real deployment would
  integrate a licensed source (CIMS India, RxNorm, or a DDI API).
- **Not a medical device.** This is explicitly an educational/literacy
  tool — the UI and every explanation says so. Positioned correctly, this
  is a strength to discuss (you understood the scope/liability boundary),
  not a weakness.

## Extending it (good "future work" talking points)

- Add fuzzy OCR-error correction (e.g. Levenshtein-based spell-check
  against the drug dictionary) to handle more OCR noise
- Swap the interaction dataset for a real DDI API (e.g. RxNav)
- Add multilingual support (Hindi/Punjabi) using the same Whisper skill
  from your other projects, for voice-based prescription reading
- Add user accounts + prescription history for tracking over time

---

## Resume bullet points

- *"Built a prescription-simplification pipeline combining OCR (Tesseract),
  dictionary + fuzzy-matching NER for drug/dosage extraction, and a
  rule-based drug-interaction checker, with an LLM used only for the final
  plain-language explanation layer — deployed as a FastAPI app."*
- *"Designed a deterministic NER + interaction-checking pipeline so drug
  safety decisions never depend on LLM output, improving reliability and
  auditability over a naive prompt-based approach."*
- *"Shipped with a template-based fallback ensuring full functionality
  without any external API dependency."*
