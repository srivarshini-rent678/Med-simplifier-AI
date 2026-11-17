import type { ReactNode } from "react";
import { Info, Moon, Stethoscope, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";

export function Header({ actions }: { actions?: ReactNode }) {
  const [theme, toggle] = useTheme();
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-surface/90 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href="/" className="flex items-center gap-3 rounded-lg">
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-ink shadow-xs">
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-ink">MedSimplifier</span>
            <span className="block text-xs font-medium text-muted">Prescription & Medicine Guide</span>
          </span>
        </a>
        <div className="flex items-center gap-1.5">
          {actions}
          <button
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="grid size-10 cursor-pointer place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink"
          >
            {theme === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
        </div>
      </div>
    </header>
  );
}

/** Always visible: the app explains, it doesn't advise. */
export function Disclaimer() {
  return (
    <div role="note" className="border-b border-line/70 bg-accent-soft/65 print:hidden">
      <p className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-xs text-ink/85 sm:px-6 lg:px-8 sm:text-[13px]">
        <Info className="size-4 shrink-0 text-accent" aria-hidden />
        <span>
          <strong className="font-semibold">Educational tool, not medical advice</strong> — always verify doses against your paper prescription and confirm with your doctor or pharmacist.
        </span>
      </p>
    </div>
  );
}
