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
    throw new AnalysisError("network", BACKEND_DOWN);
  }
  if (res.ok) return (await res.json()) as AnalysisResult;

  const body: unknown = await res.json().catch(() => null);
  if (res.status === 422 && isOcrError(body)) {
    throw new AnalysisError("ocr", body.detail.message, body.detail.code, 422);
  }
  // In development the Vite proxy answers 5xx (with no JSON) when FastAPI isn't running.
  if (res.status >= 500 && body === null && !(await backendUp())) {
    throw new AnalysisError("network", BACKEND_DOWN, undefined, res.status);
  }
  throw new AnalysisError("server", `The server had a problem (HTTP ${res.status}). Please try again.`, undefined, res.status);
}

const BACKEND_DOWN = "Can't reach the analysis server. Please check that the backend is running.";

async function backendUp(): Promise<boolean> {
  try {
    return (await fetch("/api/health")).ok;
  } catch {
    return false;
  }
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
