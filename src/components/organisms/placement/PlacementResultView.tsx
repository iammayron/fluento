"use client";
import { ArrowRight } from "lucide-react";
import type { PlacementResult } from "@/config/placement";
import { useT } from "@/i18n";
import { Button } from "@/components/atoms/Button";
import { Card } from "@/components/atoms/Card";
import { Eyebrow } from "@/components/atoms/Eyebrow";

/** The level found, the summary, and the strengths / things to practise. */
export function PlacementResultView({ result, onClose }: { result: PlacementResult; onClose: () => void }) {
  const tx = useT();
  return (
    <div className="space-y-6">
      <div className="text-center">
        <Eyebrow>{tx("sidebar.level")}</Eyebrow>
        <div className="mt-2 inline-flex items-baseline gap-3">
          <span className="text-5xl font-bold text-accent-fg">{result.cefr}</span>
          <span className="text-lg font-medium">{tx(`level.${result.level}`)}</span>
        </div>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-fg-muted">{result.summary_pt}</p>
      </div>
      {result.strengths_pt.length > 0 && (
        <Card className="p-4">
          <p className="mb-2 text-xs font-semibold text-correct">{tx("placement.strengths")}</p>
          <ul className="list-disc space-y-1 pl-4 text-sm text-fg-muted">
            {result.strengths_pt.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </Card>
      )}
      {result.focus_pt.length > 0 && (
        <Card className="p-4">
          <p className="mb-2 text-xs font-semibold text-warning">{tx("placement.focus")}</p>
          <ul className="list-disc space-y-1 pl-4 text-sm text-fg-muted">
            {result.focus_pt.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </Card>
      )}
      <div className="text-center">
        <Button pill onClick={onClose}>
          {tx("placement.startChat")} <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
