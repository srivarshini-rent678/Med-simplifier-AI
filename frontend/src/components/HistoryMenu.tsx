import { useEffect, useRef, useState } from "react";
import { History, ImageIcon, FileText, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { HistoryEntry } from "../lib/history";
import { cx } from "../lib/format";

const when = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function HistoryMenu({ entries, onOpen, onClear }: {
  entries: HistoryEntry[];
  onOpen: (e: HistoryEntry) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
      >
        <History className="size-5" aria-hidden />
        <span className="hidden sm:inline">History</span>
        {entries.length > 0 && (
          <span className="tabular grid size-5 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-ink">{entries.length}</span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] origin-top-right rounded-2xl border border-line bg-surface p-2 shadow-card"
          >
            <p className="px-2 pt-1 pb-2 text-xs text-muted">Last {entries.length || ""} analyses · saved only in this browser</p>
            {entries.length ? (
              <>
                <ul className="space-y-1">
                  {entries.map((e) => {
                    const majors = e.result.interactions.filter((i) => i.severity === "major").length;
                    return (
                      <li key={e.id}>
                        <button
                          onClick={() => { onOpen(e); setOpen(false); }}
                          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-surface-2"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                            {e.source === "image" ? <ImageIcon className="size-4" /> : <FileText className="size-4" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{e.title}</span>
                            <span className="block text-xs text-muted">
                              {when.format(new Date(e.savedAt))} · {e.result.entities.length} medicines
                              {majors > 0 && <span className="text-major"> · {majors} major</span>}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  onClick={() => { onClear(); setOpen(false); }}
                  className={cx("mt-1 flex w-full items-center justify-center gap-2 rounded-xl border-t border-line px-2 py-2.5 text-sm font-medium text-muted transition hover:text-major")}
                >
                  <Trash2 className="size-4" aria-hidden /> Clear history
                </button>
              </>
            ) : (
              <p className="px-2 py-6 text-center text-sm text-muted">No analyses yet.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
