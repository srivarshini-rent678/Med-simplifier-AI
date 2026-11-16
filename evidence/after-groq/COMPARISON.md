# Before (original, no LLM key) vs after (Groq, openai/gpt-oss-120b)
Same inputs as `evidence/before/`. Only `explanation` is expected to change.

## Text endpoint
| Field | Same as before? |
|---|---|
| `raw_text` | yes |
| `entities` | yes |
| `interactions` | yes |

| Check on new explanation | Result |
|---|---|
| used Groq (no fallback note) | yes |
| mentions every detected drug | yes |
| repeats every extracted dose | yes |
| mentions severity of each interaction | yes |

<table><tr><th>Before (template)</th><th>After (Groq)</th></tr><tr><td>

## What this prescription contains

- **Warfarin** (5 mg), OD — Prevents blood clots by slowing the clotting process. *Typically used for: Prevention of stroke, DVT, clots in AFib*
- **Ecosprin** (75 mg), HS — Low doses thin the blood to prevent clots; higher doses relieve pain. *Typically used for: Pain relief, or heart-attack/stroke prevention at low dose*
- **Metformin** (500 mg), BD — Helps control blood sugar in type 2 diabetes. *Typically used for: Type 2 diabetes*
- **Azithral** (500 mg), OD — Kills or stops the growth of bacteria. *Typically used for: Respiratory, ear, throat, and skin infections*
- **Atorva** (10 mg), HS — Lowers LDL ('bad') cholesterol. *Typically used for: High cholesterol, heart disease prevention*

## Things to be careful about

- 🔴 **Aspirin + Warfarin** (major): Both increase bleeding risk; combined use significantly raises risk of serious bleeding.
- 🟠 **Atorvastatin + Azithromycin** (moderate): Certain macrolide antibiotics can raise statin levels, increasing muscle-damage risk.

---
*This is an educational simplification, not medical advice. Always confirm with your doctor or pharmacist before making any changes.*

</td><td>

## Your Medicines – What They Do  

- **Warfarin (5 mg once daily)** – A blood‑thinner that helps stop clots. It is used to prevent strokes or deep‑vein clots, especially if you have atrial fibrillation.  
- **Ecosprin – aspirin (75 mg at night)** – A very low‑dose aspirin that stops platelets from sticking together. It is taken to lower the chance of heart attacks or strokes.  
- **Metformin (500 mg twice daily)** – Helps control blood‑sugar levels in type‑2 diabetes.  
- **Azithral – azithromycin (500 mg once daily)** – An antibiotic for infections of the throat, ears, lungs, skin, etc.  
- **Atorva – atorvastatin (10 mg at night)** – Lowers “bad” cholesterol and reduces the risk of heart disease.

## Important Interaction Warnings  

- **Aspirin + Warfarin** – **Major** risk. Both medicines make you bleed more easily. Together they can cause serious bleeding, so your doctor will watch your blood‑test results closely.  
- **Atorvastatin + Azithromycin** – **Moderate** risk. This antibiotic can raise the level of the statin in your body, which may increase the chance of muscle pain or damage. Your doctor may adjust the dose or choose a different antibiotic.

## Gentle Reminder  

Never stop, start, or change any of these medicines on your own. If you notice unusual bruising, bleeding, muscle pain, or have any questions, talk to your doctor or pharmacist right away. They will guide you safely.

</td></tr></table>

## Image endpoint (Tesseract)
| Field | Same as before? |
|---|---|
| `raw_text` | yes |
| `entities` | yes |
| `interactions` | yes |

| Check on new explanation | Result |
|---|---|
| used Groq (no fallback note) | yes |
| mentions every detected drug | NO |
| repeats every extracted dose | NO |
| mentions severity of each interaction | yes |

<table><tr><th>Before (template)</th><th>After (Groq)</th></tr><tr><td>

## What this prescription contains

- **Dolo** (860 mg), 1-0-1 — A common painkiller and fever reducer. *Typically used for: Fever, mild-to-moderate pain, headache*
- **Pan-D** (40 mg), OD — Medicine details not in local database. *Typically used for: N/A*
- **AzithralS** (00 mg) — Kills or stops the growth of bacteria. *Typically used for: Respiratory, ear, throat, and skin infections*
- **Ecosprin** (75 mg), HS — Low doses thin the blood to prevent clots; higher doses relieve pain. *Typically used for: Pain relief, or heart-attack/stroke prevention at low dose*

## Things to be careful about

- No known interactions found between the detected medicines in our reference dataset.

---
*This is an educational simplification, not medical advice. Always confirm with your doctor or pharmacist before making any changes.*

</td><td>

## Your Medicines – What They Do

- **Dolo (paracetamol) – 860 mg, twice a day (1‑0‑1)**  
  Helps bring down fever and eases mild‑to‑moderate pain such as headaches or body aches.

- **Pan‑D (pantoprazole + domperidone) – 40 mg, once daily (OD)**  
  Pantoprazole reduces stomach acid, protecting your stomach.  
  Domperidone helps the stomach empty faster and can relieve nausea.

- **AzithralS (azithromycin) – dosage not shown**  
  This is an antibiotic used to treat infections of the respiratory tract, ears, throat, or skin. Take it exactly as your doctor instructed.

- **Ecosprin (aspirin) – 75 mg, at night (HS)**  
  A low dose that helps keep blood thin, reducing the risk of heart attacks or strokes. It also gives mild pain relief.

## Interaction Check

- **No flagged drug‑drug interactions** were found for the medicines listed.  
  This means, based on the information we have, they are not expected to cause harmful effects when taken together.

## Gentle Reminder

Always follow the dosing schedule your doctor gave you. If you have any questions, feel uncertain about a dose, or notice new symptoms, please talk to your doctor or pharmacist before making any changes. Your health and safety are the top priority!

</td></tr></table>
