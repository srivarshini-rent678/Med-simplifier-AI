"""
Medical NER extraction layer.

Extracts drug mentions, dosages, and frequencies from raw OCR text using a
dictionary-matching + regex pipeline (no LLM involved here — this is the
"real engineering" layer the project is built around).

Approach:
1. Normalize OCR text (fix common OCR confusions, lowercase, strip noise)
2. Fuzzy-match tokens against the brand/generic drug dictionary
3. Regex-extract dosage (number + unit) and frequency near each drug mention
4. Return structured entities: [{drug, generic, dosage, frequency, raw_line}]
"""

import re
import sys
import os
from difflib import SequenceMatcher

sys.path.append(os.path.join(os.path.dirname(__file__), ".."))
from data.drug_database import BRAND_TO_GENERIC, GENERIC_INFO, DOSAGE_UNITS, FREQUENCY_PATTERNS

# Build a single lookup: any known name (brand or generic) -> generic name
ALL_KNOWN_NAMES = {}
for brand, generic in BRAND_TO_GENERIC.items():
    ALL_KNOWN_NAMES[brand] = generic
for generic in GENERIC_INFO.keys():
    # allow generics that are combos to also match on their first component
    ALL_KNOWN_NAMES[generic] = generic

DOSAGE_REGEX = re.compile(
    r"(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu|units?)\b", re.IGNORECASE
)

FREQ_REGEX = re.compile(
    r"\b(od|bd|tds|tid|qid|hs|sos|stat|1-0-1|1-1-1|0-0-1|1-0-0)\b",
    re.IGNORECASE,
)


def _normalize(text: str) -> str:
    """Fix common OCR misreads and normalize whitespace/case."""
    replacements = {
        "0mg": "0 mg",
        "|": "l",
        "l\\": "1",
    }
    t = text
    for bad, good in replacements.items():
        t = t.replace(bad, good)
    # collapse multiple spaces/newlines but keep line breaks for line-level parsing
    t = re.sub(r"[ \t]+", " ", t)
    return t


def _fuzzy_match(token: str, threshold: float = 0.82):
    """Return the best matching known drug name for a token, or None."""
    token = token.lower().strip(".,;:()")
    if len(token) < 3:
        return None
    if token in ALL_KNOWN_NAMES:
        return ALL_KNOWN_NAMES[token]
    best_score, best_generic = 0.0, None
    for name, generic in ALL_KNOWN_NAMES.items():
        score = SequenceMatcher(None, token, name).ratio()
        if score > best_score:
            best_score, best_generic = score, generic
    if best_score >= threshold:
        return best_generic
    return None


def extract_entities(raw_text: str):
    """
    Main extraction entry point.

    Returns a list of dicts:
      {
        "drug_mention": str,     # what was actually written/OCR'd
        "generic": str,          # normalized generic name
        "dosage": str | None,    # e.g. "500 mg"
        "frequency": str | None, # e.g. "BD"
        "line": str,             # source line, for traceability
      }
    """
    text = _normalize(raw_text)
    lines = [l for l in text.split("\n") if l.strip()]

    entities = []
    seen = set()

    for line in lines:
        tokens = re.findall(r"[A-Za-z][A-Za-z\-]{2,}", line)
        line_generic = None
        line_mention = None

        for tok in tokens:
            generic = _fuzzy_match(tok)
            if generic:
                line_generic = generic
                line_mention = tok
                break  # first drug-like token on the line

        if not line_generic:
            continue

        dosage_match = DOSAGE_REGEX.search(line)
        dosage = f"{dosage_match.group(1)} {dosage_match.group(2)}" if dosage_match else None

        freq_match = FREQ_REGEX.search(line)
        frequency = freq_match.group(1).upper() if freq_match else None

        key = (line_generic, dosage, frequency)
        if key in seen:
            continue
        seen.add(key)

        entities.append({
            "drug_mention": line_mention,
            "generic": line_generic,
            "dosage": dosage,
            "frequency": frequency,
            "line": line.strip(),
        })

    return entities


if __name__ == "__main__":
    sample = """
    Rx
    1. Tab Dolo 650mg - 1-0-1 after food
    2. Cap Pan-D 40mg OD before food
    3. Tab Azithral 500mg OD x 3 days
    4. Tab Ecosprin 75mg HS
    """
    for e in extract_entities(sample):
        print(e)
