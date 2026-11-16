import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { FileText, ImagePlus, ScanText, Sparkles, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Card } from "./ui";
import { cx } from "../lib/format";

export type AnalysisInput =
  | { kind: "image"; file: File; url: string }
  | { kind: "text"; text: string };

const SAMPLES = [{ src: "/samples/sample_rx.png", name: "sample_rx.png", label: "Printed prescription · 4 medicines" }];

const EXAMPLE_TEXT = `Rx
1. Tab Warfarin 5mg OD
2. Tab Ecosprin 75mg HS
3. Tab Metformin 500mg BD
4. Cap Azithral 500mg OD x 3 days
5. Tab Atorva 10mg HS`;

const MAX_MB = 10;

export function InputPanel({ onAnalyze, busy, initialTab = "image" }: {
  onAnalyze: (input: AnalysisInput) => void;
  busy: boolean;
  initialTab?: "image" | "text";
}) {
  const [tab, setTab] = useState<"image" | "text">(initialTab);
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textId = useId();

  // Free the preview URL when the image is replaced (App keeps its own copy for results).
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);

  function pickFile(file: File | undefined) {
    setProblem(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) return setProblem("Please choose an image file (PNG or JPG).");
    if (file.size > MAX_MB * 1024 * 1024) return setProblem(`That image is larger than ${MAX_MB} MB.`);
    setImage({ file, url: URL.createObjectURL(file) });
  }

  async function loadSample(src: string, name: string) {
    setProblem(null);
    try {
      const blob = await (await fetch(src)).blob();
      pickFile(new File([blob], name, { type: blob.type || "image/png" }));
    } catch {
      setProblem("Couldn't load the sample image.");
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files[0]);
  }

  function submit() {
    if (tab === "image" && image) onAnalyze({ kind: "image", file: image.file, url: URL.createObjectURL(image.file) });
    if (tab === "text" && text.trim()) onAnalyze({ kind: "text", text: text.trim() });
  }

  const ready = tab === "image" ? !!image : text.trim().length > 0;

  return (
    <Card className="p-2">
      {/* Tabs */}
      <div role="tablist" aria-label="How to add your prescription" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
        {([["image", "Upload photo", ImagePlus], ["text", "Paste text", FileText]] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cx(
              "relative flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              tab === key ? "text-ink" : "text-muted hover:text-ink",
            )}
          >
            {tab === key && (
              <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-lg bg-surface shadow-sm" transition={{ type: "spring", bounce: 0.15, duration: 0.4 }} />
            )}
            <Icon className="relative size-4" aria-hidden />
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <div className="p-3 sm:p-4">
        {tab === "image" ? (
          <div className="space-y-4">
            <AnimatePresence mode="wait" initial={false}>
              {image ? (
                <motion.div key="preview" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="relative overflow-hidden rounded-xl border border-line bg-surface-2">
                  <img src={image.url} alt="Your prescription" className="mx-auto max-h-72 w-full object-contain" />
                  <div className="flex items-center justify-between gap-2 border-t border-line bg-surface px-3 py-2 text-sm">
                    <span className="truncate text-muted">{image.file.name}</span>
                    <Button variant="ghost" className="px-2 py-1" onClick={() => setImage(null)} disabled={busy}>
                      <X className="size-4" /> Remove
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.label
                  key="drop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={cx(
                    "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
                    dragging ? "border-accent bg-accent-soft" : "border-line hover:border-accent/60 hover:bg-surface-2",
                  )}
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
                    <ScanText className="size-6" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-medium">Drop a photo of your prescription</span>
                    <span className="block text-sm text-muted">or <span className="font-medium text-accent underline-offset-2 hover:underline">browse your files</span> · PNG or JPG, up to {MAX_MB} MB</span>
                  </span>
                  <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
                </motion.label>
              )}
            </AnimatePresence>

            {!image && (
              <div>
                <p className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">Or try a sample</p>
                <div className="flex flex-wrap gap-2">
                  {SAMPLES.map((s) => (
                    <button key={s.src} onClick={() => loadSample(s.src, s.name)} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2 pr-4 text-left text-sm transition hover:border-accent/60 hover:bg-surface-2">
                      <img src={s.src} alt="" className="h-10 w-16 rounded-md border border-line bg-white object-cover object-left-top" />
                      <span className="font-medium">{s.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={textId} className="text-sm font-medium">Prescription text</label>
              <button onClick={() => setText(EXAMPLE_TEXT)} className="text-sm font-medium text-accent hover:underline underline-offset-2">Use an example</button>
            </div>
            <textarea
              id={textId}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              placeholder={"Type or paste each medicine on its own line, e.g.\nTab Dolo 650mg 1-0-1\nTab Ecosprin 75mg HS"}
              className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] leading-relaxed placeholder:text-muted/70 focus:border-accent focus:outline-none"
            />
            <p className="text-xs text-muted">Handwritten prescriptions don't scan well — typing them here works best.</p>
          </div>
        )}

        {problem && <p role="alert" className="mt-3 text-sm text-major">{problem}</p>}

        <Button onClick={submit} disabled={!ready || busy} className="mt-4 w-full py-3 text-[15px]">
          <Sparkles className="size-4" aria-hidden />
          {busy ? "Analysing…" : "Explain my prescription"}
        </Button>
      </div>
    </Card>
  );
}
