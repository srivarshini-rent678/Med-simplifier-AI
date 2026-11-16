// Types for the FastAPI responses, written from real responses in evidence/after-openfda/
// and from app/main.py, app/ner_extractor.py, app/openfda_client.py, app/interaction_checker.py.

/** Frequency codes the backend can return (ner_extractor FREQ_REGEX, upper-cased). */
export type FrequencyCode =
  | "OD" | "BD" | "TDS" | "TID" | "QID" | "HS" | "SOS" | "STAT"
  | "1-0-1" | "1-1-1" | "0-0-1" | "1-0-0";

/** Where a medicine's description came from (openfda_client). */
export type InfoSource = "openFDA" | "local" | "none";

export interface DrugInfo {
  /** Missing when source is "none"; can be null when openFDA has no class and there's no local entry. */
  class?: string | null;
  plain?: string;
  typical_use?: string | null;
  source: InfoSource;
  /** Only when source is "openFDA": the label used, e.g. "Warfarin Sodium". */
  fda_label?: string;
}

export interface Entity {
  drug_mention: string;          // as written/OCR'd, e.g. "Ecosprin"
  generic: string;               // e.g. "aspirin", or a combo like "pantoprazole+domperidone"
  dosage: string | null;         // e.g. "75 mg"
  frequency: FrequencyCode | null;
  line: string;                  // source line, for traceability
  info: DrugInfo;
}

export type Severity = "major" | "moderate" | "minor";

export interface Interaction {
  drug_a: string;                // generic names, lower-case
  drug_b: string;
  severity: Severity;
  reason: string;
}

/** 200 response of POST /api/analyze/text and POST /api/analyze/image */
export interface AnalysisResult {
  raw_text: string;
  entities: Entity[];
  interactions: Interaction[];     // sorted: major first
  explanation: string;             // markdown; ends with a "live LLM call failed" note if Groq fell back
}

/** 422 response of POST /api/analyze/image when OCR finds no usable text */
export type OcrErrorCode = "invalid_image" | "no_text" | "ocr_unavailable" | "ocr_failed";

export interface OcrErrorResponse {
  detail: { code: OcrErrorCode; message: string };
}

/** Request body of POST /api/analyze/text */
export interface TextAnalyzeRequest {
  text: string;
}
