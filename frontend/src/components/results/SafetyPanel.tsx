import { useState } from "react";
import { ChevronDown, OctagonAlert, ShieldAlert, ShieldCheck, TriangleAlert, Info } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Interaction, Severity } from "../../types";
import { Badge, Card, CardHeader } from "../ui";
import { cx, titleCase } from "../../lib/format";

// Full class names written out so Tailwind can find them (no string building).
const SEVERITY: Record<Severity, { label: string; icon: typeof Info; tone: Severity; text: string; ring: string; help: string }> = {
  major: { label: "Major", icon: OctagonAlert, tone: "major", text: "text-major", ring: "border-major/40 bg-major-soft/60", help: "Avoid combining unless your doctor says so." },
  moderate: { label: "Moderate", icon: TriangleAlert, tone: "moderate", text: "text-moderate", ring: "border-moderate/40 bg-moderate-soft/60", help: "May need monitoring or a dose change." },
  minor: { label: "Minor", icon: Info, tone: "minor", text: "text-minor", ring: "border-minor/40 bg-minor-soft/60", help: "Usually fine, but worth knowing." },
};

function InteractionItem({ item, defaultOpen }: { item: Interaction; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = SEVERITY[item.severity];
  return (
    <li className={cx("rounded-xl border", s.ring)}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-3.5 py-3 text-left">
        <s.icon className={cx("size-5 shrink-0", s.text)} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{titleCase(item.drug_a)} + {titleCase(item.drug_b)}</span>
          <span className="block text-xs text-muted">{s.help}</span>
        </span>
        <Badge tone={s.tone}>{s.label}</Badge>
        <ChevronDown className={cx("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {/* On paper every reason is shown, even if collapsed on screen. */}
      {!open && <p className="hidden px-3.5 pb-3.5 pl-11 text-sm print:block">{item.reason}</p>}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
            <p className="px-3.5 pb-3.5 pl-11 text-sm leading-relaxed text-ink/85">{item.reason}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function SafetyPanel({ interactions }: { interactions: Interaction[] }) {
  const majors = interactions.filter((i) => i.severity === "major").length;
  return (
    <Card className="p-5">
      <CardHeader
        icon={interactions.length ? <ShieldAlert className="size-5" /> : <ShieldCheck className="size-5" />}
        title="Safety check"
        subtitle={interactions.length ? `${interactions.length} interaction${interactions.length > 1 ? "s" : ""} found${majors ? ` · ${majors} major` : ""}` : "Medicines checked against each other"}
      />
      {interactions.length ? (
        <ul className="mt-4 space-y-2.5">
          {interactions.map((it, i) => (
            <InteractionItem key={`${it.drug_a}-${it.drug_b}`} item={it} defaultOpen={i === 0 && it.severity === "major"} />
          ))}
        </ul>
      ) : (
        <div className="mt-4 flex items-start gap-3 rounded-xl bg-accent-soft p-4">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
          <div className="text-sm">
            <p className="font-semibold">No interactions found</p>
            <p className="text-muted">None of these medicines are known to interact in our reference list. The list covers common interactions only.</p>
          </div>
        </div>
      )}
    </Card>
  );
}
