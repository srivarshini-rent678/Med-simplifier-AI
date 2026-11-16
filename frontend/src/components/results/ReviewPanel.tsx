import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, Plus, RefreshCw, TriangleAlert, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Entity, FrequencyCode } from "../../types";
import { Button, Card } from "../ui";
import { FREQUENCIES } from "../../lib/frequency";
import { cx } from "../../lib/format";

interface Row {
  key: number;
  name: string;
  dose: string;
  freq: FrequencyCode | "";
}

const DOSE_WITH_UNIT = /^\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|units?)$/i;   // same units the backend understands
let nextKey = 1;

function rowsFrom(entities: Entity[]): Row[] {
  return entities.map((e) => ({ key: nextKey++, name: e.drug_mention, dose: e.dosage ?? "", freq: e.frequency ?? "" }));
}

/** Rebuild prescription text from the table: one medicine per line, e.g. "1. Dolo 650 mg 1-0-1". */
function buildText(rows: Row[]): string {
  return rows
    .filter((r) => r.name.trim())
    .map((r, i) => `${i + 1}. ${r.name.trim()} ${r.dose.trim()} ${r.freq}`.replace(/\s+/g, " ").trim())
    .join("\n");
}

const field = "w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm focus:border-accent focus:outline-none";

export function ReviewPanel({ entities, onSubmit, busy, error, fromImage }: {
  entities: Entity[];
  onSubmit: (text: string) => void;
  busy: boolean;
  error?: string;
  fromImage: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>(() => rowsFrom(entities));
  const [dropped, setDropped] = useState<string[]>([]);
  const submitted = useRef<string[] | null>(null);
  const id = useId();

  // New results arrived: refresh the table and report names the backend didn't recognise.
  useEffect(() => {
    setRows(rowsFrom(entities));
    if (submitted.current) {
      const found = new Set(entities.map((e) => e.drug_mention.toLowerCase()));
      setDropped(submitted.current.filter((n) => !found.has(n.toLowerCase())));
      submitted.current = null;
    }
  }, [entities]);

  const text = buildText(rows);
  const changed = text !== buildText(rowsFrom(entities));
  const badDose = (r: Row) => r.dose.trim() !== "" && !DOSE_WITH_UNIT.test(r.dose.trim());
  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function submit() {
    submitted.current = rows.filter((r) => r.name.trim()).map((r) => r.name.trim());
    onSubmit(text);
  }

  return (
    <Card className="overflow-hidden print:hidden">
      <div className="flex flex-wrap items-center gap-3 border-l-4 border-moderate bg-moderate-soft/70 px-4 py-3.5 sm:px-5">
        <TriangleAlert className="size-5 shrink-0 text-moderate" aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">Please check doses against your prescription</p>
          <p className="text-ink/75">
            {fromImage
              ? "Text recognition can misread numbers — for example, Dolo 650 mg was once read as 860 mg."
              : "Make sure every medicine, dose and timing matches what your doctor wrote."}
          </p>
        </div>
        <Button variant="secondary" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id} className="shrink-0">
          Review & correct
          <ChevronDown className={cx("size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
            <div className="space-y-3 p-4 sm:p-5">
              {/* Column headings (hidden on phones, where each row stacks) */}
              <div className="hidden grid-cols-[1.4fr_1fr_1.3fr_auto] gap-2 px-1 text-xs font-medium text-muted sm:grid">
                <span>Medicine (as written)</span><span>Dose</span><span>How often</span><span className="w-9" />
              </div>
              <ul className="space-y-2">
                {rows.map((r, i) => (
                  <li key={r.key} className="grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-2 sm:grid-cols-[1.4fr_1fr_1.3fr_auto] sm:bg-transparent sm:p-0">
                    <input aria-label={`Medicine ${i + 1} name`} value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} placeholder="e.g. Dolo" className={cx(field, "col-span-2 sm:col-span-1")} />
                    <input
                      aria-label={`Medicine ${i + 1} dose`}
                      aria-invalid={badDose(r)}
                      value={r.dose}
                      onChange={(e) => set(r.key, { dose: e.target.value })}
                      placeholder="650 mg"
                      className={cx(field, "tabular", badDose(r) && "border-moderate")}
                    />
                    <select aria-label={`Medicine ${i + 1} frequency`} value={r.freq} onChange={(e) => set(r.key, { freq: e.target.value as Row["freq"] })} className={field}>
                      <option value="">Not specified</option>
                      {Object.entries(FREQUENCIES).map(([code, f]) => (
                        <option key={code} value={code}>{code} — {f.label}</option>
                      ))}
                    </select>
                    <button onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={`Remove medicine ${i + 1}`} className="col-span-2 grid h-9 place-items-center rounded-lg text-muted transition hover:bg-major-soft hover:text-major sm:col-span-1 sm:w-9">
                      <Trash2 className="size-4" />
                    </button>
                    {badDose(r) && <p className="col-span-full px-1 text-xs text-moderate">Add the unit, e.g. “650 mg”, so the dose is recognised.</p>}
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button variant="ghost" onClick={() => setRows((rs) => [...rs, { key: nextKey++, name: "", dose: "", freq: "" }])}>
                  <Plus className="size-4" aria-hidden /> Add medicine
                </Button>
                <Button onClick={submit} disabled={!changed || !text || busy}>
                  {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
                  {busy ? "Updating…" : "Update results"}
                </Button>
              </div>

              {error && <p role="alert" className="text-sm text-major">{error}</p>}
              {dropped.length > 0 && (
                <p role="status" className="text-sm text-moderate">
                  Not recognised as a medicine: {dropped.join(", ")}. Check the spelling (use the name as printed, e.g. “Dolo” or “Paracetamol”).
                </p>
              )}
              <p className="text-xs text-muted">Your changes are re-checked from scratch: interactions, descriptions and the explanation all update.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
