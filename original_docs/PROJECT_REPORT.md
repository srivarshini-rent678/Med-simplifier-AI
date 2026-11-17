# 🩺 MedSimplifier Pro — Project Report

## Prescription & Lab Report Simplifier with Clinical Safety Intelligence

**Project Title:** MedSimplifier Pro — Clinical Rx Decoder & Patient Safety Engine  
**Domain:** Healthcare AI / Clinical NLP / Patient Safety  
**Technology Stack:** Python, FastAPI, Tesseract OCR, Vanilla JS, HTML/CSS  
**Version:** 2.5  

---

## 1. Problem Statement

Patients in India routinely receive prescriptions filled with:
- **Brand names** they don't recognize (e.g., "Ecosprin" instead of "Aspirin")
- **Medical abbreviations** (OD, BD, HS, TDS) with no explanation
- **No drug-interaction warnings** — a patient taking Warfarin for heart conditions who is also prescribed Ecosprin (Aspirin) faces a **major bleeding risk**, but this is rarely communicated in plain language

### The Gap
Existing solutions either:
1. **Rely entirely on LLMs** (ChatGPT-style) — which hallucinate drug names, invent interactions, and cannot be trusted for safety-critical decisions
2. **Require clinical expertise** to interpret — defeating the purpose for a layperson patient

### Our Approach
Build a **deterministic, auditable pipeline** where safety-critical decisions (drug identification, interaction detection) are **never delegated to an LLM**. The LLM is used **only** for the final plain-language explanation layer — making it a thin, replaceable, non-critical component.

---

## 2. System Architecture

```
                    ┌──────────────────────┐
   Image / Text →   │   FastAPI Backend    │
                    └──────────┬───────────┘
                               │
              ┌────────────────┼─────────────────┐
              ▼                ▼                  ▼
      OCR Processor      NER Extractor      Interaction Checker
      (Tesseract +       (Dictionary +      (Curated Dataset,
       Preprocessing)     Fuzzy Match +      Pairwise Lookup)
                          Regex Engine)
              │                │                  │
              └────────┬──────┴──────────────────┘
                       ▼
               LLM Explainer
          (Claude API call OR
           Template Fallback)
                       │
                       ▼
              JSON Response → Frontend Dashboard
```

### Key Design Principle: Zero-Hallucination Safety Layer

| Pipeline Stage | What It Does | LLM Involved? |
|:---|:---|:---:|
| **OCR Preprocessing** | Grayscale, autocontrast, sharpen, upscale → Tesseract extraction | ❌ |
| **NER Extraction** | Fuzzy brand→generic mapping + regex dosage/frequency extraction | ❌ |
| **Interaction Check** | Deterministic pairwise lookup against curated DDI dataset | ❌ |
| **Explanation** | Turns *already-verified* structured findings into plain language | ✅ (thin, final step) |

> **Why this matters:** The LLM never decides what drug was prescribed or whether an interaction exists. Those decisions are deterministic, testable, and auditable. The LLM's only job is phrasing.

---

## 3. Module Breakdown

### 3.1 OCR Processor (`app/ocr_processor.py`)

**Purpose:** Extract raw text from uploaded prescription images.

**Preprocessing Pipeline:**
1. Convert to grayscale
2. Apply autocontrast enhancement
3. Sharpen filter for edge clarity
4. Upscale images below 1000px width (OCR accuracy improves with resolution)

**Resilience Features:**
- Graceful fallback if Tesseract binary is not installed on host
- Demo mode with representative sample prescription for environments without OCR
- Handles both file-path and byte-stream inputs

**Key Function:**
```python
def extract_text_from_image_bytes(image_bytes: bytes) -> str:
    """Extract text using pytesseract, with adaptive demo fallback."""
```

---

### 3.2 NER Extractor (`app/ner_extractor.py`)

**Purpose:** Extract structured drug entities from raw OCR text.

**Algorithm:**
1. **Normalize** OCR text (fix common misreads like `0mg` → `0 mg`, collapse whitespace)
2. **Tokenize** each line into word-level tokens
3. **Fuzzy match** each token against a dictionary of ~50 brand/generic drug names using `SequenceMatcher` (threshold: 0.82 similarity)
4. **Regex extract** dosage (`\d+ mg/mcg/g/ml`) and frequency (`OD/BD/TDS/HS/SOS/STAT/1-0-1`)
5. **Deduplicate** by (generic, dosage, frequency) tuple

**Output Schema:**
```json
{
  "drug_mention": "Ecosprin",
  "generic": "aspirin",
  "dosage": "75 mg",
  "frequency": "HS",
  "line": "2. Tab Ecosprin 75mg HS"
}
```

**Drug Database Coverage:** 35+ commonly prescribed Indian brand names mapped to generics, including:
- Analgesics: Dolo, Crocin, Combiflam, Brufen
- Antibiotics: Azithral, Augmentin, Cifran, Norflox
- Cardiac: Ecosprin, Warfarin, Atorva, Rosuvas, Losar, Amlopres
- Diabetes: Glycomet, Glucophage, Amaryl
- GI: Pan, Pan-D, Omez, Rantac
- Respiratory: Asthalin, Deriphyllin, Montair

---

### 3.3 Interaction Checker (`app/interaction_checker.py`)

**Purpose:** Deterministic pairwise drug-drug interaction (DDI) detection.

**Algorithm:**
1. Expand combo drugs (e.g., `ibuprofen+paracetamol`) into individual components
2. Generate all pairwise combinations using `itertools.combinations`
3. Lookup each pair against a normalized interaction index (sorted tuple keys)
4. Return flagged interactions sorted by severity (major → moderate → minor)

**Curated Interaction Dataset (10 pairs):**

| Drug A | Drug B | Severity | Clinical Basis |
|:---|:---|:---:|:---|
| Warfarin | Aspirin | **Major** | Additive bleeding risk |
| Warfarin | Ibuprofen | **Major** | NSAID + anticoagulant bleeding |
| Warfarin | Metronidazole | **Major** | Enhanced anticoagulation |
| Theophylline | Ciprofloxacin | **Major** | Toxic theophylline levels |
| Aspirin | Ibuprofen | Moderate | Reduced cardioprotection |
| Metformin | Ciprofloxacin | Moderate | Blood sugar dysregulation |
| Atorvastatin | Azithromycin | Moderate | Elevated statin levels |
| Losartan | Ibuprofen | Moderate | Reduced BP control |
| Amlodipine | Bisoprolol | Minor | Additive hypotension |
| Omeprazole | Atorvastatin | Minor | Rare pharmacokinetic |

---

### 3.4 LLM Explainer (`app/llm_explainer.py`)

**Purpose:** Convert structured findings into patient-friendly language.

**Dual-Mode Operation:**
1. **With API Key** (`ANTHROPIC_API_KEY`): Calls Claude API with a constrained prompt that *only* reformats pre-verified data — never invents findings
2. **Without API Key** (Template Fallback): Generates a complete, accurate report using string templates — ensuring the app is **fully functional offline**

**Prompt Engineering Constraint:**
```
"You are given STRUCTURED, already-verified data — do not invent any
drug names, dosages, or interactions beyond what's given."
```

This is a critical design decision: the LLM is **not** the source of truth. It's a presentation layer.

---

### 3.5 FastAPI Backend (`app/main.py`)

**Endpoints:**

| Method | Route | Purpose |
|:---|:---|:---|
| `GET` | `/` | Serve the frontend HTML |
| `POST` | `/api/analyze/image` | Accept image upload → full pipeline |
| `POST` | `/api/analyze/text` | Accept pasted text → full pipeline |
| `GET` | `/api/health` | System health check |

**Response Schema:**
```json
{
  "raw_text": "Tab Warfarin 5mg OD...",
  "entities": [...],
  "interactions": [...],
  "explanation": "## What this prescription contains..."
}
```

---

### 3.6 Frontend Dashboard (`app/templates/index.html`, `app/static/`)

**Design System:** Modern dark-mode clinical SaaS interface with:
- Glassmorphism card panels with backdrop blur
- Inter + JetBrains Mono typography
- Radial gradient ambient backgrounds
- SVG iconography (no external icon libraries)

**Key UI Features:**
- **1-Click Clinical Benchmarks:** 4 preset test cases for instant demo
- **Drag-and-Drop Image Upload** with visual dropzone
- **Multi-Step Loading Stepper** (shows pipeline progress)
- **Risk Banner System:** Color-coded banners (Critical/Moderate/Safe)
- **Medication Card Grid** with generic name badges
- **Voice Read-Aloud** for patient accessibility (Web Speech API)
- **Copy Report** to clipboard
- **Print-Optimized CSS** for clinical summary printing

---

## 4. Testing & Verification

### 4.1 Automated Unit Tests (`tests/test_backend.py`)

| Test | What It Verifies | Status |
|:---|:---|:---:|
| `test_ner_extraction` | Brand→generic mapping, dosage & frequency extraction | ✅ Pass |
| `test_interaction_checker_major` | Warfarin + Aspirin flagged as major | ✅ Pass |
| `test_interaction_checker_safe` | Paracetamol + Vitamin C = no interactions | ✅ Pass |
| `test_empty_input` | Empty string → 0 entities, 0 interactions | ✅ Pass |
| `test_ocr_processor_resilience` | OCR fallback works on sample_rx.png | ✅ Pass |
| `test_fastapi_endpoints` | Health check + text analysis API returns correct entities | ✅ Pass |

**Command:** `python -m pytest tests/` → **6 passed**

### 4.2 End-to-End Smoke Test (`test_pipeline.py`)

Runs the complete pipeline on a hardcoded 5-drug prescription without starting the server:
```
STEP 1: NER Extraction → 5 drugs detected
STEP 2: Interaction Check → 2 flagged (1 major, 1 moderate)
STEP 3: Plain-Language Explanation → Full patient report generated
```

**Command:** `python test_pipeline.py`

### 4.3 Browser Verification

Automated browser testing confirmed:
- ✅ Risk banner (`Critical Drug Interaction Alert`) renders for major interactions
- ✅ Medication cards display with drug name, generic, dosage, class, and typical use
- ✅ Interaction matrix highlights severity with color-coded cards
- ✅ Patient explanation section formats markdown properly
- ✅ 0 JavaScript console errors

---

## 5. Sample Test Cases for Demonstration

### Test Case 1: Major Interaction (Bleeding Risk)
**Input:**
```
Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Atorva 10mg HS
```

**Expected Output:**
- 3 medicines detected (Warfarin, Aspirin, Atorvastatin)
- 🔴 **MAJOR:** Aspirin + Warfarin — Both increase bleeding risk
- Risk Banner: "Critical Drug Interaction Alert"

---

### Test Case 2: Moderate Interaction
**Input:**
```
Rx
1. Tab Metformin 500mg BD
2. Tab Cifran 500mg BD
3. Cap Pan-D 40mg OD
```

**Expected Output:**
- 3 medicines detected (Metformin, Ciprofloxacin, Pantoprazole+Domperidone)
- 🟠 **MODERATE:** Metformin + Ciprofloxacin — Blood sugar dysregulation
- Risk Banner: "Moderate Drug Interaction Flagged"

---

### Test Case 3: Safe Regimen
**Input:**
```
Rx
1. Tab Dolo 650mg TDS
2. Cap Pan-D 40mg OD
3. Tab Cetzine 10mg HS
```

**Expected Output:**
- 3 medicines detected (Paracetamol, Pantoprazole+Domperidone, Cetirizine)
- ✅ **No interactions flagged**
- Risk Banner: "Safety Cleared — No Severe Adverse Interactions"

---

### Test Case 4: Full Multi-Drug Prescription (5 Medicines)
**Input:**
```
Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Metformin 500mg BD
4. Cap Azithral 500mg OD x 3 days
5. Tab Atorva 10mg HS
```

**Expected Output:**
- 5 medicines detected
- 🔴 **MAJOR:** Aspirin + Warfarin (bleeding risk)
- 🟠 **MODERATE:** Atorvastatin + Azithromycin (muscle damage risk)

---

## 6. How to Run

### Prerequisites
- Python 3.10+
- pip install -r requirements.txt
- (Optional) Tesseract OCR binary for image upload
- (Optional) ANTHROPIC_API_KEY for live LLM explanations

### Quick Start
```bash
# Install dependencies
pip install -r requirements.txt

# Run the server
python -m uvicorn app.main:app --reload

# Open browser
# http://127.0.0.1:8000
```

### Run Tests
```bash
# Unit tests
python -m pytest tests/

# Smoke test (no server needed)
python test_pipeline.py
```

### One-Click (Windows)
- **Start server:** Double-click `run.bat`
- **Run tests:** Double-click `test.bat`

---

## 7. Known Limitations (Discussed Transparently)

| Limitation | Why It Exists | Production Fix |
|:---|:---|:---|
| Handwriting OCR is unreliable | Tesseract is designed for printed text | Add TrOCR or Vision AI model |
| Drug database is curated subset (~35 drugs) | Demo scope, not clinical-grade | Integrate RxNorm, CIMS India, or DDI API |
| Not a medical device | Educational tool, not diagnostic | Regulatory compliance (CE/FDA) would be needed |
| Template fallback lacks LLM warmth | Works offline without API key | Configure API key for natural language |

---

## 8. Future Scope

1. **Vision AI OCR:** Replace Tesseract with Gemini/Claude Vision for handwriting recognition
2. **Real DDI API:** Integrate RxNav or DrugBank for comprehensive interaction coverage
3. **Multilingual Support:** Hindi/regional language explanations for rural patients
4. **Voice Input:** Whisper-based speech-to-text for prescription dictation
5. **Prescription History:** User accounts to track medication changes over time
6. **Mobile App:** React Native / Flutter wrapper for pharmacy counter use

---

## 9. Resume Bullet Points

> - *"Built a prescription-simplification pipeline combining OCR (Tesseract), dictionary + fuzzy-matching NER for drug/dosage extraction, and a rule-based drug-interaction checker, with an LLM used only for the final plain-language explanation layer — deployed as a FastAPI app."*

> - *"Designed a deterministic NER + interaction-checking pipeline so drug safety decisions never depend on LLM output, improving reliability and auditability over a naive prompt-based approach."*

> - *"Shipped with a template-based fallback ensuring full functionality without any external API dependency."*

> - *"Built a modern clinical dashboard with real-time safety risk banners, medication card grids, voice read-aloud for patient accessibility, and 1-click clinical benchmark testing."*

---

## 10. Project Structure

```
med-simplifier/
├── app/
│   ├── main.py                 # FastAPI app + routes
│   ├── ocr_processor.py        # Image → raw text (Tesseract + fallback)
│   ├── ner_extractor.py        # Raw text → structured drug entities
│   ├── interaction_checker.py  # Entities → flagged interactions
│   ├── llm_explainer.py        # Entities + interactions → patient report
│   ├── templates/
│   │   └── index.html          # Frontend (clinical SaaS layout)
│   └── static/
│       ├── styles.css           # Design system & stylesheet
│       └── script.js            # Frontend controller & voice engine
├── data/
│   └── drug_database.py        # Curated brand/generic map + DDI dataset
├── tests/
│   └── test_backend.py         # 6 automated unit & integration tests
├── sample_images/
│   └── sample_rx.png           # Sample prescription for testing
├── test_pipeline.py            # End-to-end CLI smoke test
├── requirements.txt            # Python dependencies
├── run.bat                     # 1-click server launcher (Windows)
├── test.bat                    # 1-click test runner (Windows)
└── README.md                   # Documentation
```

---

**Prepared by:** MedSimplifier Development Team  
**Date:** September 2026  
**Version:** 2.5 (PRO)
