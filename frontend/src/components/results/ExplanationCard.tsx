import Markdown, { type Components } from "react-markdown";
import { CircleAlert, Sparkles } from "lucide-react";
import { Badge, Card, CardHeader } from "../ui";
import { parseExplanation } from "../../lib/format";

// Styles for the markdown elements. react-markdown never renders raw HTML from the text.
const MD: Components = {
  h1: ({ children }) => <h3 className="mt-5 mb-2 text-base font-semibold first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="mt-5 mb-2 text-base font-semibold first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-4 mb-1.5 font-semibold first:mt-0">{children}</h4>,
  p: ({ children }) => <p className="my-2 leading-relaxed text-ink/85">{children}</p>,
  ul: ({ children }) => <ul className="my-2 space-y-1.5 pl-5 [&>li]:list-disc [&>li]:marker:text-accent">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1.5 pl-5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed text-ink/85">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  hr: () => <hr className="my-4 border-line" />,
  a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-accent underline">{children}</a>,
  img: () => null,
};

export function ExplanationCard({ explanation }: { explanation: string }) {
  const parsed = parseExplanation(explanation);
  const badge =
    parsed.kind === "ai" ? <Badge tone="accent" icon={<Sparkles className="size-3.5" />}>Written by AI</Badge>
      : <Badge>Standard explanation</Badge>;

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Sparkles className="size-5" />} title="In plain language" subtitle="What your prescription means" right={badge} />
      {parsed.kind === "fallback" && (
        <div role="status" className="mt-4 flex gap-2.5 rounded-xl bg-moderate-soft p-3 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-moderate" aria-hidden />
          <p>The AI explanation isn't available right now, so this is the standard explanation built from the same checked data.</p>
        </div>
      )}
      <div className="mt-3 text-[15px]">
        <Markdown components={MD}>{parsed.markdown}</Markdown>
      </div>
    </Card>
  );
}
