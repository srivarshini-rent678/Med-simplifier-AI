import { useState } from "react";
import { CircleAlert, Database, Landmark, Pill } from "lucide-react";
import type { DrugInfo, Entity } from "../../types";
import { Badge, Card } from "../ui";
import { decodeFrequency } from "../../lib/frequency";
import { genericLabel } from "../../lib/format";

export function SourceBadge({ info }: { info: DrugInfo }) {
  if (info.source === "openFDA")
    return <Badge tone="accent" icon={<Landmark className="size-3.5" />} title={info.fda_label ? `US FDA label: ${info.fda_label}` : undefined}>Source: openFDA</Badge>;
  if (info.source === "local") return <Badge icon={<Database className="size-3.5" />}>Source: local</Badge>;
  return <Badge>No description</Badge>;
}

export function MedicineCard({ entity, interactionCount }: { entity: Entity; interactionCount: number }) {
  const { info } = entity;
  const freq = decodeFrequency(entity.frequency);
  const [expanded, setExpanded] = useState(false);
  const long = (info.plain?.length ?? 0) > 180;
  const sameName = entity.drug_mention.toLowerCase() === entity.generic.toLowerCase();

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Pill className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold tracking-tight">{entity.drug_mention}</h3>
            <p className="truncate text-sm text-muted">{sameName ? "Generic medicine" : <>→ {genericLabel(entity.generic)}</>}</p>
          </div>
        </div>
        <SourceBadge info={info} />
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-surface-2 px-3 py-2.5">
          <dt className="text-xs text-muted">Dose</dt>
          <dd className="tabular mt-0.5 font-semibold">{entity.dosage ?? <span className="font-normal text-muted">Not found</span>}</dd>
        </div>
        <div className="rounded-xl bg-surface-2 px-3 py-2.5" title={freq.detail}>
          <dt className="text-xs text-muted">How often</dt>
          <dd className="mt-0.5 font-semibold">{freq.label}</dd>
          {entity.frequency && <dd className="text-xs text-muted">{entity.frequency}</dd>}
        </div>
      </dl>

      {freq.note && (
        <p className="flex gap-2 text-xs text-muted">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden /> {freq.note}
        </p>
      )}

      {(info.class || info.plain) && (
        <div className="space-y-1.5">
          {info.class && <p className="text-xs font-medium tracking-wide text-accent uppercase">{info.class}</p>}
          {info.plain && (
            <p className={`text-sm leading-relaxed text-ink/80 print:line-clamp-none ${long && !expanded ? "line-clamp-3" : ""}`}>{info.plain}</p>
          )}
          {long && (
            <button onClick={() => setExpanded((v) => !v)} className="text-sm font-medium text-accent hover:underline underline-offset-2 print:hidden">
              {expanded ? "Show less" : "Read more"}
            </button>
          )}
        </div>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {info.typical_use && <Badge>Used for: {info.typical_use}</Badge>}
        {interactionCount > 0 && (
          <Badge tone="major" icon={<CircleAlert className="size-3.5" />}>
            {interactionCount} interaction{interactionCount > 1 ? "s" : ""}
          </Badge>
        )}
      </div>
    </Card>
  );
}
