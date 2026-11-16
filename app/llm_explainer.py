"""
LLM explanation layer — the THIN, final step of the pipeline.

By design, the LLM never decides what drugs were found or whether an
interaction exists — that's all done deterministically upstream (NER +
rule-based interaction checker). The LLM's only job here is to turn
structured findings into a warm, plain-language explanation for a patient.

This makes the LLM call optional: if no API key is configured, a
template-based fallback still produces a fully usable, correct report —
useful for offline demos / grading without needing an API key.

Uses Groq's free, OpenAI-compatible Chat Completions API.
Set GROQ_API_KEY (and optionally LLM_MODEL) in a .env file to enable.
"""

import os
import json
import logging
import time
import urllib.error
import urllib.request

try:
    from dotenv import load_dotenv
    load_dotenv()  # reads .env if present; never overrides variables already set
except ImportError:
    pass

API_KEY = os.environ.get("GROQ_API_KEY")
MODEL = os.environ.get("LLM_MODEL") or "openai/gpt-oss-120b"
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
MAX_TOKENS = 1024        # headroom for long prescriptions (+ gpt-oss hidden reasoning)
RETRY_WAIT_SECONDS = 2   # default pause before the single retry on HTTP 429
MAX_RETRY_WAIT = 5       # never wait longer than this, even if Groq asks to

logger = logging.getLogger(__name__)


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


def _build_messages(entities, interactions):
    """Build the [system, user] chat messages from the structured findings."""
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

    system = """You are a medical-literacy assistant helping a patient in India understand their prescription.
You are given STRUCTURED, already-verified data (extracted by a separate NER pipeline and checked
against an interaction database) — do not invent any drug names, dosages, or interactions beyond what's given."""

    user = f"""Structured findings:
{json.dumps(structured_summary, indent=2)}

Write a short, warm, plain-language explanation (max ~200 words) covering:
1. What each medicine is for, in everyday language
2. Any flagged interaction warnings, explained simply, with the severity clearly stated
3. A gentle closing reminder to consult their doctor/pharmacist for any changes

Use simple sentences. Avoid jargon. Format with markdown headers and bullet points."""

    return [
        {"role": "system", "content": system},
        {"role": "user", "content": user},
    ]


def _retry_wait(http_error):
    """Seconds to wait after a 429: Groq's Retry-After header if sensible, else the default."""
    try:
        wait = float(http_error.headers.get("Retry-After"))
    except (AttributeError, TypeError, ValueError):
        wait = RETRY_WAIT_SECONDS
    return max(0.0, min(wait, MAX_RETRY_WAIT))


def _request_body(entities, interactions):
    body = {
        "model": MODEL,
        "messages": _build_messages(entities, interactions),
        "temperature": 0.3,
        "max_tokens": MAX_TOKENS,
    }
    # gpt-oss models "think" before answering; keep that short so the thinking
    # can't use up max_tokens. Other models may reject this field, so only send it here.
    if MODEL.startswith("openai/gpt-oss"):
        body["reasoning_effort"] = "low"
    return body


def _call_groq(entities, interactions):
    body = json.dumps(_request_body(entities, interactions)).encode("utf-8")

    req = urllib.request.Request(
        GROQ_URL,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {API_KEY}",
            # Groq sits behind Cloudflare, which rejects urllib's default User-Agent
            "User-Agent": "MedSimplifier/1.0",
        },
        method="POST",
    )

    # Try once; on HTTP 429 (rate limited) wait briefly and retry once.
    # Any other error, or a second 429, is raised to generate_explanation -> fallback.
    for attempt in range(2):
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read())
            break
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt == 0:
                time.sleep(_retry_wait(exc))
                continue
            raise

    choices = data.get("choices") or []
    content = (choices[0].get("message", {}).get("content") or "").strip() if choices else ""
    if not content:
        # e.g. a reasoning model used every token on thinking (finish_reason="length")
        finish = choices[0].get("finish_reason") if choices else None
        logger.warning("Groq returned empty content (model=%s, finish_reason=%s); using template", MODEL, finish)
        raise RuntimeError(f"empty response from model (finish_reason={finish})")
    return content


def generate_explanation(entities, interactions):
    """
    entities: list from ner_extractor, each optionally enriched with 'info'
              (drug class / plain description) before calling this.
    interactions: list from interaction_checker.check_interactions()
    """
    if API_KEY:
        try:
            return _call_groq(entities, interactions)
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
