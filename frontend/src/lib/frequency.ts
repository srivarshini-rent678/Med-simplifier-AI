import type { Entity, FrequencyCode } from "../types";

export type Slot = "morning" | "afternoon" | "night";

export interface FrequencyInfo {
  /** Plain words, e.g. "Morning & night" */
  label: string;
  /** Short form of the code, e.g. "BD — twice a day" */
  detail: string;
  /** Timetable slots. Empty for "as needed" and one-time doses. */
  slots: Slot[];
  /** Where it goes if it has no slots */
  group?: "as-needed" | "one-time";
  /** Extra caution shown to the user */
  note?: string;
}

/** Common Indian prescription shorthand, decoded into plain words. */
export const FREQUENCIES: Record<FrequencyCode, FrequencyInfo> = {
  "1-0-0": { label: "Morning", detail: "1-0-0 — once, in the morning", slots: ["morning"] },
  "0-0-1": { label: "Night", detail: "0-0-1 — once, at night", slots: ["night"] },
  "1-0-1": { label: "Morning & night", detail: "1-0-1 — twice a day", slots: ["morning", "night"] },
  "1-1-1": { label: "Morning, afternoon & night", detail: "1-1-1 — three times a day", slots: ["morning", "afternoon", "night"] },
  OD: {
    label: "Once a day",
    detail: "OD — once daily",
    slots: ["morning"],
    note: "The time of day isn't written; shown in the morning. Ask your doctor when to take it.",
  },
  BD: { label: "Twice a day", detail: "BD — twice daily (usually morning & night)", slots: ["morning", "night"] },
  TDS: { label: "Three times a day", detail: "TDS — three times daily", slots: ["morning", "afternoon", "night"] },
  TID: { label: "Three times a day", detail: "TID — three times daily", slots: ["morning", "afternoon", "night"] },
  QID: {
    label: "Four times a day",
    detail: "QID — four times daily",
    slots: ["morning", "afternoon", "night"],
    note: "Four doses a day: the timetable shows three times; the fourth is usually in the evening.",
  },
  HS: { label: "At bedtime", detail: "HS — at bedtime", slots: ["night"] },
  SOS: { label: "Only when needed", detail: "SOS — if required", slots: [], group: "as-needed" },
  STAT: { label: "Once, immediately", detail: "STAT — one dose straight away", slots: [], group: "one-time" },
};

export const UNKNOWN_FREQUENCY: FrequencyInfo = {
  label: "Not found",
  detail: "No timing was found on this line",
  slots: [],
  note: "Check how often to take this on your prescription.",
};

export function decodeFrequency(code: Entity["frequency"]): FrequencyInfo {
  return (code && FREQUENCIES[code]) || UNKNOWN_FREQUENCY;
}
