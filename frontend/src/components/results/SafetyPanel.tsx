import { useState } from "react";
import { ChevronDown, Info, OctagonAlert, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Interaction, Severity } from "../../types";
import { Badge, Card, CardHeader } from "../ui";
import { cx, titleCase } from "../../lib/format";

const SEVERITY: Record<Severity, { label: string; icon: typeof Info; tone: Severity; text: string; ring: string; help: string }> = {
  major: {
    label: "Major Warning",
    icon: OctagonAlert,
    tone: "major",
    text: "text-major",
    ring: "border-major/40 bg-major-soft/50",
    help: "Avoid combining unless your doctor explicitly instructed you to take both.",
  },
  moderate: {
    label: "Moderate Caution",
    icon: TriangleAlert,
    tone: "moderate",
    text: "text-moderate",
    ring: "border-moderate/40 bg-moderate-soft/50",
    help: "May require monitoring or a dose adjustment — ask your doctor or pharmacist.",
  },
  minor: {
    label: "Minor Note",
    icon: Info,
    tone: "minor",
    text: "text-minor",
    ring: "border-minor/40 bg-minor-soft/50",
    help: "Usually safe together, but helpful to keep in mind.",
  },
};

function InteractionItem({ item, defaultOpen }: { item: Interaction; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = SEVERITY[item.severity];
  return (
    <li className={cx("rounded-xl border", s.ring)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left"
      >
        <s.icon className={cx("size-5 shrink-0", s.text)} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-ink">
            {titleCase(item.drug_a)} + {titleCase(item.drug_b)}
          </span>
          <span className="block text-xs text-muted">{s.help}</span>
        </span>
        <Badge tone={s.tone}>{s.label}</Badge>
        <ChevronDown className={cx("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {!open && <p className="hidden px-4 pb-3.5 pl-12 text-sm print:block">{item.reason}</p>}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden"
          >
            <p className="px-4 pb-4 pl-12 text-sm leading-relaxed text-ink/90">{item.reason}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function SafetyPanel({ interactions }: { interactions: Interaction[] }) {
  const majors = interactions.filter((i) => i.severity === "major").length;
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={interactions.length ? <ShieldAlert className="size-5" /> : <ShieldCheck className="size-5" />}
        title="Drug Interaction & Safety Check"
        subtitle={
          interactions.length
            ? `${interactions.length} potential interaction${interactions.length > 1 ? "s" : ""} flagged${majors ? ` (${majors} major)` : ""}`
            : "All identified medicines checked pairwise against our interaction database"
        }
        right={
          interactions.length ? (
            <Badge tone={majors ? "major" : "moderate"}>
              {interactions.length} Interaction{interactions.length > 1 ? "s" : ""}
            </Badge>
          ) : (
            <Badge tone="verified">No Conflicts Found</Badge>
          )
        }
      />
      {interactions.length ? (
        <ul className="mt-4 space-y-3">
          {interactions.map((it, i) => (
            <InteractionItem key={`${it.drug_a}-${it.drug_b}`} item={it} defaultOpen={i === 0 || it.severity === "major"} />
          ))}
        </ul>
      ) : (
        <div className="mt-4 flex items-start gap-3.5 rounded-xl border border-verified/30 bg-verified-soft/40 p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-verified" aria-hidden />
          <div className="text-sm">
            <p className="font-bold text-ink">No known drug-drug interactions found</p>
            <p className="mt-0.5 text-ink/80">
              None of these medicines are flagged as conflicting in our reference dataset. Because reference lists cover common interactions only, always confirm with your doctor or pharmacist.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
