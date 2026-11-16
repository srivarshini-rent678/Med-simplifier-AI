import type { ReactNode } from "react";
import { Landmark, Pill, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import type { AnalysisResult } from "../../types";
import { MedicineCard } from "./MedicineCard";
import { SafetyPanel } from "./SafetyPanel";
import { DailySchedule } from "./DailySchedule";
import { ExplanationCard } from "./ExplanationCard";
import { SourceView } from "./SourceView";
import { ReviewPanel } from "./ReviewPanel";
import { Card } from "../ui";
import { cx, parseExplanation } from "../../lib/format";

function Stat({ icon, value, label, tone = "accent" }: { icon: ReactNode; value: ReactNode; label: string; tone?: "accent" | "major" }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", tone === "major" ? "bg-major-soft text-major" : "bg-accent-soft text-accent")}>{icon}</span>
      <span>
        <span className="tabular block text-xl leading-tight font-semibold">{value}</span>
        <span className="block text-xs text-muted">{label}</span>
      </span>
    </Card>
  );
}

// Gentle staggered entrance for each block.
const reveal = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, delay: i * 0.06, ease: "easeOut" as const },
});

export interface ResultsProps {
  result: AnalysisResult;
  imageUrl?: string;
  /** Re-run the analysis on corrected text */
  onCorrect: (text: string) => void;
  refreshing: boolean;
  reviewError?: string;
  /** The user edited the medicines, so raw_text is the rebuilt text, not the OCR output */
  corrected: boolean;
}

const printDate = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" });

export function Results({ result, imageUrl, onCorrect, refreshing, reviewError, corrected }: ResultsProps) {
  const { entities, interactions } = result;
  const majors = interactions.filter((i) => i.severity === "major").length;
  const fromFda = entities.filter((e) => e.info.source === "openFDA").length;
  const explanationKind = parseExplanation(result.explanation).kind;
  const countFor = (generic: string) => {
    const parts = generic.split("+").map((p) => p.trim().toLowerCase());
    return interactions.filter((i) => parts.includes(i.drug_a) || parts.includes(i.drug_b)).length;
  };

  if (!entities.length) {
    return (
      <motion.div {...reveal(0)} className="space-y-6">
        <Card className="p-6 text-center">
          <Pill className="mx-auto size-8 text-muted" aria-hidden />
          <h2 className="mt-3 font-semibold">No medicines recognised</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            We read the text below but didn't find any medicine names we know. Add them yourself with “Review & correct”, or start again and type the prescription.
          </p>
        </Card>
        <ReviewPanel entities={entities} onSubmit={onCorrect} busy={refreshing} error={reviewError} fromImage={!!imageUrl && !corrected} />
        <SourceView rawText={result.raw_text} imageUrl={imageUrl} entities={entities} />
      </motion.div>
    );
  }

  return (
    <div className={cx("space-y-6 transition-opacity", refreshing && "pointer-events-none opacity-60")} aria-busy={refreshing}>
      {/* Only on paper: a title for the printed report */}
      <div className="hidden print:block">
        <h1 className="text-xl font-semibold">MedSimplifier — prescription summary</h1>
        <p className="text-sm text-muted">{printDate.format(new Date())}{corrected ? " · medicines corrected by the patient" : ""}</p>
      </div>

      <motion.div {...reveal(0)} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<Pill className="size-5" />} value={entities.length} label={entities.length === 1 ? "medicine" : "medicines"} />
        <Stat
          icon={interactions.length ? <ShieldAlert className="size-5" /> : <ShieldCheck className="size-5" />}
          value={interactions.length}
          label={majors ? `interactions · ${majors} major` : "interactions"}
          tone={majors ? "major" : "accent"}
        />
        <Stat icon={<Landmark className="size-5" />} value={`${fromFda}/${entities.length}`} label="described by openFDA" />
        <Stat icon={<Sparkles className="size-5" />} value={explanationKind === "ai" ? "AI" : "Standard"} label="explanation" />
      </motion.div>

      <motion.div {...reveal(1)} className={cx(refreshing && "pointer-events-auto")}>
        <ReviewPanel entities={entities} onSubmit={onCorrect} busy={refreshing} error={reviewError} fromImage={!!imageUrl && !corrected} />
      </motion.div>

      {/* Safety first on small screens; beside the medicines on wide ones. */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <motion.div {...reveal(2)} className="order-2 grid gap-4 sm:grid-cols-2 xl:order-1">
          {entities.map((e, i) => (
            <MedicineCard key={`${e.generic}-${i}`} entity={e} interactionCount={countFor(e.generic)} />
          ))}
        </motion.div>
        <motion.div {...reveal(1)} className="order-1 xl:sticky xl:top-24 xl:order-2">
          <SafetyPanel interactions={interactions} />
        </motion.div>
      </div>

      <motion.div {...reveal(3)}><DailySchedule entities={entities} /></motion.div>
      <motion.div {...reveal(4)}><ExplanationCard explanation={result.explanation} /></motion.div>
      <motion.div {...reveal(5)}><SourceView rawText={result.raw_text} imageUrl={imageUrl} entities={entities} corrected={corrected} /></motion.div>
    </div>
  );
}
