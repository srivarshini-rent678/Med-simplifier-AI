import { FileSearch } from "lucide-react";
import type { Entity } from "../../types";
import { Card, CardHeader } from "../ui";
import { cx, normaliseLine } from "../../lib/format";

/** The original image next to the text that was read from it; lines that produced a medicine are highlighted. */
export function SourceView({ rawText, imageUrl, entities, corrected = false }: {
  rawText: string; imageUrl?: string; entities: Entity[]; corrected?: boolean;
}) {
  const used = new Set(entities.map((e) => normaliseLine(e.line)));
  const lines = rawText.split("\n");

  return (
    <Card className="p-5">
      <CardHeader
        icon={<FileSearch className="size-5" />}
        title={corrected ? "Your corrected list" : "What we read"}
        subtitle={corrected ? "The text below was rebuilt from your corrections" : "Compare the extracted text with your prescription"}
      />
      <div className={cx("mt-4 grid gap-4", imageUrl && "md:grid-cols-2")}>
        {imageUrl && (
          <figure className="overflow-hidden rounded-xl border border-line bg-white">
            <img src={imageUrl} alt="Your uploaded prescription" className="max-h-96 w-full object-contain" />
          </figure>
        )}
        <div className="rounded-xl bg-surface-2 p-3">
          <ol className="font-mono text-[13px] leading-6">
            {lines.map((line, i) => {
              const hit = used.has(normaliseLine(line));
              return (
                <li key={i} className={cx("rounded px-2", hit ? "border-l-2 border-accent bg-accent-soft text-ink" : "border-l-2 border-transparent text-muted")}>
                  {line || " "}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 flex items-center gap-1.5 px-2 text-xs text-muted">
            <span className="inline-block size-2.5 rounded-sm bg-accent" aria-hidden /> Lines where a medicine was found
          </p>
        </div>
      </div>
    </Card>
  );
}
