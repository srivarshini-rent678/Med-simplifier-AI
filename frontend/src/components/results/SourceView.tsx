import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  FileSearch,
  Image as ImageIcon,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import type { Entity, FrequencyCode } from "../../types";
import { Badge, Button, Card } from "../ui";
import { FREQUENCIES } from "../../lib/frequency";
import { cx, genericLabel, normaliseLine } from "../../lib/format";
import type { LineVerification } from "../../lib/verification";

interface EditableRow {
  key: number;
  name: string;
  dose: string;
  freq: FrequencyCode | "";
  instructions: string;
  originalLine: string;
}

const DOSE_WITH_UNIT = /^\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|units?)$/i;
let nextKey = 1;

function rowsFromEntities(entities: Entity[], verifications: LineVerification[]): EditableRow[] {
  return entities.map((e, i) => ({
    key: nextKey++,
    name: e.drug_mention,
    dose: e.dosage ?? "",
    freq: e.frequency ?? "",
    instructions: verifications[i]?.explicitInstructions.join(" ") ?? "",
    originalLine: verifications[i]?.rawLine ?? e.line,
  }));
}

function buildTextFromRows(rows: EditableRow[]): string {
  return rows
    .filter((r) => r.name.trim())
    .map((r, i) =>
      `${i + 1}. ${r.name.trim()} ${r.dose.trim()} ${r.freq} ${r.instructions.trim()}`
        .replace(/\s+/g, " ")
        .trim(),
    )
    .join("\n");
}

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-accent focus:outline-none";

export interface SourceViewProps {
  rawText: string;
  imageUrl?: string;
  entities: Entity[];
  verifications: LineVerification[];
  corrected?: boolean;
  confirmedRows: Record<number, boolean>;
  onToggleConfirmRow: (index: number) => void;
  onConfirmAllMatched: () => void;
  onCorrect: (text: string) => void;
  refreshing: boolean;
  reviewError?: string;
}

export function SourceView({
  rawText,
  imageUrl,
  entities,
  verifications,
  corrected = false,
  confirmedRows,
  onToggleConfirmRow,
  onConfirmAllMatched,
  onCorrect,
  refreshing,
  reviewError,
}: SourceViewProps) {
  const [rows, setRows] = useState<EditableRow[]>(() => rowsFromEntities(entities, verifications));
  const [editingRow, setEditingRow] = useState<number | null>(null);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [dropped, setDropped] = useState<string[]>([]);
  const submittedNames = useRef<string[] | null>(null);

  useEffect(() => {
    setRows(rowsFromEntities(entities, verifications));
    setEditingRow(null);
    if (submittedNames.current) {
      const found = new Set(entities.map((e) => e.drug_mention.toLowerCase()));
      setDropped(submittedNames.current.filter((n) => !found.has(n.toLowerCase())));
      submittedNames.current = null;
    }
  }, [entities, verifications]);

  const rebuiltText = buildTextFromRows(rows);
  const baselineText = buildTextFromRows(rowsFromEntities(entities, verifications));
  const hasEdits = rebuiltText !== baselineText;

  const badDose = (r: EditableRow) =>
    r.dose.trim() !== "" &&
    (!DOSE_WITH_UNIT.test(r.dose.trim()) ||
      Number.parseFloat(r.dose.trim()) <= 0 ||
      /^0\d/.test(r.dose.trim()));

  const updateRow = (key: number, patch: Partial<EditableRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function handleSaveCorrections() {
    submittedNames.current = rows.filter((r) => r.name.trim()).map((r) => r.name.trim());
    onCorrect(rebuiltText);
  }

  const usedLines = new Set(entities.map((e) => normaliseLine(e.line)));
  const rawLines = rawText.split("\n");

  const discrepancyCount = verifications.filter(
    (v, i) => (v.status === "discrepancy" || v.status === "missing") && !confirmedRows[i],
  ).length;

  return (
    <div className="space-y-6">
      {/* Critical Medical Safety Banner */}
      <Card className="border-moderate/50 bg-moderate-soft/35 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl bg-moderate-soft text-moderate">
              <ShieldAlert className="size-6" aria-hidden />
            </span>
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-ink">
                  Prescription Verification — What We Read
                </h2>
                {corrected && <Badge tone="verified">Corrected by you</Badge>}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-ink/85">
                <strong className="font-semibold text-ink">Medical safety notice:</strong> Automated text recognition (OCR) can misread numbers — especially medicine strengths and dosages (for example, reading{" "}
                <span className="font-semibold">650 mg</span> as <span className="font-semibold">860 mg</span> or{" "}
                <span className="font-semibold">500 mg</span> as <span className="font-semibold">00 mg</span>). Never treat uncertain values as confirmed without checking your original prescription or asking your doctor/pharmacist.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {discrepancyCount === 0 && entities.length > 0 && (
              <Button variant="secondary" size="sm" onClick={onConfirmAllMatched}>
                <CheckCircle2 className="size-4 text-verified" aria-hidden />
                Confirm all rows
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Optional side-by-side reference photo when uploaded */}
      {imageUrl && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2.5">
              <ImageIcon className="size-5 text-accent" aria-hidden />
              <h3 className="text-base font-bold text-ink">Original Prescription Photo</h3>
              <span className="text-xs text-muted">
                Compare each row in the table below against this image
              </span>
            </div>
          </div>
          <figure className="overflow-hidden rounded-xl border border-line bg-white p-2">
            <img
              src={imageUrl}
              alt="Uploaded prescription for verification"
              className="mx-auto max-h-72 w-full object-contain"
            />
          </figure>
        </Card>
      )}

      {/* Structured 3-Column Comparison & Correction Table */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <FileSearch className="size-5 text-accent" aria-hidden />
            <div>
              <h3 className="text-base font-bold text-ink">
                Line-by-Line OCR Comparison & Manual Correction
              </h3>
              <p className="text-xs text-muted">
                Edit any medicine name, strength, or timing below — changes automatically update your Medicines, Schedule, and AI Explanation.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone="verified">Green = Matched / Confirmed</Badge>
            <Badge tone="moderate">Amber = Potential Discrepancy</Badge>
            <Badge tone="major">Red = Missing / Invalid Info</Badge>
          </div>
        </div>

        {/* Desktop Column Headers */}
        <div className="hidden grid-cols-[1.15fr_1.65fr_1fr] gap-4 border-b border-line bg-surface-2/40 px-5 py-3 text-xs font-bold tracking-wide text-muted uppercase lg:grid">
          <div>1. Original Prescription Line</div>
          <div>2. Extracted by OCR System (Editable)</div>
          <div>3. Verification Status & Action</div>
        </div>

        <div className="divide-y divide-line">
          {rows.map((row, idx) => {
            const entity = entities[idx];
            const verification = verifications[idx];
            const isConfirmed = Boolean(confirmedRows[idx]);
            const isEditing = editingRow === idx || !entity;

            // Determine visual row status
            const status = !entity
              ? "discrepancy"
              : isConfirmed && !badDose(row) && row.freq
                ? "matched"
                : verification?.status ?? "matched";

            const rowBorder =
              status === "matched"
                ? "border-l-4 border-l-verified bg-verified-soft/15"
                : status === "discrepancy"
                  ? "border-l-4 border-l-moderate bg-moderate-soft/20"
                  : "border-l-4 border-l-major bg-major-soft/20";

            return (
              <div
                key={row.key}
                className={cx(
                  "grid gap-4 p-5 transition-colors lg:grid-cols-[1.15fr_1.65fr_1fr] lg:items-start",
                  rowBorder,
                )}
              >
                {/* Column 1: Information in the original prescription */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold tracking-wide text-muted uppercase lg:hidden">
                    1. Original Prescription Line
                  </span>
                  <div className="rounded-xl border border-line bg-surface px-3.5 py-2.5 font-mono text-sm text-ink shadow-2xs">
                    {row.originalLine || <span className="italic text-muted">Added manually by user</span>}
                  </div>
                  {entity && (
                    <p className="text-xs text-muted">
                      Mapped generic:{" "}
                      <strong className="font-semibold text-ink">
                        {genericLabel(entity.generic)}
                      </strong>
                    </p>
                  )}
                </div>

                {/* Column 2: Information extracted by OCR (or inline editor) */}
                <div className="space-y-2">
                  <span className="text-xs font-bold tracking-wide text-muted uppercase lg:hidden">
                    2. Extracted by OCR System
                  </span>

                  {isEditing ? (
                    <div className="space-y-2.5 rounded-xl border border-accent/30 bg-surface p-3.5 shadow-xs">
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-muted">
                            Medicine Name
                          </label>
                          <input
                            aria-label={`Medicine ${idx + 1} name`}
                            value={row.name}
                            onChange={(e) => updateRow(row.key, { name: e.target.value })}
                            placeholder="e.g. Dolo"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-muted">
                            Strength / Dose
                          </label>
                          <input
                            aria-label={`Medicine ${idx + 1} dose`}
                            value={row.dose}
                            onChange={(e) => updateRow(row.key, { dose: e.target.value })}
                            placeholder="e.g. 650 mg"
                            className={cx(
                              inputClass,
                              "tabular",
                              badDose(row) && "border-major bg-major-soft/30",
                            )}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-muted">
                            Frequency / Timing
                          </label>
                          <select
                            aria-label={`Medicine ${idx + 1} frequency`}
                            value={row.freq}
                            onChange={(e) =>
                              updateRow(row.key, { freq: e.target.value as EditableRow["freq"] })
                            }
                            className={inputClass}
                          >
                            <option value="">Not specified</option>
                            {Object.entries(FREQUENCIES).map(([code, f]) => (
                              <option key={code} value={code}>
                                {code} — {f.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {badDose(row) && (
                        <p className="text-xs font-semibold text-major">
                          Please enter a valid positive number and unit (e.g. "650 mg" or "500 mg").
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setRows((rs) => rs.filter((x) => x.key !== row.key))}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-major hover:underline"
                        >
                          <Trash2 className="size-3.5" aria-hidden /> Remove row
                        </button>
                        {entity && (
                          <button
                            type="button"
                            onClick={() => setEditingRow(null)}
                            className="text-xs font-semibold text-accent hover:underline"
                          >
                            Done editing row
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2.5">
                      {/* Medicine Name Cell */}
                      <div className="rounded-xl border border-verified/30 bg-surface px-3 py-2.5">
                        <span className="block text-[11px] font-semibold text-muted uppercase">
                          Medicine
                        </span>
                        <span className="mt-0.5 block truncate text-sm font-bold text-ink">
                          {row.name}
                        </span>
                      </div>

                      {/* Dose Cell */}
                      <div
                        className={cx(
                          "rounded-xl border px-3 py-2.5",
                          !row.dose || (verification?.dosageUncertain && !isConfirmed)
                            ? "border-moderate/50 bg-moderate-soft/40"
                            : "border-verified/30 bg-surface",
                        )}
                      >
                        <span className="block text-[11px] font-semibold text-muted uppercase">
                          Dose
                        </span>
                        <span
                          className={cx(
                            "tabular mt-0.5 block text-sm font-bold",
                            !row.dose || (verification?.dosageUncertain && !isConfirmed)
                              ? "text-moderate"
                              : "text-ink",
                          )}
                        >
                          {row.dose || "Missing"}
                        </span>
                      </div>

                      {/* Frequency Cell */}
                      <div
                        className={cx(
                          "rounded-xl border px-3 py-2.5",
                          !row.freq
                            ? "border-major/45 bg-major-soft/35"
                            : "border-verified/30 bg-surface",
                        )}
                      >
                        <span className="block text-[11px] font-semibold text-muted uppercase">
                          Timing
                        </span>
                        <span
                          className={cx(
                            "mt-0.5 block text-sm font-bold",
                            !row.freq ? "text-major" : "text-ink",
                          )}
                        >
                          {row.freq || "Missing"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Column 3: Verification Status & Actions */}
                <div className="space-y-2">
                  <span className="text-xs font-bold tracking-wide text-muted uppercase lg:hidden">
                    3. Verification Status
                  </span>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {isConfirmed ? (
                      <Badge tone="verified" icon={<CheckCircle2 className="size-3.5" />}>
                        Confirmed by you
                      </Badge>
                    ) : status === "matched" ? (
                      <Badge tone="verified" icon={<CheckCircle2 className="size-3.5" />}>
                        {verification?.statusLabel ?? "Matched"}
                      </Badge>
                    ) : status === "discrepancy" ? (
                      <Badge tone="moderate" icon={<TriangleAlert className="size-3.5" />}>
                        {verification?.statusLabel ?? "Verify OCR Dose"}
                      </Badge>
                    ) : (
                      <Badge tone="major" icon={<CircleAlert className="size-3.5" />}>
                        {verification?.statusLabel ?? "Missing Info"}
                      </Badge>
                    )}

                    <div className="flex items-center gap-1.5 print:hidden">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setEditingRow(editingRow === idx ? null : idx)}
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        {editingRow === idx ? "Close" : "Correct"}
                      </Button>

                      {entity && !verification?.dosageUncertain && !verification?.frequencyMissing && (
                        <Button
                          variant={isConfirmed ? "ghost" : "secondary"}
                          size="sm"
                          onClick={() => onToggleConfirmRow(idx)}
                        >
                          <Check className="size-3.5" aria-hidden />
                          {isConfirmed ? "Unconfirm" : "Confirm"}
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Specific Verification Reasons */}
                  {verification && (
                    <ul className="space-y-1 text-xs leading-relaxed text-ink/85">
                      {verification.reasons.map((reason, rIdx) => (
                        <li key={rIdx}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions: Add Medicine + Save & Re-Analyze */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2/50 px-5 py-4 print:hidden">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setRows((rs) => [
                ...rs,
                {
                  key: nextKey++,
                  name: "",
                  dose: "",
                  freq: "",
                  instructions: "",
                  originalLine: "",
                },
              ]);
              setEditingRow(rows.length);
            }}
          >
            <Plus className="size-4" aria-hidden /> Add another medicine
          </Button>

          <div className="flex flex-wrap items-center gap-3">
            {hasEdits && (
              <span className="text-xs font-semibold text-moderate">
                You have unsaved corrections — click Save to update all screens
              </span>
            )}
            <Button
              onClick={handleSaveCorrections}
              disabled={!hasEdits || !rebuiltText || refreshing}
            >
              {refreshing ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
              ) : (
                <RefreshCw className="size-4" aria-hidden />
              )}
              {refreshing ? "Updating all screens…" : "Save & Update All Screens"}
            </Button>
          </div>
        </div>

        {(reviewError || dropped.length > 0) && (
          <div className="border-t border-line bg-major-soft/40 px-5 py-3 text-sm">
            {reviewError && <p role="alert" className="font-semibold text-major">{reviewError}</p>}
            {dropped.length > 0 && (
              <p role="status" className="text-moderate">
                Not recognised in our drug dictionary: <strong>{dropped.join(", ")}</strong>. Check the spelling (e.g. "Dolo", "Azithral", "Paracetamol").
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Expandable Section: Complete Original OCR Text */}
      <Card className="overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRawOcr((v) => !v)}
          aria-expanded={showRawOcr}
          className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-left transition hover:bg-surface-2/60"
        >
          <div>
            <h3 className="text-base font-bold text-ink">
              Complete Original OCR Text ({rawLines.length} {rawLines.length === 1 ? "line" : "lines"})
            </h3>
            <p className="text-xs text-muted">
              Expand to inspect the exact raw text output produced by the OCR scanner
            </p>
          </div>
          <ChevronDown
            className={cx("size-5 text-muted transition-transform", showRawOcr && "rotate-180")}
            aria-hidden
          />
        </button>

        {showRawOcr && (
          <div className="border-t border-line bg-surface-2/60 p-5">
            <ol className="space-y-1 rounded-xl border border-line bg-surface p-4 font-mono text-xs leading-6">
              {rawLines.map((line, i) => {
                const matched = usedLines.has(normaliseLine(line));
                return (
                  <li
                    key={i}
                    className={cx(
                      "flex items-center gap-3 rounded px-2.5 py-0.5",
                      matched
                        ? "border-l-3 border-accent bg-accent-soft/60 font-semibold text-ink"
                        : "text-muted",
                    )}
                  >
                    <span className="select-none text-[11px] text-muted/70">{i + 1}.</span>
                    <span>{line || " "}</span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-2.5 flex items-center gap-2 text-xs text-muted">
              <span className="inline-block size-2.5 rounded-xs bg-accent" aria-hidden />
              Highlighted lines matched a medicine in our dictionary.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
