"use client";
import { Check, Minus } from "lucide-react";
import { useT } from "@/i18n";
import { Card } from "@/components/atoms/Card";
import { Spinner } from "@/components/atoms/Spinner";

export type AnswerState = "pending" | "done" | "skipped" | "failed";

const PILL: Record<AnswerState, string> = {
  done: "bg-correct/20 text-correct",
  pending: "animate-pulse bg-accent/20 text-accent-fg",
  failed: "bg-error/20 text-error",
  skipped: "bg-white/5 text-fg-faint",
};

function Row({ status, label }: { status: "done" | "active" | "waiting"; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          status === "done" ? "bg-correct/20 text-correct" : status === "active" ? "bg-accent/20 text-accent-fg" : "bg-white/5 text-fg-faint"
        }`}
      >
        {status === "done" ? <Check className="h-3.5 w-3.5" /> : status === "active" ? <Spinner /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      </span>
      <span className={`text-sm ${status === "waiting" ? "text-fg-faint" : "text-fg"}`}>{label}</span>
    </div>
  );
}

/** Real progress: one pill per answer (analysed in the background during the test), then the final step. */
export function AnalysisProgress({ states, total, finalizing }: { states: AnswerState[]; total: number; finalizing: boolean }) {
  const t = useT();
  const done = Array.from({ length: total }, (_, i) => states[i] ?? "skipped").filter((st) => st !== "pending").length;
  return (
    <div className="mx-auto max-w-md space-y-5 pt-6">
      <h2 className="text-center text-lg font-semibold">{t("student.analyzing")}</h2>
      <Card className="space-y-4 p-5">
        <Row status={done === total ? "done" : "active"} label={t("placement.listeningAnswers", { done, total })} />
        <div className="grid grid-cols-10 gap-1.5 pl-9" aria-hidden>
          {Array.from({ length: total }, (_, i) => {
            const st = states[i] ?? "skipped";
            return (
              <span
                key={i}
                title={t("placement.question", { n: i + 1 })}
                className={`flex aspect-square w-full max-w-7 items-center justify-center rounded-full text-2xs font-medium tabular-nums ${PILL[st]}`}
              >
                {st === "skipped" ? <Minus className="h-3 w-3" /> : i + 1}
              </span>
            );
          })}
        </div>
        <Row status={finalizing ? "active" : "waiting"} label={t("placement.computing")} />
      </Card>
    </div>
  );
}
