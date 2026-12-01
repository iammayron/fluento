"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { PLACEMENT_QUESTIONS, type PlacementAnswerNote, type PlacementResult } from "@/config/placement";
import { postJson } from "@/lib/apiClient";
import { getTtsSource, prefetchTts } from "@/lib/ttsClient";
import { toGeminiAudio } from "@/lib/wav";
import { usePlayer } from "@/store/player";
import { useChat, useTeacher } from "@/store/chat";
import { Button } from "@/components/atoms/Button";
import { IconButton } from "@/components/atoms/IconButton";
import { ProgressBar } from "@/components/atoms/ProgressBar";
import { AudioRecorder } from "./AudioRecorder";
import { AnalysisProgress, type AnswerState } from "./placement/AnalysisProgress";
import { PlacementIntro, accentSample } from "./placement/PlacementIntro";
import { PlacementQuestion } from "./placement/PlacementQuestion";
import { PlacementResultView } from "./placement/PlacementResultView";
import { t as tr, useT } from "@/i18n";

type Step = "intro" | number | "analyzing" | "result" | "error";
const N = PLACEMENT_QUESTIONS.length;

/** Step 1 (in the background, while the student answers the next question), with one retry. */
async function assess(index: number, blob: Blob): Promise<PlacementAnswerNote> {
  const form = new FormData();
  form.append("index", String(index));
  form.append("audio", await toGeminiAudio(blob), "answer.wav");
  const send = () => postJson<PlacementAnswerNote>("/api/placement/answer", form, "placement.evalFailed");
  return send().catch(send);
}

/** Full-screen spoken placement test. The chosen teacher asks 10 questions, A1 to C1; Gemini sets the level. */
export function PlacementTest({ onDone }: { onDone: () => void }) {
  const tx = useT();
  const teacher = useTeacher(useChat((s) => s.activeTeacher));
  const { placement: previous, setPlacement, setPlacementOpen, teachers } = useChat();
  // The chosen teacher runs the test and is who you chat with afterwards.
  const pick = (id: string) => useChat.setState({ activeTeacher: id });
  const [step, setStep] = useState<Step>("intro");
  const [showPt, setShowPt] = useState(false);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [error, setError] = useState("");
  // Per-answer analysis starts as soon as each answer is sent; the final step only combines the notes.
  // A failed analysis resolves to its Error (never to null, which means "skipped"), and the recording is kept for a retry.
  const notes = useRef<Promise<PlacementAnswerNote | null | Error>[]>([]);
  const blobs = useRef<Blob[]>([]);
  const [states, setStates] = useState<AnswerState[]>([]);
  const [finalizing, setFinalizing] = useState(false);
  const mark = (i: number, st: AnswerState) => setStates((prev) => Object.assign([...prev], { [i]: st }));

  // Pre-generate the accent samples, then the next two questions, so each one plays the moment it appears.
  useEffect(() => {
    for (const t of teachers) prefetchTts(t.id, [accentSample(t)]);
  }, [teachers]);
  useEffect(() => {
    const from = typeof step === "number" ? step + 1 : step === "intro" ? 0 : N;
    prefetchTts(teacher.id, PLACEMENT_QUESTIONS.slice(from, from + 2).map((q) => q.en), { first: true });
  }, [step, teacher.id]);

  // The teacher reads each question aloud as it appears.
  useEffect(() => {
    if (typeof step !== "number") return;
    setShowPt(false);
    void usePlayer.getState().toggle(`placement:${step}`, () => getTtsSource(teacher.id, PLACEMENT_QUESTIONS[step].en));
  }, [step, teacher.id]);

  const submit = async () => {
    setStep("analyzing");
    setFinalizing(false);
    try {
      const all = await Promise.all(Array.from({ length: N }, (_, i) => notes.current[i] ?? Promise.resolve(null)));
      // No level without a real evaluation of every answer: an AI outage must not turn into "you skipped everything".
      const failed = all.filter((n): n is Error => n instanceof Error);
      if (failed.length) {
        setError(`${tr("placement.answersFailed", { n: failed.length })} ${failed[0].message}`);
        setStep("error");
        return;
      }
      setFinalizing(true);
      const r = await postJson<PlacementResult>("/api/placement", { notes: all as (PlacementAnswerNote | null)[] }, "placement.evalFailed");
      setResult(r);
      setPlacement(r);
      setStep("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("placement.evalError"));
      setStep("error");
    }
  };

  const answer = (blob: Blob | null) => {
    if (typeof step !== "number") return;
    usePlayer.getState().stop();
    const i = step;
    if (blob) {
      blobs.current[i] = blob;
      run(i);
    } else {
      mark(i, "skipped");
      notes.current[i] = Promise.resolve(null);
    }
    if (step < N - 1) setStep(step + 1);
    else void submit();
  };

  /** Analyses one recorded answer (again, on retry). */
  function run(i: number) {
    mark(i, "pending");
    notes.current[i] = assess(i, blobs.current[i]).then(
      (n) => (mark(i, "done"), n),
      (e: unknown) => (mark(i, "failed"), e instanceof Error ? e : new Error(tr("placement.evalFailed"))),
    );
  }

  /** Re-sends only the answers whose analysis failed, then finishes as usual. */
  const retry = () => {
    states.forEach((st, i) => st === "failed" && run(i));
    void submit();
  };

  const close = () => {
    usePlayer.getState().stop();
    setPlacementOpen(false);
    onDone();
  };

  const q = typeof step === "number" ? PLACEMENT_QUESTIONS[step] : null;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-surface text-fg" role="dialog" aria-modal="true" aria-label={tx("placement.title")}>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <span className="text-sm font-semibold">{tx("placement.title")}</span>
        {q && <span className="text-xs tabular-nums text-fg-faint">{tx("placement.questionOf", { n: (step as number) + 1, total: N })}</span>}
        {/* Retaking: you can leave and keep the old result. First time: the level is needed, so no exit. */}
        {previous && step !== "analyzing" && (
          <IconButton size="md" onClick={close} aria-label={tx("placement.close")} className="ml-auto">
            <X className="h-5 w-5" />
          </IconButton>
        )}
      </header>
      {q && (
        <ProgressBar
          size="sm"
          className="shrink-0"
          value={((step as number) + 1) / N}
          aria-label={tx("placement.questionOf", { n: (step as number) + 1, total: N })}
        />
      )}

      <main className="relative flex flex-1 flex-col items-center overflow-y-auto px-4 pb-40 pt-10">
        <div className="w-full max-w-lg">
          {step === "intro" && <PlacementIntro teacher={teacher} teachers={teachers} total={N} onPick={pick} onStart={() => setStep(0)} />}

          {q && (
            <PlacementQuestion
              teacher={teacher}
              index={step as number}
              question={q}
              showPt={showPt}
              onTogglePt={() => setShowPt((v) => !v)}
              onSkip={() => answer(null)}
            />
          )}

          {step === "analyzing" && <AnalysisProgress states={states} total={N} finalizing={finalizing} />}

          {step === "error" && (
            <div className="space-y-4 pt-10 text-center">
              <p className="text-sm text-error">{error}</p>
              <Button pill onClick={retry}>
                {tx("common.tryAgain")}
              </Button>
            </div>
          )}

          {step === "result" && result && <PlacementResultView result={result} onClose={close} />}
        </div>

        {q && <AudioRecorder onSend={(rec) => answer(rec.blob)} />}
      </main>
    </div>
  );
}
