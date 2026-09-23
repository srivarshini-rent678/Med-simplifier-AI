"""
Quick end-to-end smoke test — runs the full pipeline without starting the
server. Useful to verify your environment is set up correctly.

Run: python test_pipeline.py
"""

import sys
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

from app.ner_extractor import extract_entities
from app.interaction_checker import check_interactions
from app.llm_explainer import generate_explanation
from data.drug_database import GENERIC_INFO

SAMPLE_PRESCRIPTION = """
Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Metformin 500mg BD
4. Cap Azithral 500mg OD x 3 days
5. Tab Atorva 10mg HS
"""

def main():
    print("=" * 60)
    print("STEP 1: NER Extraction")
    print("=" * 60)
    entities = extract_entities(SAMPLE_PRESCRIPTION)
    for e in entities:
        e["info"] = GENERIC_INFO.get(e["generic"], {})
        print(f"  {e['drug_mention']:15s} -> {e['generic']:25s} {e.get('dosage','')} {e.get('frequency','')}")

    print("\n" + "=" * 60)
    print("STEP 2: Interaction Check")
    print("=" * 60)
    generics = [e["generic"] for e in entities]
    interactions = check_interactions(generics)
    if not interactions:
        print("  No interactions flagged.")
    for i in interactions:
        print(f"  [{i['severity'].upper()}] {i['drug_a']} + {i['drug_b']}: {i['reason']}")

    print("\n" + "=" * 60)
    print("STEP 3: Plain-Language Explanation (LLM or template fallback)")
    print("=" * 60)
    explanation = generate_explanation(entities, interactions)
    print(explanation)


if __name__ == "__main__":
    main()
