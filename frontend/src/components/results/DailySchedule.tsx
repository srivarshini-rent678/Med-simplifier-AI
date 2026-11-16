import type { ReactNode } from "react";
import { CalendarClock, Clock3, Moon, Sun, Sunrise } from "lucide-react";
import type { Entity } from "../../types";
import { Card, CardHeader } from "../ui";
import { decodeFrequency, type Slot } from "../../lib/frequency";

const COLUMNS: { slot: Slot; label: string; icon: ReactNode }[] = [
  { slot: "morning", label: "Morning", icon: <Sunrise className="size-4" /> },
  { slot: "afternoon", label: "Afternoon", icon: <Sun className="size-4" /> },
  { slot: "night", label: "Night", icon: <Moon className="size-4" /> },
];

function Chip({ e }: { e: Entity }) {
  return (
    <li className="rounded-lg border border-line bg-surface px-3 py-2">
      <span className="block text-sm font-semibold">{e.drug_mention}</span>
      {e.dosage && <span className="tabular block text-xs text-muted">{e.dosage}</span>}
    </li>
  );
}

/** Morning / Afternoon / Night columns built from each medicine's frequency code. */
export function DailySchedule({ entities }: { entities: Entity[] }) {
  const decoded = entities.map((e) => ({ e, f: decodeFrequency(e.frequency) }));
  const extras = [
    { label: "Only when needed", items: decoded.filter((d) => d.f.group === "as-needed") },
    { label: "One-time dose", items: decoded.filter((d) => d.f.group === "one-time") },
    { label: "Timing not found — check your prescription", items: decoded.filter((d) => !d.f.slots.length && !d.f.group) },
  ].filter((x) => x.items.length);

  return (
    <Card className="p-5">
      <CardHeader icon={<CalendarClock className="size-5" />} title="Your day" subtitle="When to take each medicine, based on the prescription's timing codes" />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {COLUMNS.map((c) => {
          const items = decoded.filter((d) => d.f.slots.includes(c.slot));
          return (
            <section key={c.slot} aria-label={c.label} className="rounded-xl bg-surface-2 p-3">
              <h3 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-accent">
                {c.icon} {c.label}
                <span className="ml-auto text-xs font-medium text-muted">{items.length || ""}</span>
              </h3>
              {items.length ? (
                <ul className="space-y-2">{items.map((d, i) => <Chip key={i} e={d.e} />)}</ul>
              ) : (
                <p className="py-3 text-center text-sm text-muted">Nothing</p>
              )}
            </section>
          );
        })}
      </div>
      {extras.map((x) => (
        <div key={x.label} className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-sm font-medium text-muted"><Clock3 className="size-4" /> {x.label}:</span>
          {x.items.map((d, i) => (
            <span key={i} className="rounded-md bg-surface-2 px-2 py-0.5 text-sm font-medium">
              {d.e.drug_mention}{d.e.dosage ? ` · ${d.e.dosage}` : ""}
            </span>
          ))}
        </div>
      ))}
    </Card>
  );
}
