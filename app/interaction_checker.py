"""
Rule-based drug interaction checker.

Given a list of generic drug names extracted by the NER layer, checks all
pairwise combinations against a curated interaction dataset and returns
flagged pairs with severity. This is deterministic lookup logic — the LLM
is NOT used to decide whether an interaction exists, only (later) to explain
it in plain language.
"""

import sys
import os
from itertools import combinations

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from data.drug_database import INTERACTIONS


def _normalize_pair(a: str, b: str):
    return tuple(sorted([a.lower(), b.lower()]))


# Build a fast lookup: frozenset({drugA, drugB}) -> interaction record
INTERACTION_INDEX = {
    _normalize_pair(*rec["pair"]): rec for rec in INTERACTIONS
}


def check_interactions(generic_names):
    """
    generic_names: list[str] of generic drug names (may include combo names
    like "amoxicillin+clavulanic acid" — split them for pairwise checks).

    Returns list of:
      {
        "drug_a": str, "drug_b": str,
        "severity": "major"|"moderate"|"minor",
        "reason": str
      }
    """
    # expand combo drugs into components for interaction lookups
    expanded = set()
    for name in generic_names:
        for part in name.split("+"):
            expanded.add(part.strip().lower())

    flagged = []
    for a, b in combinations(sorted(expanded), 2):
        key = _normalize_pair(a, b)
        if key in INTERACTION_INDEX:
            rec = INTERACTION_INDEX[key]
            flagged.append({
                "drug_a": a,
                "drug_b": b,
                "severity": rec["severity"],
                "reason": rec["reason"],
            })

    # sort majors first
    severity_rank = {"major": 0, "moderate": 1, "minor": 2}
    flagged.sort(key=lambda x: severity_rank.get(x["severity"], 3))
    return flagged


if __name__ == "__main__":
    test_drugs = ["warfarin", "aspirin", "metformin", "atorvastatin", "azithromycin"]
    for f in check_interactions(test_drugs):
        print(f)
