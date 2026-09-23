"""
Drug knowledge base for the NER extraction layer.

This is a curated (not exhaustive) dataset of commonly prescribed drugs in
India, mapping brand names -> generic names, plus plain-language descriptions
used for the "simplify" output. In a production system this would be backed
by a real dataset (e.g. RxNorm, CIMS India, or a licensed pharma database) —
here it's hand-curated to keep the project runnable without external APIs.
"""

# brand_name (lowercase) -> generic_name
BRAND_TO_GENERIC = {
    "crocin": "paracetamol",
    "dolo": "paracetamol",
    "calpol": "paracetamol",
    "combiflam": "ibuprofen+paracetamol",
    "brufen": "ibuprofen",
    "disprin": "aspirin",
    "ecosprin": "aspirin",
    "augmentin": "amoxicillin+clavulanic acid",
    "azithral": "azithromycin",
    "azee": "azithromycin",
    "cifran": "ciprofloxacin",
    "norflox": "norfloxacin",
    "pan": "pantoprazole",
    "pan-d": "pantoprazole+domperidone",
    "omez": "omeprazole",
    "rantac": "ranitidine",
    "metrogyl": "metronidazole",
    "glycomet": "metformin",
    "glucophage": "metformin",
    "amaryl": "glimepiride",
    "atorva": "atorvastatin",
    "rosuvas": "rosuvastatin",
    "ecospirin": "aspirin",
    "warf": "warfarin",
    "sinarest": "paracetamol+phenylephrine+chlorpheniramine",
    "allegra": "fexofenadine",
    "cetzine": "cetirizine",
    "avil": "pheniramine",
    "deriphyllin": "theophylline+etophylline",
    "asthalin": "salbutamol",
    "montair": "montelukast",
    "thyronorm": "levothyroxine",
    "eltroxin": "levothyroxine",
    "losar": "losartan",
    "amlopres": "amlodipine",
    "concor": "bisoprolol",
    "ecotrin": "aspirin",
}

# generic_name -> metadata used for the simplifier
GENERIC_INFO = {
    "paracetamol": {
        "class": "Analgesic / Antipyretic",
        "plain": "A common painkiller and fever reducer.",
        "typical_use": "Fever, mild-to-moderate pain, headache",
    },
    "ibuprofen": {
        "class": "NSAID (anti-inflammatory painkiller)",
        "plain": "Reduces pain, swelling, and fever.",
        "typical_use": "Pain, inflammation, fever",
    },
    "aspirin": {
        "class": "NSAID / Antiplatelet",
        "plain": "Low doses thin the blood to prevent clots; higher doses relieve pain.",
        "typical_use": "Pain relief, or heart-attack/stroke prevention at low dose",
    },
    "amoxicillin+clavulanic acid": {
        "class": "Antibiotic (penicillin group)",
        "plain": "Kills bacteria causing infections; the second part helps it work against resistant bacteria.",
        "typical_use": "Bacterial infections (chest, throat, urinary, skin)",
    },
    "azithromycin": {
        "class": "Antibiotic (macrolide)",
        "plain": "Kills or stops the growth of bacteria.",
        "typical_use": "Respiratory, ear, throat, and skin infections",
    },
    "ciprofloxacin": {
        "class": "Antibiotic (fluoroquinolone)",
        "plain": "Broad-spectrum antibiotic for bacterial infections.",
        "typical_use": "Urinary, GI, and respiratory infections",
    },
    "norfloxacin": {
        "class": "Antibiotic (fluoroquinolone)",
        "plain": "Used mainly for urinary and gut infections.",
        "typical_use": "UTI, traveller's diarrhoea",
    },
    "pantoprazole": {
        "class": "Proton Pump Inhibitor (PPI)",
        "plain": "Reduces stomach acid production.",
        "typical_use": "Acidity, GERD, ulcers",
    },
    "domperidone": {
        "class": "Prokinetic / Anti-emetic",
        "plain": "Helps the stomach empty faster and reduces nausea.",
        "typical_use": "Nausea, bloating, acid reflux",
    },
    "omeprazole": {
        "class": "Proton Pump Inhibitor (PPI)",
        "plain": "Reduces stomach acid production.",
        "typical_use": "Acidity, GERD, ulcers",
    },
    "ranitidine": {
        "class": "H2 blocker",
        "plain": "Reduces stomach acid (largely replaced by PPIs in many markets).",
        "typical_use": "Acidity, heartburn",
    },
    "metronidazole": {
        "class": "Antibiotic / Antiprotozoal",
        "plain": "Treats certain bacterial and parasitic gut infections.",
        "typical_use": "Gut infections, dental infections",
    },
    "metformin": {
        "class": "Antidiabetic (biguanide)",
        "plain": "Helps control blood sugar in type 2 diabetes.",
        "typical_use": "Type 2 diabetes",
    },
    "glimepiride": {
        "class": "Antidiabetic (sulfonylurea)",
        "plain": "Stimulates the pancreas to release more insulin, lowering blood sugar.",
        "typical_use": "Type 2 diabetes",
    },
    "atorvastatin": {
        "class": "Statin (cholesterol-lowering)",
        "plain": "Lowers LDL ('bad') cholesterol.",
        "typical_use": "High cholesterol, heart disease prevention",
    },
    "rosuvastatin": {
        "class": "Statin (cholesterol-lowering)",
        "plain": "Lowers LDL ('bad') cholesterol.",
        "typical_use": "High cholesterol, heart disease prevention",
    },
    "warfarin": {
        "class": "Anticoagulant (blood thinner)",
        "plain": "Prevents blood clots by slowing the clotting process.",
        "typical_use": "Prevention of stroke, DVT, clots in AFib",
    },
    "fexofenadine": {
        "class": "Antihistamine",
        "plain": "Relieves allergy symptoms without much drowsiness.",
        "typical_use": "Allergies, hay fever, hives",
    },
    "cetirizine": {
        "class": "Antihistamine",
        "plain": "Relieves allergy symptoms; can cause mild drowsiness.",
        "typical_use": "Allergies, itching, hay fever",
    },
    "pheniramine": {
        "class": "Antihistamine",
        "plain": "Relieves allergy symptoms; more sedating than newer antihistamines.",
        "typical_use": "Allergies, cold symptoms",
    },
    "theophylline+etophylline": {
        "class": "Bronchodilator",
        "plain": "Relaxes airway muscles to make breathing easier.",
        "typical_use": "Asthma, COPD, breathlessness",
    },
    "salbutamol": {
        "class": "Bronchodilator (SABA)",
        "plain": "Quickly opens the airways during an asthma attack.",
        "typical_use": "Asthma, wheezing, breathlessness",
    },
    "montelukast": {
        "class": "Leukotriene receptor antagonist",
        "plain": "Reduces airway inflammation to prevent asthma/allergy symptoms.",
        "typical_use": "Asthma, allergic rhinitis",
    },
    "levothyroxine": {
        "class": "Thyroid hormone replacement",
        "plain": "Replaces the thyroid hormone the body isn't making enough of.",
        "typical_use": "Hypothyroidism",
    },
    "losartan": {
        "class": "Antihypertensive (ARB)",
        "plain": "Relaxes blood vessels to lower blood pressure.",
        "typical_use": "High blood pressure",
    },
    "amlodipine": {
        "class": "Antihypertensive (calcium channel blocker)",
        "plain": "Relaxes blood vessels to lower blood pressure.",
        "typical_use": "High blood pressure, angina",
    },
    "bisoprolol": {
        "class": "Antihypertensive (beta blocker)",
        "plain": "Slows the heart rate and reduces its workload.",
        "typical_use": "High blood pressure, heart conditions",
    },
    "phenylephrine": {
        "class": "Decongestant",
        "plain": "Shrinks swollen nasal blood vessels to relieve a blocked nose.",
        "typical_use": "Nasal congestion",
    },
    "chlorpheniramine": {
        "class": "Antihistamine",
        "plain": "Relieves allergy/cold symptoms; can cause drowsiness.",
        "typical_use": "Cold, allergy symptoms",
    },
}

# Known, well-documented drug-drug interactions (generic-name pairs).
# Severity: "major" | "moderate" | "minor" — simplified for demo purposes.
# Source basis: widely published pharmacology references (e.g. BNF-style
# interaction warnings). This is a curated SUBSET for demonstration, not a
# clinical decision tool.
INTERACTIONS = [
    {
        "pair": ("warfarin", "aspirin"),
        "severity": "major",
        "reason": "Both increase bleeding risk; combined use significantly raises risk of serious bleeding.",
    },
    {
        "pair": ("warfarin", "ibuprofen"),
        "severity": "major",
        "reason": "NSAIDs like ibuprofen increase bleeding risk when combined with warfarin.",
    },
    {
        "pair": ("aspirin", "ibuprofen"),
        "severity": "moderate",
        "reason": "Ibuprofen can reduce aspirin's protective heart effect and raise GI bleeding risk.",
    },
    {
        "pair": ("metformin", "ciprofloxacin"),
        "severity": "moderate",
        "reason": "Fluoroquinolones can affect blood sugar control in diabetics on metformin.",
    },
    {
        "pair": ("atorvastatin", "azithromycin"),
        "severity": "moderate",
        "reason": "Certain macrolide antibiotics can raise statin levels, increasing muscle-damage risk.",
    },
    {
        "pair": ("losartan", "ibuprofen"),
        "severity": "moderate",
        "reason": "NSAIDs can reduce the blood-pressure-lowering effect of ARBs like losartan and stress the kidneys.",
    },
    {
        "pair": ("amlodipine", "bisoprolol"),
        "severity": "minor",
        "reason": "Combination is common but can cause additive blood-pressure lowering — monitor for dizziness.",
    },
    {
        "pair": ("omeprazole", "atorvastatin"),
        "severity": "minor",
        "reason": "Rare interaction; generally safe but noted in some interaction databases.",
    },
    {
        "pair": ("theophylline+etophylline", "ciprofloxacin"),
        "severity": "major",
        "reason": "Ciprofloxacin can raise theophylline levels to toxic range, risking seizures/arrhythmia.",
    },
    {
        "pair": ("warfarin", "metronidazole"),
        "severity": "major",
        "reason": "Metronidazole significantly increases warfarin's blood-thinning effect, raising bleeding risk.",
    },
]

DOSAGE_UNITS = [
    "mg", "mcg", "g", "ml", "iu", "units",
]

FREQUENCY_PATTERNS = [
    "od", "bd", "tds", "qid", "hs", "sos", "stat",
    "once daily", "twice daily", "thrice daily", "four times a day",
    "before food", "after food", "at bedtime",
]
