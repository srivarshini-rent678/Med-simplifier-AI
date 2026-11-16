import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CircleAlert, FileText, History, ImageOff, Landmark, Printer, RotateCcw, ServerOff, ShieldCheck, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Disclaimer, Header } from "./components/Header";
import { HistoryMenu } from "./components/HistoryMenu";
import { InputPanel, type AnalysisInput } from "./components/InputPanel";
import { ProgressStepper } from "./components/ProgressStepper";
import { Button, Card } from "./components/ui";
import { AnalysisError, analyzeImage, analyzeText } from "./lib/api";
import { addToHistory, clearHistory, loadHistory, updateInHistory, type HistoryEntry } from "./lib/history";
import type { AnalysisResult } from "./types";

// The results dashboard (incl. the markdown renderer) loads on demand, keeping the first page light.
const Results = lazy(() => import("./components/results/Results").then((m) => ({ default: m.Results })));
// Start downloading it as soon as the app is idle, so it's ready before the first analysis finishes.
const preloadResults = () => import("./components/results/Results");

type Source = "image" | "text";

type State =
  | { status: "idle" }
  | { status: "loading"; input: AnalysisInput }
  | { status: "error"; input: AnalysisInput; error: AnalysisError }
  | {
      status: "done";
      input: AnalysisInput;
      result: AnalysisResult;
      source: Source;
      refreshing: boolean;        // re-analysing after the user corrected the medicines
      reviewError?: string;
      corrected: boolean;
      historyId?: string;
      savedAt?: string;           // set when opened from history
    };

const fade = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.25 } };
const savedDate = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function errorMessage(e: unknown): AnalysisError {
  return e instanceof AnalysisError ? e : new AnalysisError("server", "Something went wrong. Please try again.");
}

export default function App() {
  const [state, setState] = useState<State>({ status: "idle" });
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [preferTab, setPreferTab] = useState<"image" | "text">("image");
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
      if (id !== runId.current) return;
      const saved = addToHistory(result, input.kind);
      setHistory(saved.entries);
      setState({ status: "done", input, result, source: input.kind, refreshing: false, corrected: false, historyId: saved.id });
    } catch (e) {
      if (id === runId.current) setState({ status: "error", input, error: errorMessage(e) });
    }
  }

  /** The user corrected the medicines table: re-analyse the rebuilt text, keep the original image. */
  async function correct(text: string) {
    if (state.status !== "done") return;
    const id = ++runId.current;
    const { historyId, source } = state;
    setState({ ...state, refreshing: true, reviewError: undefined });
    try {
      const result = await analyzeText(text);
      if (id !== runId.current) return;
      const saved = historyId ? updateInHistory(historyId, result, source) : addToHistory(result, source);
      setHistory(saved.entries);
      setState((s) => (s.status === "done" ? { ...s, result, refreshing: false, corrected: true, historyId: saved.id, savedAt: undefined } : s));
    } catch (e) {
      if (id === runId.current)
        setState((s) => (s.status === "done" ? { ...s, refreshing: false, reviewError: errorMessage(e).message } : s));
    }
  }

  function openFromHistory(entry: HistoryEntry) {
    runId.current++;
    setState({
      status: "done",
      input: { kind: "text", text: entry.result.raw_text },
      result: entry.result,
      source: entry.source,
      refreshing: false,
      corrected: false,
      historyId: entry.id,
      savedAt: entry.savedAt,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset(tab: "image" | "text" = "image") {
    runId.current++;
    setPreferTab(tab);
    setState({ status: "idle" });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header actions={<HistoryMenu entries={history} onOpen={openFromHistory} onClear={() => setHistory(clearHistory())} />} />
      <Disclaimer />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 print:p-0">
        <AnimatePresence mode="wait">
          {state.status === "done" ? (
            <motion.div key="done" {...fade} className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
              <aside className="lg:sticky lg:top-24 print:hidden">
                <Card className="overflow-hidden">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Your prescription" className="max-h-56 w-full border-b border-line bg-white object-contain" />
                  ) : (
                    <div className="flex items-center gap-2 border-b border-line bg-surface-2 px-4 py-3 text-sm text-muted">
                      {state.savedAt ? <History className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}
                      {state.savedAt ? "Saved analysis" : state.source === "image" ? "From a photo" : "Typed prescription"}
                    </div>
                  )}
                  <div className="space-y-3 p-4">
                    <div>
                      <p className="font-semibold">Your prescription</p>
                      <p className="text-sm text-muted">
                        {state.savedAt
                          ? `Saved ${savedDate.format(new Date(state.savedAt))}`
                          : state.input.kind === "image"
                            ? state.input.file.name
                            : `${state.result.entities.length} medicines`}
                        {state.corrected && " · corrected"}
                      </p>
                    </div>
                    <Button className="w-full" onClick={() => window.print()}>
                      <Printer className="size-4" aria-hidden /> Print / Save as PDF
                    </Button>
                    <Button variant="secondary" className="w-full" onClick={() => reset()}>
                      <RotateCcw className="size-4" aria-hidden /> New analysis
                    </Button>
                  </div>
                </Card>
              </aside>
              <Suspense fallback={<Card className="h-40 animate-pulse" />}>
                <Results
                  result={state.result}
                  imageUrl={imageUrl}
                  onCorrect={correct}
                  refreshing={state.refreshing}
                  reviewError={state.reviewError}
                  corrected={state.corrected}
                />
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
                <ErrorBanner
                  error={state.error}
                  onRetry={() => analyse(state.input)}
                  onTypeInstead={() => reset("text")}
                />
              )}

              <InputPanel key={preferTab} initialTab={preferTab} onAnalyze={analyse} busy={false} />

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
        MedSimplifier · Educational tool — not a substitute for professional medical advice ·{" "}
        <a href="/legacy" className="underline underline-offset-2 hover:text-ink">original version</a>
      </footer>
    </div>
  );
}

/** A friendly, specific message for each kind of failure, with the most useful next step. */
function ErrorBanner({ error, onRetry, onTypeInstead }: { error: AnalysisError; onRetry: () => void; onTypeInstead: () => void }) {
  const content = {
    network: {
      icon: ServerOff,
      title: "Can't reach the analysis server",
      hint: "If you're running MedSimplifier on your own computer, start the backend (uvicorn app.main:app) and try again.",
    },
    ocr: {
      icon: ImageOff,
      title: "We couldn't read that image",
      hint: "Clear, well-lit photos of printed prescriptions work best. Handwriting usually doesn't scan — typing it works every time.",
    },
    server: { icon: CircleAlert, title: "Analysis failed", hint: "This is usually temporary." },
  }[error.kind];

  return (
    <div role="alert" className="mb-4 rounded-2xl border border-major/30 bg-major-soft p-4">
      <div className="flex gap-3 text-sm">
        <content.icon className="mt-0.5 size-5 shrink-0 text-major" aria-hidden />
        <div className="space-y-1">
          <p className="font-semibold">{content.title}</p>
          <p className="text-ink/85">{error.message}</p>
          <p className="text-ink/70">{content.hint}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 pl-8">
        {error.kind === "ocr" ? (
          <Button variant="secondary" onClick={onTypeInstead}><FileText className="size-4" aria-hidden /> Type it instead</Button>
        ) : (
          <Button variant="secondary" onClick={onRetry}><RotateCcw className="size-4" aria-hidden /> Try again</Button>
        )}
      </div>
    </div>
  );
}
