import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileSearch,
  Landmark,
  LayoutDashboard,
  Pill,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { AnalysisResult } from "../../types";
import { MedicineCard, SourceBadge } from "./MedicineCard";
import { SafetyPanel } from "./SafetyPanel";
import { DailySchedule } from "./DailySchedule";
import { ExplanationCard } from "./ExplanationCard";
import { SourceView } from "./SourceView";
import { Badge, Button, Card } from "../ui";
import { cx, genericLabel } from "../../lib/format";
import { decodeFrequency } from "../../lib/frequency";
import { verifyEntity } from "../../lib/verification";

export type ScreenId = "overview" | "medicines" | "schedule" | "understand" | "verify";

interface MetricCardProps {
  icon: ReactNode;
  value: ReactNode;
  label: string;
  sublabel: string;
  tone?: "accent" | "verified" | "moderate" | "major";
  onClick?: () => void;
}

function MetricCard({ icon, value, label, sublabel, tone = "accent", onClick }: MetricCardProps) {
  const toneClasses = {
    accent: "bg-accent-soft text-accent",
    verified: "bg-verified-soft text-verified",
    moderate: "bg-moderate-soft text-moderate",
    major: "bg-major-soft text-major",
  }[tone];

  return (
    <Card
      className={cx(
        "flex items-start gap-3.5 p-4 sm:p-5 transition",
        onClick && "cursor-pointer hover:border-accent/50 hover:shadow-md",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className="flex w-full items-start gap-3.5 text-left disabled:cursor-default"
      >
        <span className={cx("grid size-11 shrink-0 place-items-center rounded-xl", toneClasses)}>
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="tabular block text-2xl leading-tight font-bold text-ink">{value}</span>
          <span className="mt-0.5 block text-sm font-semibold text-ink/90">{label}</span>
          <span className="mt-0.5 block truncate text-xs text-muted">{sublabel}</span>
        </span>
      </button>
    </Card>
  );
}

export interface ResultsProps {
  result: AnalysisResult;
  imageUrl?: string;
  /** Re-run the analysis on corrected text */
  onCorrect: (text: string) => void;
  refreshing: boolean;
  reviewError?: string;
  /** The user edited the medicines, so raw_text is the rebuilt text, not the OCR output */
  corrected: boolean;
  /** Reset to upload/paste a new prescription */
  onNewAnalysis?: () => void;
  /** Meta subtitle for the prescription sidebar card */
  prescriptionMeta?: string;
}

const printDate = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" });

export function Results({
  result,
  imageUrl,
  onCorrect,
  refreshing,
  reviewError,
  corrected,
  onNewAnalysis,
  prescriptionMeta,
}: ResultsProps) {
  const [activeScreen, setActiveScreen] = useState<ScreenId>("overview");
  const [confirmedRows, setConfirmedRows] = useState<Record<number, boolean>>({});

  const { entities, interactions } = result;
  const fromImage = Boolean(imageUrl) && !corrected;

  const verifications = entities.map((e) => verifyEntity(e, result.raw_text, fromImage));
  const unconfirmedIssues = verifications.filter(
    (v, i) => (v.status === "discrepancy" || v.status === "missing") && !confirmedRows[i],
  );

  const majors = interactions.filter((i) => i.severity === "major").length;
  const fromFda = entities.filter((e) => e.info.source === "openFDA").length;

  const countFor = (generic: string) => {
    const parts = generic.split("+").map((p) => p.trim().toLowerCase());
    return interactions.filter((i) => parts.includes(i.drug_a) || parts.includes(i.drug_b)).length;
  };

  function toggleConfirmRow(index: number) {
    setConfirmedRows((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  function confirmAllMatched() {
    const next: Record<number, boolean> = {};
    entities.forEach((_, idx) => {
      next[idx] = true;
    });
    setConfirmedRows(next);
  }

  function goToScreen(screen: ScreenId) {
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const navItems: {
    id: ScreenId;
    label: string;
    shortLabel: string;
    description: string;
    icon: ReactNode;
    badge?: ReactNode;
  }[] = [
    {
      id: "overview",
      label: "Overview",
      shortLabel: "Overview",
      description: "Summary & safety alerts",
      icon: <LayoutDashboard className="size-5" aria-hidden />,
    },
    {
      id: "medicines",
      label: "Medicines",
      shortLabel: "Medicines",
      description: "Doses, uses & FDA labels",
      icon: <Pill className="size-5" aria-hidden />,
      badge: (
        <span className="tabular rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold text-ink">
          {entities.length}
        </span>
      ),
    },
    {
      id: "schedule",
      label: "My Schedule",
      shortLabel: "Schedule",
      description: "Morning, afternoon & night",
      icon: <CalendarClock className="size-5" aria-hidden />,
    },
    {
      id: "understand",
      label: "Understand My Prescription",
      shortLabel: "Understand",
      description: "Plain-language guide",
      icon: <BookOpen className="size-5" aria-hidden />,
    },
    {
      id: "verify",
      label: "What We Read",
      shortLabel: "Verify OCR",
      description: "Verify & fix scan text",
      icon: <FileSearch className="size-5" aria-hidden />,
      badge:
        unconfirmedIssues.length > 0 ? (
          <span className="tabular rounded-full bg-moderate-soft px-2 py-0.5 text-xs font-bold text-moderate">
            {unconfirmedIssues.length} check
          </span>
        ) : (
          <span className="rounded-full bg-verified-soft px-2 py-0.5 text-xs font-bold text-verified">
            OK
          </span>
        ),
    },
  ];

  // Empty state if 0 medicines recognized
  if (!entities.length) {
    return (
      <div className="space-y-6">
        <Card className="p-6 text-center">
          <Pill className="mx-auto size-10 text-muted" aria-hidden />
          <h2 className="mt-3 text-xl font-bold text-ink">No medicines recognised yet</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-muted">
            We scanned the text below, but didn't find medicine names matching our dictionary. Use the verification table below to add or correct your medicines, or start a new analysis.
          </p>
          {onNewAnalysis && (
            <div className="mt-4">
              <Button variant="secondary" onClick={onNewAnalysis}>
                <RotateCcw className="size-4" aria-hidden /> Start new analysis
              </Button>
            </div>
          )}
        </Card>
        <SourceView
          rawText={result.raw_text}
          imageUrl={imageUrl}
          entities={entities}
          verifications={verifications}
          corrected={corrected}
          confirmedRows={confirmedRows}
          onToggleConfirmRow={toggleConfirmRow}
          onConfirmAllMatched={confirmAllMatched}
          onCorrect={onCorrect}
          refreshing={refreshing}
          reviewError={reviewError}
        />
      </div>
    );
  }

  return (
    <div
      className={cx("transition-opacity", refreshing && "pointer-events-none opacity-60")}
      aria-busy={refreshing}
    >
      {/* Screen Layout: Application Sidebar (Laptop/Desktop) + Main Screen Area */}
      <div className="grid gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start print:hidden">
        {/* Left Navigation & Prescription Actions Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          {/* Desktop Vertical Navigation */}
          <Card className="hidden p-2.5 lg:block">
            <p className="px-3 pt-1.5 pb-2 text-xs font-bold tracking-wider text-muted uppercase">
              Prescription Views
            </p>
            <nav aria-label="Prescription sections" className="space-y-1">
              {navItems.map((item) => {
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToScreen(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition",
                      active
                        ? "bg-accent text-accent-ink shadow-xs"
                        : "text-ink hover:bg-surface-2",
                    )}
                  >
                    <span
                      className={cx(
                        "grid size-9 shrink-0 place-items-center rounded-lg",
                        active ? "bg-white/15 text-accent-ink" : "bg-surface-2 text-accent",
                      )}
                    >
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{item.label}</span>
                      <span
                        className={cx(
                          "block truncate text-xs",
                          active ? "text-accent-ink/80" : "text-muted",
                        )}
                      >
                        {item.description}
                      </span>
                    </span>
                    {!active && item.badge}
                  </button>
                );
              })}
            </nav>
          </Card>

          {/* Mobile / Tablet Horizontal Tab Bar */}
          <Card className="overflow-x-auto p-1.5 lg:hidden">
            <nav aria-label="Prescription sections" className="flex min-w-max gap-1">
              {navItems.map((item) => {
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToScreen(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold whitespace-nowrap transition",
                      active
                        ? "bg-accent text-accent-ink shadow-xs"
                        : "text-muted hover:bg-surface-2 hover:text-ink",
                    )}
                  >
                    {item.icon}
                    <span>{item.shortLabel}</span>
                    {!active && item.badge}
                  </button>
                );
              })}
            </nav>
          </Card>

          {/* Prescription Document & Export Actions Card */}
          <Card className="overflow-hidden">
            {imageUrl && (
              <button
                type="button"
                onClick={() => goToScreen("verify")}
                title="Click to verify scan in What We Read"
                className="group relative block w-full cursor-pointer border-b border-line bg-white"
              >
                <img
                  src={imageUrl}
                  alt="Your uploaded prescription"
                  className="max-h-40 w-full object-contain transition group-hover:opacity-90"
                />
                <span className="absolute right-2 bottom-2 rounded-md bg-ink/75 px-2 py-0.5 text-[11px] font-semibold text-white">
                  Inspect scan
                </span>
              </button>
            )}
            <div className="space-y-3 p-4">
              <div>
                <p className="text-sm font-bold text-ink">Current Prescription</p>
                <p className="truncate text-xs text-muted">
                  {prescriptionMeta || `${entities.length} medicines identified`}
                  {corrected ? " · Corrected" : ""}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                <Button className="w-full" size="md" onClick={() => window.print()}>
                  <Printer className="size-4" aria-hidden /> Print / Save as PDF
                </Button>
                {onNewAnalysis && (
                  <Button variant="secondary" className="w-full" size="md" onClick={onNewAnalysis}>
                    <RotateCcw className="size-4" aria-hidden /> New Analysis
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </aside>

        {/* Active Screen Content */}
        <div className="min-w-0">
          <AnimatePresence mode="wait">
            {activeScreen === "overview" && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {/* 4 Top Summary Metrics */}
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                  <MetricCard
                    icon={<Pill className="size-5" />}
                    value={entities.length}
                    label={entities.length === 1 ? "Medicine Identified" : "Medicines Identified"}
                    sublabel="View full medicine cards"
                    tone="accent"
                    onClick={() => goToScreen("medicines")}
                  />
                  <MetricCard
                    icon={
                      interactions.length ? (
                        <ShieldAlert className="size-5" />
                      ) : (
                        <ShieldCheck className="size-5" />
                      )
                    }
                    value={interactions.length === 0 ? "Safe" : `${interactions.length} Found`}
                    label="Interaction Status"
                    sublabel={
                      majors > 0
                        ? `${majors} major warning${majors > 1 ? "s" : ""}`
                        : interactions.length > 0
                          ? "Review caution notes"
                          : "No known conflicts"
                    }
                    tone={majors > 0 ? "major" : interactions.length > 0 ? "moderate" : "verified"}
                    onClick={() => goToScreen("understand")}
                  />
                  <MetricCard
                    icon={<Landmark className="size-5" />}
                    value={`${fromFda} of ${entities.length}`}
                    label="openFDA Matched"
                    sublabel="Official US FDA drug labels"
                    tone="accent"
                    onClick={() => goToScreen("medicines")}
                  />
                  <MetricCard
                    icon={
                      unconfirmedIssues.length > 0 ? (
                        <TriangleAlert className="size-5" />
                      ) : (
                        <CheckCircle2 className="size-5" />
                      )
                    }
                    value={
                      unconfirmedIssues.length > 0
                        ? `${unconfirmedIssues.length} to Check`
                        : "Verified"
                    }
                    label="OCR Scan Check"
                    sublabel={
                      unconfirmedIssues.length > 0
                        ? "Check doses against Rx"
                        : "All fields matched cleanly"
                    }
                    tone={unconfirmedIssues.length > 0 ? "moderate" : "verified"}
                    onClick={() => goToScreen("verify")}
                  />
                </div>

                {/* Important Verification Reminder Banner (if any OCR issues or photo upload) */}
                {(unconfirmedIssues.length > 0 || fromImage) && (
                  <Card className="border-moderate/50 bg-moderate-soft/40 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-moderate-soft text-moderate">
                          <TriangleAlert className="size-5" aria-hidden />
                        </span>
                        <div className="max-w-2xl">
                          <h2 className="text-base font-bold text-ink">
                            {unconfirmedIssues.length > 0
                              ? `Please verify ${unconfirmedIssues.length} medicine ${unconfirmedIssues.length === 1 ? "line" : "lines"} against your paper prescription`
                              : "Always verify scanned doses against your paper prescription"}
                          </h2>
                          <p className="mt-0.5 text-sm text-ink/80">
                            {unconfirmedIssues.length > 0
                              ? "We detected missing timing or potential OCR number misreads (for example, 650 mg read as 860 mg, or 500 mg read as 00 mg). Review and confirm your prescription before relying on this report."
                              : "Text recognition can occasionally misread numbers. Compare our extracted values with your physical prescription."}
                          </p>
                        </div>
                      </div>
                      <Button variant="secondary" onClick={() => goToScreen("verify")}>
                        <FileSearch className="size-4 text-moderate" aria-hidden />
                        Review & Correct ({unconfirmedIssues.length || entities.length})
                      </Button>
                    </div>
                  </Card>
                )}

                {/* Safety & Interactions Panel */}
                <SafetyPanel interactions={interactions} />

                {/* Compact Medicine Overview Cards (2-Column Grid) */}
                <Card className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-ink">
                        Medicines at a Glance
                      </h2>
                      <p className="text-sm text-muted">
                        Quick summary of identified medicines — open the{" "}
                        <button
                          type="button"
                          onClick={() => goToScreen("medicines")}
                          className="font-semibold text-accent underline underline-offset-2"
                        >
                          Medicines
                        </button>{" "}
                        or{" "}
                        <button
                          type="button"
                          onClick={() => goToScreen("schedule")}
                          className="font-semibold text-accent underline underline-offset-2"
                        >
                          My Schedule
                        </button>{" "}
                        tab for full details.
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => goToScreen("medicines")}>
                      View full medicine details <ArrowRight className="size-4" aria-hidden />
                    </Button>
                  </div>

                  <div className="grid gap-3.5 md:grid-cols-2">
                    {entities.map((entity, idx) => {
                      const v = verifications[idx];
                      const confirmed = Boolean(confirmedRows[idx]);
                      const freq = decodeFrequency(entity.frequency);
                      const hasIssue = (v.dosageUncertain || v.frequencyMissing) && !confirmed;
                      const sameName =
                        entity.drug_mention.toLowerCase() === entity.generic.toLowerCase();

                      return (
                        <div
                          key={`${entity.generic}-${idx}`}
                          className={cx(
                            "flex flex-col justify-between rounded-xl border p-4 transition hover:bg-surface-2/50",
                            hasIssue
                              ? "border-moderate/50 bg-moderate-soft/20"
                              : "border-line bg-surface",
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="truncate text-base font-bold text-ink">
                                  {entity.drug_mention}
                                </h3>
                                {hasIssue && (
                                  <Badge tone="moderate" icon={<TriangleAlert className="size-3" />}>
                                    Verify Rx
                                  </Badge>
                                )}
                              </div>
                              <p className="truncate text-xs font-medium text-muted">
                                {sameName
                                  ? "Generic medicine"
                                  : `Generic: ${genericLabel(entity.generic)}`}
                              </p>
                            </div>
                            <SourceBadge info={entity.info} />
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={cx(
                                "tabular rounded-lg px-2.5 py-1 font-bold",
                                v.dosageUncertain && !confirmed
                                  ? "bg-moderate-soft text-moderate"
                                  : "bg-surface-2 text-ink",
                              )}
                            >
                              Dose: {entity.dosage ?? "Not found"}
                            </span>
                            <span
                              className={cx(
                                "rounded-lg px-2.5 py-1 font-bold",
                                v.frequencyMissing && !confirmed
                                  ? "bg-moderate-soft text-moderate"
                                  : "bg-surface-2 text-ink",
                              )}
                            >
                              {freq.label}
                              {entity.frequency ? ` (${entity.frequency})` : ""}
                            </span>
                            {v.explicitInstructions.map((inst) => (
                              <span
                                key={inst}
                                className="rounded-lg bg-accent-soft px-2.5 py-1 font-semibold text-accent"
                              >
                                {inst}
                              </span>
                            ))}
                          </div>

                          {entity.info.typical_use && (
                            <p className="mt-2.5 truncate text-xs text-muted">
                              <strong className="font-semibold text-ink/80">Used for:</strong>{" "}
                              {entity.info.typical_use}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Quick Next Step Bar */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4">
                    <span className="text-xs font-medium text-muted">
                      Explore your prescription step by step:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" size="sm" onClick={() => goToScreen("schedule")}>
                        <CalendarClock className="size-4 text-accent" aria-hidden />
                        Open My Schedule
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => goToScreen("understand")}>
                        <BookOpen className="size-4 text-accent" aria-hidden />
                        Understand My Prescription
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            {activeScreen === "medicines" && (
              <motion.div
                key="medicines"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                <Card className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                        <Pill className="size-6" aria-hidden />
                      </span>
                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-ink">
                          Prescribed Medicines ({entities.length})
                        </h2>
                        <p className="text-sm text-muted">
                          Active ingredients, prescribed strengths, dosing frequency, and official US FDA drug label summaries.
                        </p>
                      </div>
                    </div>
                    <Badge tone="accent" icon={<Landmark className="size-3.5" />}>
                      {fromFda} of {entities.length} matched with openFDA
                    </Badge>
                  </div>
                </Card>

                {/* Clean 2-Column Responsive Grid on Laptop Screens */}
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {entities.map((e, i) => (
                    <MedicineCard
                      key={`${e.generic}-${i}`}
                      entity={e}
                      interactionCount={countFor(e.generic)}
                      verification={verifications[i]}
                      userConfirmed={Boolean(confirmedRows[i])}
                      onVerifyClick={() => goToScreen("verify")}
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {activeScreen === "schedule" && (
              <motion.div
                key="schedule"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <DailySchedule
                  entities={entities}
                  verifications={verifications}
                  confirmedRows={confirmedRows}
                  onNavigateVerify={() => goToScreen("verify")}
                />
              </motion.div>
            )}

            {activeScreen === "understand" && (
              <motion.div
                key="understand"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                <ExplanationCard
                  explanation={result.explanation}
                  entities={entities}
                  interactions={interactions}
                  verifications={verifications}
                  confirmedRows={confirmedRows}
                  onNavigateVerify={() => goToScreen("verify")}
                />
              </motion.div>
            )}

            {activeScreen === "verify" && (
              <motion.div
                key="verify"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className={cx(refreshing && "pointer-events-auto")}
              >
                <SourceView
                  rawText={result.raw_text}
                  imageUrl={imageUrl}
                  entities={entities}
                  verifications={verifications}
                  corrected={corrected}
                  confirmedRows={confirmedRows}
                  onToggleConfirmRow={toggleConfirmRow}
                  onConfirmAllMatched={confirmAllMatched}
                  onCorrect={onCorrect}
                  refreshing={refreshing}
                  reviewError={reviewError}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Print-Only Complete Report (Prints all sections cleanly when user clicks Print / Save as PDF) */}
      <div className="hidden space-y-6 print:block">
        <div className="border-b border-line pb-4">
          <h1 className="text-2xl font-bold">MedSimplifier — Prescription Summary Report</h1>
          <p className="text-sm text-muted">
            Generated {printDate.format(new Date())}
            {corrected ? " · Medicines verified/corrected by patient" : ""}
          </p>
        </div>
        <SafetyPanel interactions={interactions} />
        <div className="grid grid-cols-2 gap-4">
          {entities.map((e, i) => (
            <MedicineCard
              key={`print-${e.generic}-${i}`}
              entity={e}
              interactionCount={countFor(e.generic)}
              verification={verifications[i]}
              userConfirmed={Boolean(confirmedRows[i])}
            />
          ))}
        </div>
        <DailySchedule
          entities={entities}
          verifications={verifications}
          confirmedRows={confirmedRows}
        />
        <ExplanationCard
          explanation={result.explanation}
          entities={entities}
          interactions={interactions}
          verifications={verifications}
          confirmedRows={confirmedRows}
        />
      </div>
    </div>
  );
}
