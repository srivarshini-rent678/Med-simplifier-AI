import type { Entity } from "../types";
import { normaliseLine } from "./format";

export type VerificationStatus = "matched" | "discrepancy" | "missing";

export interface LineVerification {
  /** The raw (un-normalised) line from raw_text, or entity.line if not found */
  rawLine: string;
  /** Overall verification status for this medicine row */
  status: VerificationStatus;
  /** Short badge label */
  statusLabel: string;
  /** Specific human-readable reasons why this row is matched, amber, or missing */
  reasons: string[];
  /** Whether the dosage value itself is suspect or missing (never treat as confirmed!) */
  dosageUncertain: boolean;
  /** Whether the frequency value is missing */
  frequencyMissing: boolean;
  /** Explicit instructions present verbatim on this prescription line (e.g., "After food", "Before food", "For 3 days") */
  explicitInstructions: string[];
}

/**
 * Extract only explicit instructions that actually appear on the prescription line.
 * Never invents or infers instructions not written on the line.
 */
export function extractExplicitInstructions(line: string): string[] {
  const found: string[] = [];
  const lower = line.toLowerCase();

  if (/\bafter\s+(food|meals?|breakfast|lunch|dinner)\b/.test(lower)) {
    const m = line.match(/\bafter\s+(?:food|meals?|breakfast|lunch|dinner)\b/i);
    if (m) found.push(capitaliseFirst(m[0]));
  } else if (/\bbefore\s+(food|meals?|breakfast|lunch|dinner)\b/.test(lower) || /\bbbf\b/.test(lower)) {
    const m = line.match(/\bbefore\s+(?:food|meals?|breakfast|lunch|dinner)\b/i);
    found.push(m ? capitaliseFirst(m[0]) : "Before breakfast (BBF)");
  } else if (/\bwith\s+(food|meals?|water|milk)\b/.test(lower)) {
    const m = line.match(/\bwith\s+(?:food|meals?|water|milk)\b/i);
    if (m) found.push(capitaliseFirst(m[0]));
  } else if (/\bempty\s+stomach\b/.test(lower)) {
    found.push("On an empty stomach");
  }

  // Explicit duration written on the line, e.g. "x 3 days", "ODx3 days", "for 5 days", "x 1 week"
  const dur = line.match(/(?:\bx|\bfor)\s*(\d+\s*(?:days?|weeks?|months?))\b/i)
    || line.match(/\b(?:od|bd|tds|tid|qid|hs)x(\d+\s*(?:days?|weeks?|months?))\b/i);
  if (dur) {
    found.push(`Duration: ${dur[1].replace(/\s+/g, " ").trim()}`);
  }

  return found;
}

function capitaliseFirst(s: string): string {
  const trimmed = s.replace(/\s+/g, " ").trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

/**
 * Find the original un-normalised OCR line from raw_text that corresponds to entity.line.
 */
export function findRawLine(rawText: string, entity: Entity): string {
  const target = normaliseLine(entity.line);
  for (const raw of rawText.split("\n")) {
    if (normaliseLine(raw) === target) return raw.trim();
  }
  return entity.line.trim();
}

/**
 * Deterministically inspect an extracted medicine entity against its raw OCR line
 * to flag missing values or potential OCR digit misreads.
 */
export function verifyEntity(entity: Entity, rawText: string, fromImage: boolean): LineVerification {
  const rawLine = findRawLine(rawText, entity);
  const reasons: string[] = [];
  let dosageUncertain = false;
  let frequencyMissing = false;

  // 1. Check dosage validity
  if (!entity.dosage) {
    dosageUncertain = true;
    reasons.push("Dosage strength could not be found on this line.");
  } else {
    const numMatch = entity.dosage.match(/^(\d+(?:\.\d+)?)/);
    const numStr = numMatch ? numMatch[1] : "";
    const numVal = Number.parseFloat(numStr);
    if (!numStr || Number.isNaN(numVal) || numVal <= 0 || /^0\d/.test(numStr)) {
      dosageUncertain = true;
      reasons.push(`Extracted dose "${entity.dosage}" looks incomplete or misread by OCR (for example, "500 mg" read as "00 mg").`);
    }
  }

  // 2. Check frequency presence
  if (!entity.frequency) {
    frequencyMissing = true;
    if (/\b(?:od|bd|tds|tid|qid|hs)x\d/i.test(rawLine)) {
      reasons.push("Timing code was attached to duration (e.g. 'ODx3') without a space, so frequency wasn't confirmed.");
    } else {
      reasons.push("How often to take this medicine was not found on this line.");
    }
  }

  // 3. Check for OCR fused characters or suspicious digit readings in the raw line
  let hasOcrDiscrepancy = false;
  if (!dosageUncertain && entity.dosage) {
    const rawCompact = rawLine.replace(/\s+/g, " ");
    // Did the raw OCR line fuse the medicine name directly into digits without a space? (e.g. "Dolo860mg", "AzithralS00mg")
    const fusedPattern = new RegExp(`${escapeRegex(entity.drug_mention)}\\d+`, "i");
    if (fusedPattern.test(rawCompact)) {
      hasOcrDiscrepancy = true;
      dosageUncertain = true;
      reasons.push(
        `OCR read "${entity.drug_mention}" and "${entity.dosage}" without a space in "${rawCompact}". OCR often misreads digits (e.g. 650 mg → 860 mg) — please verify against your original prescription.`
      );
    }

    // Also flag unusual paracetamol tablet strengths like 860 mg even if spaced
    const numVal = Number.parseFloat(entity.dosage);
    if (
      !hasOcrDiscrepancy &&
      entity.generic.toLowerCase() === "paracetamol" &&
      ![125, 250, 325, 500, 650, 1000].includes(numVal)
    ) {
      hasOcrDiscrepancy = true;
      dosageUncertain = true;
      reasons.push(
        `Strength "${entity.dosage}" is unusual for paracetamol (common strengths are 500 mg or 650 mg). Please check your original prescription.`
      );
    }
  }

  // Did OCR attach a stray letter to the brand name (e.g. "AzithralS" from "Azithral 500mg")?
  if (/[a-z][A-Z]$/.test(entity.drug_mention)) {
    hasOcrDiscrepancy = true;
    reasons.push(
      `Medicine name "${entity.drug_mention}" has a trailing capital letter that may be a misread number from the prescription.`
    );
  }

  let status: VerificationStatus = "matched";
  let statusLabel = "Matched";

  if (!entity.dosage || frequencyMissing || (dosageUncertain && !hasOcrDiscrepancy)) {
    status = "missing";
    statusLabel = !entity.dosage || (dosageUncertain && !hasOcrDiscrepancy) ? "Invalid / Missing Dose" : "Missing Timing";
  } else if (hasOcrDiscrepancy) {
    status = "discrepancy";
    statusLabel = "Verify OCR Dose";
  } else if (fromImage) {
    status = "matched";
    statusLabel = "Matched · Check Rx";
    reasons.push("Medicine name, dose, and timing format matched cleanly.");
  } else {
    reasons.push("Medicine name, dose, and timing matched cleanly.");
  }

  return {
    rawLine,
    status,
    statusLabel,
    reasons,
    dosageUncertain,
    frequencyMissing,
    explicitInstructions: extractExplicitInstructions(rawLine),
  };
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface MedicinePlainExplanation {
  /** Plain-language summary extracted from the AI/template markdown for this specific medicine, if found */
  aiBullet?: string;
}

/**
 * Extracts per-medicine bullet explanations and interaction/reminder sections from the LLM markdown
 * so we can present structured, easy-to-read cards on "Understand My Prescription" without losing any AI content.
 */
export function splitExplanationByMedicine(markdown: string, entities: Entity[]): {
  perMedicine: Map<number, string>;
  interactionNotes: string[];
  closingNotes: string[];
} {
  const perMedicine = new Map<number, string>();
  const interactionNotes: string[] = [];
  const closingNotes: string[] = [];

  // Split markdown by ## headings
  const sections = markdown.split(/^##\s+/m).filter((s) => s.trim());

  for (const sec of sections) {
    const firstNewline = sec.indexOf("\n");
    const heading = (firstNewline === -1 ? sec : sec.slice(0, firstNewline)).trim().toLowerCase();
    const body = (firstNewline === -1 ? "" : sec.slice(firstNewline + 1)).trim();

    const isMedicineSection =
      heading.includes("medicine") ||
      heading.includes("what this prescription contains") ||
      heading.includes("what they do") ||
      heading.includes("prescribed");
    const isInteractionSection =
      heading.includes("interaction") ||
      heading.includes("careful") ||
      heading.includes("safety") ||
      heading.includes("warning");

    if (isMedicineSection) {
      // Split into top-level bullet items (- ...)
      const bullets = body
        .split(/\n(?=\s*[-*•]\s+)/)
        .map((b) => b.replace(/^\s*[-*•]\s+/, "").trim())
        .filter(Boolean);

      entities.forEach((entity, idx) => {
        const mention = entity.drug_mention.toLowerCase();
        const gen = entity.generic.split("+")[0].trim().toLowerCase();
        const match = bullets.find((b) => {
          const lower = b.toLowerCase();
          return lower.includes(mention) || (gen.length > 3 && lower.includes(gen));
        });
        if (match) {
          // Strip leading "**DrugName (...) –** " or "**DrugName** — " so the body reads cleanly
          const cleaned = match
            .replace(/^\*\*[^*]+\*\*\s*(?:\([^)]*\))?\s*[-–—:]?\s*/i, "")
            .replace(/^[-–—:]+\s*/, "")
            .replace(/\s*\n\s*/g, " ")
            .replace(/^\*([^*]+)\*$/, "$1")
            .trim();
          perMedicine.set(idx, cleaned || match);
        }
      });
    } else if (isInteractionSection) {
      const bullets = body
        .split(/\n(?=\s*[-*•]\s+)/)
        .map((b) => b.replace(/^\s*[-*•]\s+/, "").replace(/\s*\n\s*/g, " ").trim())
        .filter(Boolean);
      interactionNotes.push(...bullets);
    } else if (body) {
      const cleaned = body.replace(/^[-*•]\s+/gm, "").trim();
      if (cleaned) closingNotes.push(cleaned);
    }
  }

  return { perMedicine, interactionNotes, closingNotes };
}
