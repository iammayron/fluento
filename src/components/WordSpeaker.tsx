"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Pencil, Volume2, X } from "lucide-react";
import { myVoiceClip } from "@/lib/myVoice";
import { getTtsSource } from "@/lib/ttsClient";
import { recheckTurn } from "@/lib/turn";
import { markWords } from "@/lib/wordHighlight";
import type { WordInfo } from "@/lib/types";
import { activeSession, useChat, type StudentMessage } from "@/store/chat";
import { usePlayer } from "@/store/player";
import { useT } from "@/i18n";

type Card = {
  /** Anchor: the clicked word or selection, in viewport coordinates. */
  rect: { left: number; top: number; bottom: number; width: number };
  text: string;
  /** The words it covers: highlighted while the card is open. */
  range: Range;
  /** The sentence it came from: meanings and alternatives depend on context. */
  sentence: string;
  teacherId: string;
  /** Text from the student's own answer: offer the teacher's voice and "Minha voz". */
  student: boolean;
  /** The student's message these words belong to: lets them correct a misheard word. */
  msgId?: string;
  /** Range of spoken words in the student's recording, when "Minha voz" is possible. */
  mine?: { audioKey: string; words: NonNullable<StudentMessage["words"]>; i0: number; i1: number };
};

const W = 340;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Per page session: the same word in the same sentence opens instantly the second time. */
const infoCache = new Map<string, Promise<WordInfo>>();
function fetchInfo(text: string, sentence: string): Promise<WordInfo> {
  const key = `${text.toLowerCase()}|${sentence}`;
  let p = infoCache.get(key);
  if (!p) {
    p = fetch("/api/word-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, sentence, level: useChat.getState().level }),
    }).then(async (r) => {
      if (!r.ok) throw new Error();
      return r.json();
    });
    p.catch(() => infoCache.delete(key)); // let a failure be retried
    infoCache.set(key, p);
  }
  return p;
}

/** The sentence of `box` that contains `text` (falls back to the whole text). */
function sentenceOf(box: HTMLElement, text: string): string {
  const all = clean(box.innerText);
  const sentences = all.split(/(?<=[.!?])\s+/);
  return (sentences.find((s) => s.toLowerCase().includes(text.toLowerCase())) ?? all).slice(0, 600);
}

const say = (teacherId: string, text: string) =>
  void usePlayer.getState().toggle(`word:${teacherId}:${text}`, () => getTtsSource(teacherId, text));

/**
 * Click a word, or select several, inside any [data-speak] text: a card shows the meaning in Portuguese,
 * synonyms, antonyms, other ways to say it in that sentence and an example, plus the voices to hear it.
 * Teacher text plays the word right away; the student's own answer offers "Voz do professor" or "Minha voz".
 */
export function WordSpeaker() {
  const t = useT();
  const [card, setCard] = useState<Card | null>(null);
  const [info, setInfo] = useState<WordInfo | null>(null);
  /** "Não foi isso que eu disse": the corrected words being typed (null = not correcting). */
  const [fix, setFix] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const studentWords = (box: HTMLElement) => {
      const id = box.dataset.speakMsg;
      if (!id) return null;
      const msg = activeSession()?.messages.find((m) => m.id === id) as StudentMessage | undefined;
      return msg?.words?.length ? { audioKey: msg.audioKey, words: msg.words } : null;
    };
    const indexRange = (els: HTMLElement[]) => {
      const idx = els.map((el) => Number(el.dataset.w)).filter((n) => Number.isInteger(n));
      return idx.length ? { i0: Math.min(...idx), i1: Math.max(...idx) } : null;
    };
    const open = (box: HTMLElement, text: string, range: Range, els: HTMLElement[]) => {
      // The word highlight replaces the native selection, so a click and a drag look the same.
      window.getSelection()?.removeAllRanges();
      const r = range.getBoundingClientRect();
      const sw = studentWords(box);
      const span = indexRange(els.filter((el) => el.dataset.w !== undefined));
      const teacherId = box.dataset.speakTeacher!;
      const student = !!box.dataset.speakMsg;
      setCard({
        rect: { left: r.left, top: r.top, bottom: r.bottom, width: r.width },
        text,
        range,
        sentence: sentenceOf(box, text),
        teacherId,
        student,
        msgId: box.dataset.speakMsg,
        mine: sw && span ? { ...sw, ...span } : undefined,
      });
      if (!student) say(teacherId, text); // teacher text: hear it right away
    };

    const onUp = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current?.contains(target)) return;
      // Read the selection after the browser has finished updating it.
      setTimeout(() => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.rangeCount) {
          const range = sel.getRangeAt(0);
          const node = range.commonAncestorContainer;
          const box = (node instanceof HTMLElement ? node : node.parentElement)?.closest<HTMLElement>("[data-speak]");
          // Whole words only: a selection that cuts a word ("produc|tive") snaps out to the full words it touches.
          const touched = box ? Array.from(box.querySelectorAll<HTMLElement>("[data-word]")).filter((el) => range.intersectsNode(el) && !el.querySelector("[data-word]")) : [];
          if (box && touched.length) {
            const snapped = document.createRange();
            snapped.setStartBefore(touched[0]);
            snapped.setEndAfter(touched[touched.length - 1]);
            const text = clean(touched.map((el) => el.textContent ?? "").join(" ")).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, "");
            if (text) return open(box, text, snapped, touched);
          }
        }
        const word = target.closest<HTMLElement>("[data-word]");
        const box = target.closest<HTMLElement>("[data-speak]");
        // Correction chips open their own explanation popover.
        if (!word || !box || target.closest("button, [data-diff-seg]")) return setCard(null);
        const text = clean(word.textContent ?? "").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, "");
        if (!text) return setCard(null);
        const range = document.createRange();
        range.selectNodeContents(word);
        open(box, text, range, [word]);
      }, 0);
    };
    // Hover paints like a selection; not while dragging, where the native selection already shows.
    const onOver = (e: PointerEvent) => {
      const word = e.buttons ? null : (e.target as HTMLElement).closest?.<HTMLElement>("[data-speak] [data-word]");
      markWords("hover", word && !word.closest("[data-diff-seg]") ? word : null);
    };
    const onDown = () => markWords("hover", null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setCard(null);
    const onScroll = (e: Event) => !ref.current?.contains(e.target as Node) && setCard(null);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, []);

  // Keep the picked words highlighted while their card is open.
  useEffect(() => {
    if (!card) return;
    markWords("picked", card.range);
    return () => markWords("picked", null);
  }, [card]);

  // Load the details for the open card.
  useEffect(() => {
    setFix(null);
    if (!card) return;
    let live = true;
    setInfo(null);
    setFailed(false);
    fetchInfo(card.text, card.sentence).then(
      (i) => live && setInfo(i),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [card]);

  if (!card) return null;

  const myVoice = () => {
    const m = card.mine;
    if (!m) return;
    void usePlayer.getState().toggle(`mine:${m.audioKey}:${m.i0}-${m.i1}`, async () => {
      const clip = await myVoiceClip(m.audioKey, m.words, m.i0, m.i1);
      if (!clip) throw new Error("clip unavailable");
      return clip;
    });
  };

  // Only finished answers can be corrected (a re-check of a turn still being analysed would race it).
  const canFix = !!card.msgId && activeSession()?.messages.find((m) => m.id === card.msgId)?.status !== "pending";
  /**
   * Re-checks the answer with a note saying what was really said. The re-check marks the misheard words as
   * pronunciation (what it sounded like -> what was meant) with an explanation.
   */
  const sendFix = () => {
    const said = fix?.trim();
    if (!said || !card.msgId) return;
    usePlayer.getState().stop();
    void recheckTurn(card.msgId, { text: `Here I meant to say "${said}", but it was transcribed as "${card.text}".` });
    setCard(null);
  };

  // Above the word when there's room, otherwise below; always inside the viewport.
  const left = Math.min(Math.max(16, card.rect.left + card.rect.width / 2 - W / 2), window.innerWidth - W - 16);
  const above = card.rect.top > window.innerHeight / 2;
  const style = above ? { left, bottom: window.innerHeight - card.rect.top + 8 } : { left, top: card.rect.bottom + 8 };

  const Chips = ({ label, items }: { label: string; items: string[] }) =>
    items.length ? (
      <div>
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
        <div className="flex flex-wrap gap-1">
          {items.map((w) => (
            <button key={w} onClick={() => say(card.teacherId, w)} title={t("play.listen")} className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-zinc-200 transition hover:bg-white/10">
              {w}
            </button>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={t("word.details", { text: card.text })}
      style={{ ...style, width: W }}
      className="fixed z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-elevated p-4 shadow-2xl shadow-black/60"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-base font-semibold text-white">{card.text}</p>
          {info?.part_of_speech_pt && <p className="text-[11px] text-zinc-500">{info.part_of_speech_pt}</p>}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <button onClick={() => say(card.teacherId, card.text)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10">
          <Volume2 className="h-3.5 w-3.5" /> {card.student ? t("sidebar.voice") : t("play.listen")}
        </button>
        {card.mine && (
          <button onClick={myVoice} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10">
            <Mic className="h-3.5 w-3.5" /> {t("student.myVoice")}
          </button>
        )}
        {canFix && fix === null && (
          <button onClick={() => setFix(card.text)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-zinc-100 transition hover:bg-white/10">
            <Pencil className="h-3.5 w-3.5" /> {t("word.fix")}
          </button>
        )}
      </div>

      {fix !== null && (
        <div className="mt-2 flex items-center gap-1.5">
          <input
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            value={fix}
            onChange={(e) => setFix(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") sendFix();
              if (e.key === "Escape") {
                e.stopPropagation(); // close the correction, keep the card
                setFix(null);
              }
            }}
            placeholder={t("word.fixPlaceholder")}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-indigo-500"
          />
          <button onClick={sendFix} disabled={!fix.trim()} className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-30">
            {t("word.fixSend")}
          </button>
          <button onClick={() => setFix(null)} aria-label={t("common.cancel")} title={t("common.cancel")} className="rounded-lg bg-rose-600 p-1.5 text-white transition hover:bg-rose-500">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-3 space-y-3 border-t border-line pt-3 text-sm">
        {!info && !failed && (
          <p className="flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("word.loading")}
          </p>
        )}
        {failed && <p className="text-xs text-rose-300">{t("word.failed")}</p>}
        {info && (
          <>
            {info.meaning_pt && <p className="leading-relaxed text-zinc-200">{info.meaning_pt}</p>}
            <Chips label={t("word.synonyms")} items={info.synonyms} />
            <Chips label={t("word.antonyms")} items={info.antonyms} />
            {info.alternatives.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{t("word.alternatives")}</p>
                <ul className="space-y-1.5">
                  {info.alternatives.map((a) => (
                    <li key={a.text} className="text-xs">
                      <button onClick={() => say(card.teacherId, a.text)} className="font-medium text-indigo-200 hover:underline">
                        {a.text}
                      </button>
                      {a.note_pt && <span className="text-zinc-400"> · {a.note_pt}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {info.example_en && (
              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{t("word.example")}</p>
                <button onClick={() => say(card.teacherId, info.example_en)} className="text-left text-xs italic text-zinc-300 hover:text-white">
                  “{info.example_en}”
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
