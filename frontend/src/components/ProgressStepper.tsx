import { useEffect, useState } from "react";
import { Check, LoaderCircle, Pill, ScanText, ShieldAlert, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Card } from "./ui";
import { cx } from "../lib/format";

const STEPS = [
  { label: "Reading text", icon: ScanText },
  { label: "Finding medicines", icon: Pill },
  { label: "Checking interactions", icon: ShieldAlert },
  { label: "Writing explanation", icon: Sparkles },
];

/**
 * The backend does all four stages in ONE request, so the browser can't know which stage
 * is running. The stepper therefore advances on a timer (estimated progress) and waits on
 * the last step until the response arrives. It says so on screen.
 */
export function ProgressStepper({ stepMs = 1100 }: { stepMs?: number }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setActive((a) => Math.min(a + 1, STEPS.length - 1)), stepMs);
    return () => clearInterval(id);
  }, [stepMs]);

  return (
    <Card className="p-5 sm:p-6">
      <ol aria-label="Analysis progress" className="space-y-1">
        {STEPS.map(({ label, icon: Icon }, i) => {
          const state = i < active ? "done" : i === active ? "active" : "todo";
          return (
            <li key={label} aria-current={state === "active" ? "step" : undefined} className="relative flex items-center gap-3 py-2">
              {i < STEPS.length - 1 && (
                <span aria-hidden className="absolute top-11 left-[17px] h-5 w-0.5 rounded bg-line">
                  <motion.span className="block w-full rounded bg-accent" initial={{ height: 0 }} animate={{ height: state === "done" ? "100%" : 0 }} transition={{ duration: 0.4 }} />
                </span>
              )}
              <span
                className={cx(
                  "grid size-9 shrink-0 place-items-center rounded-full border-2 transition-colors duration-300",
                  state === "done" && "border-accent bg-accent text-accent-ink",
                  state === "active" && "border-accent bg-accent-soft text-accent",
                  state === "todo" && "border-line text-muted",
                )}
              >
                {state === "done" ? <Check className="size-4" strokeWidth={3} /> : state === "active" ? <LoaderCircle className="size-4 animate-spin" /> : <Icon className="size-4" />}
              </span>
              <span className={cx("text-[15px]", state === "todo" ? "text-muted" : "font-medium text-ink")}>
                {label}
                {state === "active" && <span className="sr-only"> (in progress)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
        Estimated progress — the server does all four steps in one go. Usually a few seconds.
      </p>
    </Card>
  );
}
