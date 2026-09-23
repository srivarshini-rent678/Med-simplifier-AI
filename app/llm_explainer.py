"""
LLM explanation layer — the THIN, final step of the pipeline.

By design, the LLM never decides what drugs were found or whether an
interaction exists — that's all done deterministically upstream (NER +
rule-based interaction checker). The LLM's only job here is to turn
structured findings into a warm, plain-language explanation for a patient.

This makes the LLM call optional: if no API key is configured, a
template-based fallback still produces a fully usable, correct report —
useful for offline demos / grading without needing an API key.

Supports Anthropic's Claude API. Swap ANTHROPIC_API_KEY env var to enable.
"""

import os
import json

API_KEY = os.environ.get("ANTHROPIC_API_KEY")
MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-4-6")


def _template_fallback(entities, interactions):
    """No-LLM fallback: builds a clean plain-language report from templates."""
    lines = []
    lines.append("## What this prescription contains\n")
    for e in entities:
        info = e.get("info", {})
        dose = f" ({e['dosage']})" if e.get("dosage") else ""
        freq = f", {e['frequency']}" if e.get("frequency") else ""
        lines.append(
            f"- **{e['drug_mention']}**{dose}{freq} — {info.get('plain', 'Medicine details not in local database.')} "
            f"*Typically used for: {info.get('typical_use', 'N/A')}*"
        )

    if interactions:
        lines.append("\n## Things to be careful about\n")
        for i in interactions:
            icon = {"major": "🔴", "moderate": "🟠", "minor": "🟡"}.get(i["severity"], "⚪")
            lines.append(f"- {icon} **{i['drug_a'].title()} + {i['drug_b'].title()}** ({i['severity']}): {i['reason']}")
    else:
        lines.append("\n## Things to be careful about\n")
        lines.append("- No known interactions found between the detected medicines in our reference dataset.")

    lines.append(
        "\n---\n*This is an educational simplification, not medical advice. "
        "Always confirm with your doctor or pharmacist before making any changes.*"
    )
    return "\n".join(lines)


def _call_anthropic(entities, interactions):
    import urllib.request

    structured_summary = {
        "medicines": [
            {
                "name": e["drug_mention"],
                "generic": e["generic"],
                "dosage": e.get("dosage"),
                "frequency": e.get("frequency"),
                "class": e.get("info", {}).get("class"),
                "typical_use": e.get("info", {}).get("typical_use"),
            }
            for e in entities
        ],
        "flagged_interactions": interactions,
    }

    prompt = f"""You are a medical-literacy assistant helping a patient in India understand their prescription.
You are given STRUCTURED, already-verified data (extracted by a separate NER pipeline and checked
against an interaction database) — do not invent any drug names, dosages, or interactions beyond what's given.

Structured findings:
{json.dumps(structured_summary, indent=2)}

Write a short, warm, plain-language explanation (max ~200 words) covering:
1. What each medicine is for, in everyday language
2. Any flagged interaction warnings, explained simply, with the severity clearly stated
3. A gentle closing reminder to consult their doctor/pharmacist for any changes

Use simple sentences. Avoid jargon. Format with markdown headers and bullet points."""

    body = json.dumps({
        "model": MODEL,
        "max_tokens": 600,
        "messages": [{"role": "user", "content": prompt}],
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://api.anthropic.com/v1/messages",
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-api-key": API_KEY,
            "anthropic-version": "2023-06-01",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read())
    text_blocks = [b["text"] for b in data.get("content", []) if b.get("type") == "text"]
    return "\n".join(text_blocks) if text_blocks else _template_fallback(entities, interactions)


def generate_explanation(entities, interactions):
    """
    entities: list from ner_extractor, each optionally enriched with 'info'
              (drug class / plain description) before calling this.
    interactions: list from interaction_checker.check_interactions()
    """
    if API_KEY:
        try:
            return _call_anthropic(entities, interactions)
        except Exception as exc:  # network/API failure -> safe fallback, never crash
            fallback = _template_fallback(entities, interactions)
            return fallback + f"\n\n*(Note: live LLM call failed [{exc}], showing template-based explanation.)*"
    return _template_fallback(entities, interactions)


if __name__ == "__main__":
    sample_entities = [
        {"drug_mention": "Dolo", "generic": "paracetamol", "dosage": "650 mg", "frequency": "1-0-1",
         "info": {"class": "Analgesic", "plain": "A common painkiller and fever reducer.", "typical_use": "Fever, pain"}},
    ]
    print(generate_explanation(sample_entities, []))
