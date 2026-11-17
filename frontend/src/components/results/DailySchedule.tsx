import type { ReactNode } from "react";
import {
  CalendarClock,
  Clock3,
  Moon,
  Pill,
  Sun,
  Sunrise,
  TriangleAlert,
} from "lucide-react";
import type { Entity } from "../../types";
import { Badge, Button, Card } from "../ui";
import { decodeFrequency, type Slot } from "../../lib/frequency";
import { cx, genericLabel } from "../../lib/format";
import type { LineVerification } from "../../lib/verification";

interface SlotTheme {
  slot: Slot;
  label: string;
  subtitle: string;
  icon: ReactNode;
  headerBg: string;
  iconBox: string;
  border: string;
  cardBorder: string;
  badgeClass: string;
}

const SLOT_THEMES: SlotTheme[] = [
  {
    slot: "morning",
    label: "Morning",
    subtitle: "Morning & breakfast doses",
    icon: <Sunrise className="size-5" aria-hidden />,
    headerBg: "bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-800/40",
    iconBox: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
    border: "border-amber-200/80 dark:border-amber-800/40",
    cardBorder: "border-amber-200/60 dark:border-amber-800/35",
    badgeClass: "bg-amber-100/90 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200",
  },
  {
    slot: "afternoon",
    label: "Afternoon",
    subtitle: "Midday & lunch doses",
    icon: <Sun className="size-5" aria-hidden />,
    headerBg: "bg-sky-50/90 dark:bg-sky-950/30 border-b border-sky-200/70 dark:border-sky-800/40",
    iconBox: "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300",
    border: "border-sky-200/80 dark:border-sky-800/40",
    cardBorder: "border-sky-200/60 dark:border-sky-800/35",
    badgeClass: "bg-sky-100/90 text-sky-900 dark:bg-sky-900/50 dark:text-sky-200",
  },
  {
    slot: "night",
    label: "Night",
    subtitle: "Evening & bedtime doses",
    icon: <Moon className="size-5" aria-hidden />,
    headerBg: "bg-indigo-50/90 dark:bg-indigo-950/30 border-b border-indigo-200/70 dark:border-indigo-800/40",
    iconBox: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300",
    border: "border-indigo-200/80 dark:border-indigo-800/40",
    cardBorder: "border-indigo-200/60 dark:border-indigo-800/35",
    badgeClass: "bg-indigo-100/90 text-indigo-900 dark:bg-indigo-900/50 dark:text-indigo-200",
  },
];

export interface DailyScheduleProps {
  entities: Entity[];
  verifications: LineVerification[];
  confirmedRows?: Record<number, boolean>;
  onNavigateVerify?: () => void;
}

export function DailySchedule({
  entities,
  verifications,
  confirmedRows = {},
  onNavigateVerify,
}: DailyScheduleProps) {
  const items = entities.map((entity, index) => ({
    entity,
    index,
    freq: decodeFrequency(entity.frequency),
    verification: verifications[index],
    confirmed: Boolean(confirmedRows[index]),
  }));

  const missingTimingItems = items.filter((d) => !d.freq.slots.length && !d.freq.group);
  const asNeededItems = items.filter((d) => d.freq.group === "as-needed");
  const oneTimeItems = items.filter((d) => d.freq.group === "one-time");

  return (
    <div className="space-y-6">
      {/* Screen Header Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <CalendarClock className="size-6" aria-hidden />
            </span>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-ink">My Daily Medication Schedule</h2>
              <p className="text-sm text-muted">
                Built strictly from the timing codes written on your prescription — no timings are guessed or invented.
              </p>
            </div>
          </div>
          {missingTimingItems.length > 0 && (
            <Badge tone="moderate" icon={<TriangleAlert className="size-3.5" />}>
              {missingTimingItems.length} medicine{missingTimingItems.length > 1 ? "s" : ""} missing timing
            </Badge>
          )}
        </div>
      </Card>

      {/* Prominent Alert for Medicines with Missing / Uncertain Timing */}
      {missingTimingItems.length > 0 && (
        <Card className="border-moderate/50 bg-moderate-soft/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-moderate-soft text-moderate">
                <TriangleAlert className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-base font-bold text-ink">
                  Timing not found — check your prescription
                </h3>
                <p className="mt-0.5 text-sm text-ink/80">
                  We could not find a clear timing code for the medicine(s) below. Never guess when to take a medicine — check your paper prescription or ask your pharmacist.
                </p>
              </div>
            </div>
            {onNavigateVerify && (
              <Button variant="secondary" size="sm" onClick={onNavigateVerify} className="print:hidden">
                Fix timing in What We Read
              </Button>
            )}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {missingTimingItems.map(({ entity, index, verification, confirmed }) => {
              const doseUncertain = verification.dosageUncertain && !confirmed;
              return (
                <div
                  key={index}
                  className="flex items-start justify-between gap-3 rounded-xl border border-moderate/35 bg-surface p-4"
                >
                  <div className="space-y-1">
                    <p className="text-base font-bold text-ink">{entity.drug_mention}</p>
                    <p className="text-xs font-medium text-muted">
                      Generic: {genericLabel(entity.generic)}
                    </p>
                    {verification.explicitInstructions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {verification.explicitInstructions.map((inst) => (
                          <Badge key={inst} tone="neutral">
                            {inst}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <p className="pt-1 font-mono text-xs text-muted">
                      Line read: "{verification.rawLine}"
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={cx(
                        "tabular inline-block rounded-lg px-2.5 py-1 text-sm font-bold",
                        doseUncertain
                          ? "bg-moderate-soft text-moderate"
                          : "bg-surface-2 text-ink",
                      )}
                    >
                      {entity.dosage ?? "Dose not found"}
                    </span>
                    {doseUncertain && (
                      <span className="mt-1 block text-[11px] font-semibold text-moderate">
                        Verify dose on Rx
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Three Visually Distinct Time-of-Day Sections */}
      <div className="grid gap-5 lg:grid-cols-3">
        {SLOT_THEMES.map((theme) => {
          const slotItems = items.filter((d) => d.freq.slots.includes(theme.slot));
          return (
            <section
              key={theme.slot}
              aria-label={theme.label}
              className={cx(
                "flex flex-col overflow-hidden rounded-2xl border bg-surface shadow-card",
                theme.border,
              )}
            >
              {/* Distinct Palette Header */}
              <div className={cx("flex items-center justify-between px-5 py-4", theme.headerBg)}>
                <div className="flex items-center gap-3">
                  <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", theme.iconBox)}>
                    {theme.icon}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-ink">{theme.label}</h3>
                    <p className="text-xs text-muted">{theme.subtitle}</p>
                  </div>
                </div>
                <span className={cx("tabular rounded-full px-3 py-1 text-xs font-bold", theme.badgeClass)}>
                  {slotItems.length} {slotItems.length === 1 ? "medicine" : "medicines"}
                </span>
              </div>

              {/* Medicine Cards Inside Time Slot */}
              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                {slotItems.length > 0 ? (
                  <ul className="space-y-3">
                    {slotItems.map(({ entity, index, freq, verification, confirmed }) => {
                      const doseUncertain = verification.dosageUncertain && !confirmed;
                      const sameName = entity.drug_mention.toLowerCase() === entity.generic.toLowerCase();
                      return (
                        <li
                          key={index}
                          className={cx(
                            "rounded-xl border bg-surface p-4 transition-shadow hover:shadow-sm",
                            doseUncertain ? "border-moderate/50" : theme.cardBorder,
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-base font-bold text-ink">{entity.drug_mention}</p>
                              {!sameName && (
                                <p className="truncate text-xs text-muted">
                                  {genericLabel(entity.generic)}
                                </p>
                              )}
                            </div>
                            <span
                              className={cx(
                                "tabular shrink-0 rounded-lg px-2.5 py-1 text-sm font-bold",
                                doseUncertain
                                  ? "bg-moderate-soft text-moderate"
                                  : theme.badgeClass,
                              )}
                            >
                              {entity.dosage ?? "Dose not listed"}
                              {doseUncertain ? " · Check" : ""}
                            </span>
                          </div>

                          <div className="mt-3 space-y-1.5 border-t border-line/60 pt-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-ink/85">
                              <span className="font-semibold">{freq.label}</span>
                              {entity.frequency && (
                                <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">
                                  {entity.frequency}
                                </span>
                              )}
                            </div>

                            {/* Explicit prescription instructions (e.g., After food, Before food) */}
                            {verification.explicitInstructions.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {verification.explicitInstructions.map((inst) => (
                                  <span
                                    key={inst}
                                    className="inline-flex items-center rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent"
                                  >
                                    {inst}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Cautionary note when OD doesn't specify morning vs evening */}
                            {freq.note && (
                              <p className="text-muted">{freq.note}</p>
                            )}

                            {doseUncertain && (
                              <p className="flex items-center gap-1 font-medium text-moderate">
                                <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                                Please verify this dose on your prescription.
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line/80 bg-surface-2/50 px-4 py-10 text-center">
                    <Pill className="size-6 text-muted/60" aria-hidden />
                    <p className="mt-2 text-sm font-semibold text-muted">No medicines scheduled</p>
                    <p className="mt-0.5 text-xs text-muted/80">
                      Nothing prescribed for the {theme.label.toLowerCase()} slot.
                    </p>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* As-needed (SOS) or One-time (STAT) medicines, if present */}
      {(asNeededItems.length > 0 || oneTimeItems.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {asNeededItems.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 text-base font-bold text-ink">
                <Clock3 className="size-5 text-accent" aria-hidden />
                <h3>Take only when needed (SOS)</h3>
              </div>
              <ul className="mt-3 space-y-2">
                {asNeededItems.map(({ entity, index }) => (
                  <li key={index} className="flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm">
                    <span className="font-semibold text-ink">{entity.drug_mention}</span>
                    <span className="tabular font-medium text-muted">{entity.dosage ?? "As directed"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {oneTimeItems.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center gap-2.5 text-base font-bold text-ink">
                <Clock3 className="size-5 text-accent" aria-hidden />
                <h3>Immediate / One-time dose (STAT)</h3>
              </div>
              <ul className="mt-3 space-y-2">
                {oneTimeItems.map(({ entity, index }) => (
                  <li key={index} className="flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm">
                    <span className="font-semibold text-ink">{entity.drug_mention}</span>
                    <span className="tabular font-medium text-muted">{entity.dosage ?? "As directed"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
