import type { AnalysisResult } from "../types";

/** One saved analysis. Images are NOT stored (size and privacy); only the analysis result. */
export interface HistoryEntry {
  id: string;
  savedAt: string;                 // ISO date
  source: "image" | "text";
  title: string;                   // e.g. "Dolo, Pan-D, Azithral +1"
  result: AnalysisResult;
}

const KEY = "medsimplifier.history.v1";
const MAX = 5;

function isEntry(x: unknown): x is HistoryEntry {
  const e = x as HistoryEntry;
  return !!e && typeof e.id === "string" && typeof e.savedAt === "string" && Array.isArray(e.result?.entities);
}

/** Read history; any problem (storage blocked, corrupt data) gives an empty list. */
export function loadHistory(): HistoryEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isEntry).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

function save(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    /* storage full or blocked: history just isn't kept */
  }
}

export function titleFor(result: AnalysisResult): string {
  const names = result.entities.map((e) => e.drug_mention);
  if (!names.length) return "No medicines found";
  return names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : "");
}

/** Add an analysis to the front of the list, keeping the newest 5. */
export function addToHistory(result: AnalysisResult, source: HistoryEntry["source"]): { entries: HistoryEntry[]; id: string } {
  const entry: HistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
    source,
    title: titleFor(result),
    result,
  };
  const entries = [entry, ...loadHistory()].slice(0, MAX);
  save(entries);
  return { entries, id: entry.id };
}

/** Replace the result of an existing entry (after the user corrects it). Adds it if it's gone. */
export function updateInHistory(id: string, result: AnalysisResult, source: HistoryEntry["source"]): { entries: HistoryEntry[]; id: string } {
  const current = loadHistory();
  if (!current.some((e) => e.id === id)) return addToHistory(result, source);
  const entries = current.map((e) => (e.id === id ? { ...e, result, title: titleFor(result), savedAt: new Date().toISOString() } : e));
  save(entries);
  return { entries, id };
}

export function clearHistory(): HistoryEntry[] {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return [];
}
