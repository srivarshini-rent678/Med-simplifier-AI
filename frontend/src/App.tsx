import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CircleAlert, FileText, Landmark, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Disclaimer, Header } from "./components/Header";
import { InputPanel, type AnalysisInput } from "./components/InputPanel";
import { ProgressStepper } from "./components/ProgressStepper";
import { Button, Card } from "./components/ui";
import { AnalysisError, analyzeImage, analyzeText } from "./lib/api";
import type { AnalysisResult } from "./types";

// The results dashboard (incl. the markdown renderer) loads on demand, keeping the first page light.
const Results = lazy(() => import("./components/results/Results").then((m) => ({ default: m.Results })));
// Start downloading it as soon as the app is idle, so it's ready before the first analysis finishes.
const preloadResults = () => import("./components/results/Results");

type State =
  | { status: "idle" }
  | { status: "loading"; input: AnalysisInput }
  | { status: "done"; input: AnalysisInput; result: AnalysisResult }
  | { status: "error"; input: AnalysisInput; error: AnalysisError };

const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.25 } };

export default function App() {
  const [state, setState] = useState<State>({ status: "idle" });
  const runId = useRef(0);
  const imageUrl = state.status !== "idle" && state.input.kind === "image" ? state.input.url : undefined;

  useEffect(() => {
    const t = setTimeout(preloadResults, 1500);
    return () => clearTimeout(t);
  }, []);

  // Release the image preview URL when it's no longer shown.
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);

  async function analyse(input: AnalysisInput) {
    const id = ++runId.current;
    setState({ status: "loading", input });
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const result = input.kind === "image" ? await analyzeImage(input.file) : await analyzeText(input.text);
      if (id === runId.current) setState({ status: "done", input, result });
    } catch (e) {
      const error = e instanceof AnalysisError ? e : new AnalysisError("server", "Something went wrong. Please try again.");
      if (id === runId.current) setState({ status: "error", input, error });
    }
  }

  function reset() {
    runId.current++;
    setState({ status: "idle" });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <Disclaimer />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <AnimatePresence mode="wait">
          {state.status === "done" ? (
            <motion.div key="done" {...fade} className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
              <aside className="lg:sticky lg:top-24">
                <Card className="overflow-hidden">
                  {state.input.kind === "image" ? (
                    <img src={state.input.url} alt="Your prescription" className="max-h-56 w-full border-b border-line bg-white object-contain" />
                  ) : (
                    <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-4 py-3 text-sm text-muted">
                      <FileText className="size-4" aria-hidden /> Typed prescription
                    </div>
                  )}
                  <div className="space-y-3 p-4">
                    <div>
                      <p className="font-semibold">Your prescription</p>
                      <p className="text-sm text-muted">{state.input.kind === "image" ? state.input.file.name : `${state.input.text.split("\n").length} lines of text`}</p>
                    </div>
                    <Button variant="secondary" className="w-full" onClick={reset}>
                      <RotateCcw className="size-4" aria-hidden /> New analysis
                    </Button>
                  </div>
                </Card>
              </aside>
              <Suspense fallback={<Card className="h-40 animate-pulse" />}>
                <Results result={state.result} imageUrl={imageUrl} />
              </Suspense>
            </motion.div>
          ) : state.status === "loading" ? (
            <motion.div key="loading" {...fade} className="mx-auto max-w-md space-y-4">
              <div className="text-center">
                <h1 className="text-2xl font-semibold tracking-tight">Reading your prescription…</h1>
                <p className="mt-1 text-muted">This usually takes a few seconds.</p>
              </div>
              {state.input.kind === "image" && (
                <Card className="overflow-hidden">
                  <img src={state.input.url} alt="Your prescription" className="max-h-48 w-full bg-white object-contain" />
                </Card>
              )}
              <ProgressStepper />
            </motion.div>
          ) : (
            <motion.div key="input" {...fade} className="mx-auto max-w-2xl">
              <div className="mb-8 text-center">
                <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
                  <ShieldCheck className="size-3.5" aria-hidden /> Free · private · no sign-up
                </p>
                <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Understand your prescription</h1>
                <p className="mx-auto mt-3 max-w-lg text-balance text-muted">
                  Upload a photo or paste the text. We'll list your medicines, check them against each other and explain everything in plain language.
                </p>
              </div>

              {state.status === "error" && (
                <div role="alert" className="mb-4 flex gap-3 rounded-2xl border border-major/30 bg-major-soft p-4 text-sm">
                  <CircleAlert className="mt-0.5 size-5 shrink-0 text-major" aria-hidden />
                  <div>
                    <p className="font-semibold">{state.error.kind === "ocr" ? "We couldn't read that image" : "Analysis failed"}</p>
                    <p className="text-ink/80">{state.error.message}</p>
                  </div>
                </div>
              )}

              <InputPanel onAnalyze={analyse} busy={false} />

              <ul className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
                {[
                  { icon: ShieldCheck, title: "Interaction check", text: "Flags risky combinations" },
                  { icon: Landmark, title: "Official drug labels", text: "From the US FDA (openFDA)" },
                  { icon: Sparkles, title: "Plain language", text: "Explained simply by AI" },
                ].map(({ icon: Icon, title, text }) => (
                  <li key={title} className="flex items-center gap-3 rounded-xl px-2 py-1">
                    <Icon className="size-5 shrink-0 text-accent" aria-hidden />
                    <span><span className="block font-medium">{title}</span><span className="block text-muted">{text}</span></span>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-line py-6 text-center text-xs text-muted print:hidden">
        MedSimplifier · Educational tool — not a substitute for professional medical advice.
      </footer>
    </div>
  );
}
