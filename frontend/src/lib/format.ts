/** Small helpers shared by components. */

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** "pantoprazole+domperidone" -> "Pantoprazole + Domperidone" */
export function genericLabel(generic: string): string {
  return generic.split("+").map((p) => titleCase(p.trim())).join(" + ");
}

/**
 * Make a raw OCR line comparable with entity.line, which the backend has already
 * normalised (mirrors _normalize() in app/ner_extractor.py).
 */
export function normaliseLine(s: string): string {
  return s.replaceAll("0mg", "0 mg").replaceAll("|", "l").replaceAll("l\\", "1").replace(/\s+/g, " ").trim();
}

export interface ParsedExplanation {
  markdown: string;
  /** Who wrote it */
  kind: "ai" | "template" | "fallback";
  /** Why the AI call failed, when kind === "fallback" */
  fallbackReason?: string;
}

const FALLBACK_NOTE = /\n*\*\(Note: live LLM call failed \[([^\]]*)\][^)]*\)\*\s*$/;
const TEMPLATE_START = "## What this prescription contains";

/**
 * The backend returns one markdown string. It is either written by the AI (Groq),
 * the built-in template (no API key), or the template plus a note that the AI call failed.
 */
export function parseExplanation(explanation: string): ParsedExplanation {
  const m = explanation.match(FALLBACK_NOTE);
  if (m) return { markdown: explanation.replace(FALLBACK_NOTE, "").trim(), kind: "fallback", fallbackReason: m[1] };
  if (explanation.trimStart().startsWith(TEMPLATE_START)) return { markdown: explanation, kind: "template" };
  return { markdown: explanation, kind: "ai" };
}
