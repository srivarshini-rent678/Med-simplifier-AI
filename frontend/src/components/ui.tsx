import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../lib/format";

export function Card({ className, children }: { className?: string; children?: ReactNode }) {
  return <div className={cx("rounded-2xl border border-line bg-surface shadow-card print:break-inside-avoid print:shadow-none", className)}>{children}</div>;
}

export function CardHeader({ icon, title, subtitle, right }: {
  icon: ReactNode; title: string; subtitle?: string; right?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">{icon}</span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

export type Tone = "accent" | "neutral" | "major" | "moderate" | "minor";

const TONES: Record<Tone, string> = {
  accent: "bg-accent-soft text-accent",
  neutral: "bg-surface-2 text-muted",
  major: "bg-major-soft text-major",
  moderate: "bg-moderate-soft text-moderate",
  minor: "bg-minor-soft text-minor",
};

export function Badge({ tone = "neutral", icon, children, title }: {
  tone?: Tone; icon?: ReactNode; children: ReactNode; title?: string;
}) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap", TONES[tone])}>
      {icon}
      {children}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" };

export function Button({ variant = "primary", className, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-accent text-accent-ink shadow-sm hover:brightness-110 active:brightness-95",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-surface-2",
        variant === "ghost" && "text-muted hover:bg-surface-2 hover:text-ink",
        className,
      )}
    />
  );
}
