"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Languages, Loader2, Minus, SkipForward, X } from "lucide-react";
import { PLACEMENT_QUESTIONS, type PlacementAnswerNote, type PlacementResult } from "@/config/placement";
import { getTtsSource, prefetchTts } from "@/lib/ttsClient";
import { toGeminiAudio } from "@/lib/wav";
import { usePlayer } from "@/store/player";
import { useChat, useTeacher } from "@/store/chat";
import { AudioRecorder } from "./AudioRecorder";
import { Avatar } from "@/components/atoms/Avatar";
import { PlayButton } from "@/components/atoms/PlayButton";
import { t as tr, tMaybe, useT } from "@/i18n";

type Step = "intro" | number | "analyzing" | "result" | "error";
const N = PLACEMENT_QUESTIONS.length;
/** A short line in the teacher's voice: enough to hear the accent. */
const sample = (t: { name: string; city: string }) => `Hi! I'm ${t.name}, from ${t.city}. It's really nice to meet you.`;

type AnswerState = "pending" | "done" | "skipped" | "failed";

async function post<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { method: "POST", ...init });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ? tMaybe(body.error) : tr("placement.evalFailed"));
  return body as T;
}

/** Step 1 (in the background, while the student answers the next question), with one retry. */
async function assess(index: number, blob: Blob): Promise<PlacementAnswerNote> {
  const form = new FormData();
  form.append("index", String(index));
  form.append("audio", await toGeminiAudio(blob), "answer.wav");
  return post<PlacementAnswerNote>("/api/placement/answer", { body: form }).catch(() =>
    post<PlacementAnswerNote>("/api/placement/answer", { body: form }),
  );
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
  const notes = useRef<Promise<PlacementAnswerNote | null>[]>([]);
  const [states, setStates] = useState<AnswerState[]>([]);
  const [finalizing, setFinalizing] = useState(false);
  const mark = (i: number, st: AnswerState) => setStates((prev) => Object.assign([...prev], { [i]: st }));

  // Pre-generate the accent samples, then the next two questions, so each one plays the moment it appears.
  useEffect(() => {
    for (const t of teachers) prefetchTts(t.id, [sample(t)]);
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
      setFinalizing(true);
      const r = await post<PlacementResult>("/api/placement", {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: all }),
      });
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
      mark(i, "pending");
      notes.current[i] = assess(i, blob).then(
        (n) => (mark(i, "done"), n),
        () => (mark(i, "failed"), null), // counts as unanswered rather than blocking the result
      );
    } else {
      mark(i, "skipped");
      notes.current[i] = Promise.resolve(null);
    }
    if (step < N - 1) setStep(step + 1);
    else void submit();
  };

  const close = () => {
    usePlayer.getState().stop();
    setPlacementOpen(false);
    onDone();
  };

  const q = typeof step === "number" ? PLACEMENT_QUESTIONS[step] : null;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-surface text-zinc-100" role="dialog" aria-modal="true" aria-label={tx("placement.title")}>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
        <span className="text-sm font-semibold">{tx("placement.title")}</span>
        {q && <span className="text-xs tabular-nums text-zinc-500">{tx("placement.questionOf", { n: (step as number) + 1, total: N })}</span>}
        {/* Retaking: you can leave and keep the old result. First time: the level is needed, so no exit. */}
        {previous && step !== "analyzing" && (
          <button onClick={close} aria-label={tx("placement.close")} className="ml-auto text-zinc-400 transition hover:text-zinc-100">
            <X className="h-5 w-5" />
          </button>
        )}
      </header>
      {q && (
        <div className="h-1 bg-white/5">
          <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${(((step as number) + 1) / N) * 100}%` }} />
        </div>
      )}

      <main className="relative flex flex-1 flex-col items-center overflow-y-auto px-4 pb-40 pt-10">
        <div className="w-full max-w-lg">
          {step === "intro" && (
            <div className="space-y-5 text-center">
              <div className="flex justify-center">
                <Avatar teacher={teacher} size={88} />
              </div>
              <h1 className="text-xl font-semibold">{tx("placement.introTitle")}</h1>
              <p className="text-sm leading-relaxed text-zinc-400">
                {tx("placement.intro", { name: teacher.name, n: N })}
              </p>

              <div className="text-left">
                <p className="mb-2 text-xs font-medium text-zinc-300">{tx("placement.chooseAccent")}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {teachers.map((t) => {
                    const active = t.id === teacher.id;
                    return (
                      <div
                        key={t.id}
                        role="button"
                        tabIndex={0}
                        aria-pressed={active}
                        onClick={() => pick(t.id)}
                        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && pick(t.id)}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 outline-none transition focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          active ? "border-indigo-500 bg-indigo-500/10" : "border-line bg-elevated hover:bg-white/5"
                        }`}
                      >
                        <Avatar teacher={t} size={36} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium">{t.name}</span>
                            <span className="rounded bg-white/10 px-1.5 py-px text-[10px] font-semibold text-zinc-300">{t.accent}</span>
                          </div>
                          <p className="truncate text-[11px] text-zinc-500">{t.city}, {t.country}</p>
                        </div>
                        {/* Stop the click from also selecting, so you can compare accents freely. */}
                        <div onClick={(e) => e.stopPropagation()}>
                          <PlayButton
                            variant="icon"
                            audioId={`accent:${t.id}`}
                            label={tx("placement.hearAccent", { name: t.name })}
                            resolveUrl={() => getTtsSource(t.id, sample(t))}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <button onClick={() => setStep(0)} className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-white transition hover:bg-indigo-500">
                {tx("placement.start")} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {q && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Avatar teacher={teacher} size={40} />
                <div className="flex-1 rounded-2xl rounded-tl-md border border-line bg-panel p-4">
                  <div className={`mb-1.5 text-[11px] font-semibold uppercase tracking-wide ${teacher.accentText}`}>{teacher.name}</div>
                  <p className="text-[17px] leading-relaxed">{q.en}</p>
                  {showPt && <p className="mt-2 text-sm text-zinc-400">{q.pt}</p>}
                  <div className="mt-3 flex items-center gap-2">
                    <PlayButton audioId={`placement:${step}`} label={tx("play.listen")} resolveUrl={() => getTtsSource(teacher.id, q.en)} />
                    <button onClick={() => setShowPt((v) => !v)} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-zinc-300 transition hover:bg-white/5">
                      <Languages className="h-3.5 w-3.5" /> PT
                    </button>
                  </div>
                </div>
              </div>
              <div className="text-center">
                <button
                  onClick={() => answer(null)}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-600 bg-elevated px-4 text-sm font-medium text-zinc-200 transition hover:border-zinc-400 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <SkipForward className="h-4 w-4" /> {tx("placement.skip")}
                </button>
              </div>
            </div>
          )}

          {step === "analyzing" && <AnalysisProgress states={states} finalizing={finalizing} />}

          {step === "error" && (
            <div className="space-y-4 pt-10 text-center">
              <p className="text-sm text-rose-300">{error}</p>
              <button onClick={() => void submit()} className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-white">
                {tx("common.tryAgain")}
              </button>
            </div>
          )}

          {step === "result" && result && (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-xs uppercase tracking-wide text-zinc-500">{tx("sidebar.level")}</p>
                <div className="mt-2 inline-flex items-baseline gap-3">
                  <span className="text-5xl font-bold text-indigo-300">{result.cefr}</span>
                  <span className="text-lg font-medium">{tx(`level.${result.level}`)}</span>
                </div>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-300">{result.summary_pt}</p>
              </div>
              {result.strengths_pt.length > 0 && (
                <div className="rounded-xl border border-line bg-elevated p-4">
                  <p className="mb-2 text-xs font-semibold text-emerald-300">{tx("placement.strengths")}</p>
                  <ul className="list-disc space-y-1 pl-4 text-sm text-zinc-300">
                    {result.strengths_pt.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
              )}
              {result.focus_pt.length > 0 && (
                <div className="rounded-xl border border-line bg-elevated p-4">
                  <p className="mb-2 text-xs font-semibold text-amber-300">{tx("placement.focus")}</p>
                  <ul className="list-disc space-y-1 pl-4 text-sm text-zinc-300">
                    {result.focus_pt.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
              )}
              <div className="text-center">
                <button onClick={close} className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-white transition hover:bg-indigo-500">
                  {tx("placement.startChat")} <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {q && <AudioRecorder onSend={(rec) => answer(rec.blob)} />}
      </main>
    </div>
  );
}

/** Real progress: one pill per answer (analysed in the background during the test), then the final step. */
function AnalysisProgress({ states, finalizing }: { states: AnswerState[]; finalizing: boolean }) {
  const t = useT();
  const done = Array.from({ length: N }, (_, i) => states[i] ?? "skipped").filter((st) => st !== "pending").length;
  const answersDone = done === N;
  const Row = ({ status, label }: { status: "done" | "active" | "waiting"; label: string }) => (
    <div className="flex items-center gap-3">
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          status === "done" ? "bg-emerald-500/20 text-emerald-300" : status === "active" ? "bg-indigo-500/20 text-indigo-300" : "bg-white/5 text-zinc-600"
        }`}
      >
        {status === "done" ? <Check className="h-3.5 w-3.5" /> : status === "active" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      </span>
      <span className={`text-sm ${status === "waiting" ? "text-zinc-500" : "text-zinc-200"}`}>{label}</span>
    </div>
  );
  return (
    <div className="mx-auto max-w-md space-y-5 pt-6">
      <h2 className="text-center text-lg font-semibold">{t("student.analyzing")}</h2>
      <div className="space-y-4 rounded-2xl border border-line bg-elevated p-5">
        <Row status={answersDone ? "done" : "active"} label={t("placement.listeningAnswers", { done, total: N })} />
        <div className="grid grid-cols-10 gap-1.5 pl-9" aria-hidden>
          {Array.from({ length: N }, (_, i) => {
            const st = states[i] ?? "skipped";
            return (
              <span
                key={i}
                title={t("placement.question", { n: i + 1 })}
                className={`flex aspect-square w-full max-w-7 items-center justify-center rounded-full text-[11px] font-medium tabular-nums ${
                  st === "done"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : st === "pending"
                      ? "animate-pulse bg-indigo-500/20 text-indigo-300"
                      : st === "failed"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-white/5 text-zinc-500"
                }`}
              >
                {st === "skipped" ? <Minus className="h-3 w-3" /> : i + 1}
              </span>
            );
          })}
        </div>
        <Row status={finalizing ? "active" : "waiting"} label={t("placement.computing")} />
      </div>
    </div>
  );
}
