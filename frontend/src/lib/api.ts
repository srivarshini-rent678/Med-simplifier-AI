import type { AnalysisResult, OcrErrorCode, OcrErrorResponse } from "../types";

export type ApiErrorKind = "network" | "ocr" | "server";

/** A failed analysis, with a message that is safe to show to the user. */
export class AnalysisError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string,
    public code?: OcrErrorCode,
    public status?: number,
  ) {
    super(message);
  }
}

function isOcrError(body: unknown): body is OcrErrorResponse {
  const d = (body as OcrErrorResponse | null)?.detail;
  return typeof d === "object" && d !== null && typeof d.code === "string" && typeof d.message === "string";
}

async function send(request: () => Promise<Response>): Promise<AnalysisResult> {
  let res: Response;
  try {
    res = await request();
  } catch {
    throw new AnalysisError("network", "Can't reach the analysis server. Please check that the backend is running.");
  }
  if (res.ok) return (await res.json()) as AnalysisResult;

  const body: unknown = await res.json().catch(() => null);
  if (res.status === 422 && isOcrError(body)) {
    throw new AnalysisError("ocr", body.detail.message, body.detail.code, 422);
  }
  throw new AnalysisError("server", `The server had a problem (HTTP ${res.status}). Please try again.`, undefined, res.status);
}

export function analyzeImage(file: File): Promise<AnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  return send(() => fetch("/api/analyze/image", { method: "POST", body: form }));
}

export function analyzeText(text: string): Promise<AnalysisResult> {
  return send(() =>
    fetch("/api/analyze/text", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }),
  );
}
