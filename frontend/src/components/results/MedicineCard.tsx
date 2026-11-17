import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock,
  Database,
  Landmark,
  Pill,
  Scale,
  TriangleAlert,
} from "lucide-react";
import type { DrugInfo, Entity } from "../../types";
import { Badge, Card } from "../ui";
import { decodeFrequency } from "../../lib/frequency";
import { cx, genericLabel } from "../../lib/format";
import type { LineVerification } from "../../lib/verification";

export function SourceBadge({ info }: { info: DrugInfo }) {
  if (info.source === "openFDA") {
    return (
      <Badge
        tone="accent"
        icon={<Landmark className="size-3.5 shrink-0" />}
        title={info.fda_label ? `Official US FDA label: ${info.fda_label}` : "Official US FDA drug label"}
      >
        openFDA Verified
      </Badge>
    );
  }
  if (info.source === "local") {
    return (
      <Badge tone="neutral" icon={<Database className="size-3.5 shrink-0" />}>
        Reference DB
      </Badge>
    );
  }
  return <Badge tone="neutral">No US label</Badge>;
}

export interface MedicineCardProps {
  entity: Entity;
  interactionCount: number;
  verification: LineVerification;
  userConfirmed?: boolean;
  onVerifyClick?: () => void;
}

export function MedicineCard({
  entity,
  interactionCount,
  verification,
  userConfirmed = false,
  onVerifyClick,
}: MedicineCardProps) {
  const { info } = entity;
  const freq = decodeFrequency(entity.frequency);
  const [expanded, setExpanded] = useState(false);

  const sameName = entity.drug_mention.toLowerCase() === entity.generic.toLowerCase();
  const doseUncertain = verification.dosageUncertain && !userConfirmed;
  const freqMissing = verification.frequencyMissing && !userConfirmed;
  const hasUncertainData = doseUncertain || freqMissing;

  const plainText =
    info.plain ||
    (entity.generic.includes("+")
      ? `Combination medicine containing ${genericLabel(entity.generic)}. Check your prescription or ask your pharmacist for specific guidance.`
      : "Detailed label description is not available in the US FDA database for this medicine.");

  const hasMoreDetails =
    (info.plain?.length ?? 0) > 150 ||
    Boolean(info.fda_label) ||
    Boolean(freq.note) ||
    verification.explicitInstructions.length > 0 ||
    verification.reasons.length > 0;

  return (
    <Card
      className={cx(
        "flex h-full flex-col justify-between p-5 sm:p-6 transition-shadow hover:shadow-md",
        hasUncertainData && "border-moderate/50",
      )}
    >
      {/* Top section: Header + Dose/Frequency blocks + Short Description */}
      <div className="space-y-4">
        {/* Card Header: Prominent Medicine Name + Generic Name + Source Attribution */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <span
              className={cx(
                "mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl",
                hasUncertainData ? "bg-moderate-soft text-moderate" : "bg-accent-soft text-accent",
              )}
            >
              <Pill className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h3 className="text-xl leading-snug font-bold tracking-tight text-ink">
                {entity.drug_mention}
              </h3>
              <p className="mt-0.5 text-sm font-medium text-muted">
                {sameName ? "Generic active ingredient" : `Generic: ${genericLabel(entity.generic)}`}
              </p>
              {info.class && (
                <p className="mt-1 text-xs font-semibold tracking-wide text-accent uppercase">
                  {info.class}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <SourceBadge info={info} />
            {userConfirmed ? (
              <Badge tone="verified" icon={<CheckCircle2 className="size-3.5" />}>
                Confirmed
              </Badge>
            ) : hasUncertainData ? (
              <Badge tone="moderate" icon={<TriangleAlert className="size-3.5" />}>
                Verify Rx
              </Badge>
            ) : null}
          </div>
        </div>

        {/* Clearly Distinguishable Dosage & Frequency Blocks */}
        <dl className="grid grid-cols-2 gap-3">
          <div
            className={cx(
              "rounded-xl border px-3.5 py-3",
              doseUncertain
                ? "border-moderate/40 bg-moderate-soft/50"
                : "border-line/70 bg-surface-2",
            )}
          >
            <dt className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
              <Scale className="size-3.5 shrink-0" aria-hidden />
              Prescribed Dose
            </dt>
            <dd className="tabular mt-1 flex items-center gap-1.5 text-lg font-bold text-ink">
              {entity.dosage && !verification.dosageUncertain ? (
                entity.dosage
              ) : entity.dosage && userConfirmed ? (
                entity.dosage
              ) : entity.dosage ? (
                <span className="flex items-center gap-1.5 text-moderate">
                  <TriangleAlert className="size-4 shrink-0" aria-hidden />
                  <span>{entity.dosage} (Check)</span>
                </span>
              ) : (
                <span className="text-base font-semibold text-moderate">Not found</span>
              )}
            </dd>
            <dd className="mt-0.5 text-xs text-muted">
              {doseUncertain ? "Check strength on prescription" : "Per dose strength"}
            </dd>
          </div>

          <div
            className={cx(
              "rounded-xl border px-3.5 py-3",
              freqMissing
                ? "border-moderate/40 bg-moderate-soft/50"
                : "border-line/70 bg-surface-2",
            )}
            title={freq.detail}
          >
            <dt className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
              <Clock className="size-3.5 shrink-0" aria-hidden />
              How Often
            </dt>
            <dd
              className={cx(
                "mt-1 text-base font-bold",
                freqMissing ? "text-moderate" : "text-ink",
              )}
            >
              {freq.label}
            </dd>
            <dd className="mt-0.5 text-xs text-muted">
              {entity.frequency ? `Code: ${entity.frequency}` : "Check timing on Rx"}
            </dd>
          </div>
        </dl>

        {/* Explicit instructions if written on prescription line */}
        {verification.explicitInstructions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {verification.explicitInstructions.map((inst) => (
              <Badge key={inst} tone="accent">
                Rx instruction: {inst}
              </Badge>
            ))}
          </div>
        )}

        {/* Uncertain data banner inside card */}
        {hasUncertainData && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-moderate/35 bg-moderate-soft/60 px-3.5 py-2.5 text-xs text-ink">
            <div className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-moderate" aria-hidden />
              <span>
                {verification.reasons[0] || "Please verify dose and timing against your original prescription."}
              </span>
            </div>
            {onVerifyClick && (
              <button
                type="button"
                onClick={onVerifyClick}
                className="shrink-0 font-semibold text-moderate underline underline-offset-2 hover:text-ink print:hidden"
              >
                Verify & edit
              </button>
            )}
          </div>
        )}

        {/* Short, understandable description */}
        <div className="space-y-1.5">
          {info.typical_use && (
            <p className="text-sm font-semibold text-ink">
              Commonly used for:{" "}
              <span className="font-normal text-ink/85">{info.typical_use}</span>
            </p>
          )}
          <p
            className={cx(
              "text-sm leading-relaxed text-ink/80 print:line-clamp-none",
              !expanded && "line-clamp-2",
            )}
          >
            {plainText}
          </p>
        </div>
      </div>

      {/* Bottom section: Expandable More Details + Footer Badges */}
      <div className="mt-4 border-t border-line/70 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {interactionCount > 0 ? (
              <Badge tone="major" icon={<CircleAlert className="size-3.5" />}>
                {interactionCount} interaction warning{interactionCount > 1 ? "s" : ""}
              </Badge>
            ) : (
              <span className="text-xs text-muted">
                {info.fda_label ? `FDA Label: ${info.fda_label}` : `Source: ${info.source}`}
              </span>
            )}
          </div>

          {hasMoreDetails && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-accent hover:underline underline-offset-2 print:hidden"
            >
              <span>{expanded ? "Hide details" : "More details"}</span>
              <ChevronDown
                className={cx("size-3.5 transition-transform", expanded && "rotate-180")}
                aria-hidden
              />
            </button>
          )}
        </div>

        {expanded && (
          <div className="mt-3 space-y-2 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-ink/85 print:block">
            <p>
              <strong className="font-semibold text-ink">Full description: </strong>
              {plainText}
            </p>
            {freq.note && (
              <p>
                <strong className="font-semibold text-ink">Timing note: </strong>
                {freq.note}
              </p>
            )}
            <p className="font-mono text-[11px] text-muted">
              Prescription line read: "{verification.rawLine}"
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
