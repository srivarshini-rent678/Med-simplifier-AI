# Drug descriptions: before (hardcoded) vs after (openFDA, local fallback)

Same inputs as `evidence/before/`. `raw_text`, `entities` (apart from `info`) and `interactions` should be unchanged; `info` now comes from openFDA where possible. The `explanation` is written by Groq and also differs from run to run.

## Text endpoint

- `raw_text` unchanged: **yes**
- `entities (except info)` unchanged: **yes**
- `interactions` unchanged: **yes**

| Drug | Field | Before (hardcoded) | After |
|---|---|---|---|
| **Warfarin** (warfarin)<br>source: `openFDA — label: Warfarin Sodium` | `class` | Anticoagulant (blood thinner) | Anticoagulant (blood thinner) |
|  | `plain` ✱ | Prevents blood clots by slowing the clotting process. | Warfarin sodium tablets are indicated for: Prophylaxis and treatment of venous thrombosis and its extension, pulmonary embolism (PE). Prophylaxis and treatment of thromboembolic complications associated with atrial fibrillation (AF) and/or cardiac valve replacement. Reduction in the risk of death, recurrent myocardial infarction (MI), and thromboembolic events such as stroke or systemic… |
|  | `typical_use` | Prevention of stroke, DVT, clots in AFib | Prevention of stroke, DVT, clots in AFib |
| **Ecosprin** (aspirin)<br>source: `openFDA — label: Aspirin` | `class` ✱ | NSAID / Antiplatelet | Nonsteroidal Anti-inflammatory Drug / Platelet Aggregation Inhibitor |
|  | `plain` ✱ | Low doses thin the blood to prevent clots; higher doses relieve pain. | For the temporary relief of minor aches and pains or as recommended by your doctor. Because of its delayed action, this product will not provide fast relief of headaches or other symptoms needing immediate relief. ask your doctor about other uses for safety coated 81 mg aspirin |
|  | `typical_use` ✱ | Pain relief, or heart-attack/stroke prevention at low dose | Pain reliever |
| **Metformin** (metformin)<br>source: `openFDA — label: Metformin Hydrochloride` | `class` | Antidiabetic (biguanide) | Antidiabetic (biguanide) |
|  | `plain` ✱ | Helps control blood sugar in type 2 diabetes. | Metformin hydrochloride tablets are indicated as an adjunct to diet and exercise to improve glycemic control in adults and pediatric patients 10 years of age and older with type 2 diabetes mellitus. Metformin hydrochloride tablets are biguanide indicated as an adjunct to diet and exercise to improve glycemic control in adults and pediatric patients 10 years of age and older with type 2 diabetes… |
|  | `typical_use` | Type 2 diabetes | Type 2 diabetes |
| **Azithral** (azithromycin)<br>source: `openFDA — label: Azithromycin` | `class` | Antibiotic (macrolide) | Antibiotic (macrolide) |
|  | `plain` ✱ | Kills or stops the growth of bacteria. | Azithromycin is a macrolide antibacterial drug indicated for the treatment of patients with mild to moderate infections caused by susceptible strains of the designated microorganisms in the specific conditions listed below. Recommended dosages and durations of therapy in adult and pediatric patient populations vary in these indications. [see Dosage and Administration ] Azithromycin is a macrolide… |
|  | `typical_use` | Respiratory, ear, throat, and skin infections | Respiratory, ear, throat, and skin infections |
| **Atorva** (atorvastatin)<br>source: `openFDA — label: Atorvastatin Calcium` | `class` | Statin (cholesterol-lowering) | Statin (cholesterol-lowering) |
|  | `plain` ✱ | Lowers LDL ('bad') cholesterol. | Atorvastatin calcium tablets are indicated: To reduce the risk of: Myocardial infarction (MI), stroke, revascularization procedures, and angina in adults with multiple risk factors for coronary heart disease (CHD) but without clinically evident CHD MI and stroke in adults with type 2 diabetes mellitus with multiple risk factors for CHD but without clinically evident CHD Non-fatal MI, fatal and… |
|  | `typical_use` | High cholesterol, heart disease prevention | High cholesterol, heart disease prevention |

## Image endpoint (Tesseract)

- `raw_text` unchanged: **yes**
- `entities (except info)` unchanged: **yes**
- `interactions` unchanged: **yes**

| Drug | Field | Before (hardcoded) | After |
|---|---|---|---|
| **Dolo** (paracetamol)<br>source: `openFDA — label: Acetaminophen` | `class` | Analgesic / Antipyretic | Analgesic / Antipyretic |
|  | `plain` ✱ | A common painkiller and fever reducer. | Temporarily relieves minor aches and pains due to: headache the common cold backache minor pain of arthritis toothache muscular aches premenstrual and menstrual cramps temporarily reduces fever |
|  | `typical_use` ✱ | Fever, mild-to-moderate pain, headache | Pain reliever/fever reducer |
| **Pan-D** (pantoprazole+domperidone)<br>source: `none` | `class` | — | — |
|  | `plain` | — | — |
|  | `typical_use` | — | — |
| **AzithralS** (azithromycin)<br>source: `openFDA — label: Azithromycin` | `class` | Antibiotic (macrolide) | Antibiotic (macrolide) |
|  | `plain` ✱ | Kills or stops the growth of bacteria. | Azithromycin is a macrolide antibacterial drug indicated for the treatment of patients with mild to moderate infections caused by susceptible strains of the designated microorganisms in the specific conditions listed below. Recommended dosages and durations of therapy in adult and pediatric patient populations vary in these indications. [see Dosage and Administration ] Azithromycin is a macrolide… |
|  | `typical_use` | Respiratory, ear, throat, and skin infections | Respiratory, ear, throat, and skin infections |
| **Ecosprin** (aspirin)<br>source: `openFDA — label: Aspirin` | `class` ✱ | NSAID / Antiplatelet | Nonsteroidal Anti-inflammatory Drug / Platelet Aggregation Inhibitor |
|  | `plain` ✱ | Low doses thin the blood to prevent clots; higher doses relieve pain. | For the temporary relief of minor aches and pains or as recommended by your doctor. Because of its delayed action, this product will not provide fast relief of headaches or other symptoms needing immediate relief. ask your doctor about other uses for safety coated 81 mg aspirin |
|  | `typical_use` ✱ | Pain relief, or heart-attack/stroke prevention at low dose | Pain reliever |

✱ = changed. Where openFDA has no pharmacologic class or OTC 'purpose', `class` / `typical_use` keep the hardcoded value.
