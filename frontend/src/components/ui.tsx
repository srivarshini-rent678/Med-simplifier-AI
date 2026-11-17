import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../lib/format";

export function Card({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div className={cx("rounded-2xl border border-line bg-surface shadow-card print:break-inside-avoid print:shadow-none", className)}>
      {children}
    </div>
  );
}

export function CardHeader({ icon, title, subtitle, right }: {
  icon: ReactNode; title: string; subtitle?: string; right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">{icon}</span>
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

export type Tone = "accent" | "verified" | "neutral" | "major" | "moderate" | "minor";

const TONES: Record<Tone, string> = {
  accent: "bg-accent-soft text-accent border border-accent/20",
  verified: "bg-verified-soft text-verified border border-verified/25",
  neutral: "bg-surface-2 text-muted border border-line",
  major: "bg-major-soft text-major border border-major/25",
  moderate: "bg-moderate-soft text-moderate border border-moderate/25",
  minor: "bg-minor-soft text-minor border border-minor/25",
};

export function Badge({ tone = "neutral", icon, children, title, className }: {
  tone?: Tone; icon?: ReactNode; children: ReactNode; title?: string; className?: string;
}) {
  return (
    <span
      title={title}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
        TONES[tone],
        className,
      )}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
};

export function Button({ variant = "primary", size = "md", className, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition",
        "disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "px-3 py-1.5 text-xs",
        size === "md" && "px-4 py-2.5 text-sm",
        size === "lg" && "px-5 py-3 text-base",
        variant === "primary" && "bg-accent text-accent-ink shadow-sm hover:brightness-110 active:brightness-95",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-surface-2",
        variant === "ghost" && "text-muted hover:bg-surface-2 hover:text-ink",
        className,
      )}
    />
  );
}
