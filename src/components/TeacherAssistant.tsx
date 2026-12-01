"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Save, Send, Sparkles, X } from "lucide-react";
import type { AssistantLang, AssistantPatch } from "@/lib/teacherAssistant";
import { useT } from "@/i18n";

type Msg = { role: "assistant" | "user"; text: string; changed?: (keyof AssistantPatch)[] };

const LANG_KEY = "fala-ai-assistant-lang";
const FIELD_LABELS: Record<AssistantLang, Record<keyof AssistantPatch, string>> = {
  pt: {
    name: "nome", city: "cidade", country: "país", accent: "sotaque", vibe: "estilo", tagline: "profissão",
    backstory: "história", personality: "personalidade", kokoro_voice: "voz", appearance: "aparência da foto",
  },
  en: {
    name: "name", city: "city", country: "country", accent: "accent", vibe: "style", tagline: "role",
    backstory: "backstory", personality: "personality", kokoro_voice: "voice", appearance: "photo description",
  },
};
const T = {
  pt: {
    title: (editing: boolean) => (editing ? "Editar com IA" : "Criar com IA"),
    createIntro: "Oi! Vou te ajudar a criar um professor. Me conta, do seu jeito: quem você imagina? Por exemplo: “uma surfista australiana bem-humorada” ou “um professor britânico sério que ama livros”.",
    editIntro: (n: string) => `Oi! O que você quer mudar em ${n}? Pode ser o jeito de falar, a história, os interesses, a voz…`,
    updated: "Atualizado",
    placeholder: "Responda em português ou inglês…",
    hint: "Enter envia · Shift+Enter quebra linha",
    photo: "Gerar foto",
    save: "Salvar professor",
    retry: "Tentar de novo",
    thinking: "Pensando…",
  },
  en: {
    title: (editing: boolean) => (editing ? "Edit with AI" : "Create with AI"),
    createIntro: "Hi! I'll help you create a teacher. Tell me in your own words: who do you imagine? For example: “a funny Australian surfer” or “a serious British teacher who loves books”.",
    editIntro: (n: string) => `Hi! What would you like to change about ${n}? Their way of speaking, backstory, interests, voice…`,
    updated: "Updated",
    placeholder: "Answer in English or Portuguese…",
    hint: "Enter to send · Shift+Enter for a new line",
    photo: "Generate photo",
    save: "Save teacher",
    retry: "Try again",
    thinking: "Thinking…",
  },
};

function savedLang(): AssistantLang | null {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === "pt" || v === "en" ? v : null;
  } catch {
    return null;
  }
}

/**
 * Chatbot that fills the teacher form: one open question at a time, free answers in PT or EN.
 * Each reply returns field changes, applied live to the form (`onPatch`); the user reviews and saves.
 */
export function TeacherAssistant(props: {
  draft: AssistantPatch;
  editingName?: string;
  hasPhoto: boolean;
  generating: boolean;
  saving: boolean;
  onPatch: (p: AssistantPatch) => void;
  onGeneratePhoto: () => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const [lang, setLang] = useState<AssistantLang | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const t = T[lang ?? "pt"];
  const tr = useT();

  useEffect(() => {
    setLang(savedLang()); // after mount: localStorage isn't available during SSR
  }, []);
  useEffect(() => {
    if (lang && messages.length === 0) setMessages([{ role: "assistant", text: props.editingName ? T[lang].editIntro(props.editingName) : T[lang].createIntro }]);
  }, [lang, messages.length, props.editingName]);
  // Braces matter: scrollIntoView returns a Promise in current Chrome, and an effect must not return one.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy, error]);

  const chooseLang = (l: AssistantLang) => {
    setLang(l);
    setMessages([]); // the greeting is re-written in the new language (only possible before the first answer)
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  };

  const request = async (history: Msg[]) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/teachers/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, messages: history.map(({ role, text }) => ({ role, text })), draft: props.draft }),
        signal: AbortSignal.timeout(45_000),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error);
      const patch = (body.patch ?? {}) as AssistantPatch;
      props.onPatch(patch);
      setReady(!!body.ready);
      setMessages([...history, { role: "assistant", text: body.reply, changed: Object.keys(patch) as (keyof AssistantPatch)[] }]);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : lang === "en" ? "The assistant didn't answer." : "O assistente não respondeu.");
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    const text = input.trim();
    if (!text || busy) return;
    const history = [...messages, { role: "user" as const, text }];
    setMessages(history);
    setInput("");
    void request(history);
  };

  return (
    // Bottom drawer, sitting just above the form's save bar (h-16), so the form stays visible above it.
    <aside
      className="fixed inset-x-0 bottom-16 z-30 mx-auto flex h-[min(60vh,520px)] max-w-3xl flex-col rounded-t-2xl border border-b-0 border-line bg-panel shadow-[0_-20px_60px_-15px_rgba(0,0,0,0.7)] sm:inset-x-4"
      aria-label={t.title(!!props.editingName)}
    >
      <div className="flex justify-center pt-2" aria-hidden>
        <span className="h-1 w-10 rounded-full bg-white/15" />
      </div>
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-4">
        <Sparkles className="h-4 w-4 text-indigo-300" aria-hidden />
        <span className="text-sm font-semibold">{t.title(!!props.editingName)}</span>
        {/* Language can change only before the first answer: switching mid-conversation would mix languages. */}
        {lang && !messages.some((m) => m.role === "user") && (
          <div role="group" aria-label={tr("assistant.chatLang")} className="ml-auto flex rounded-full border border-line p-0.5">
            {(["pt", "en"] as const).map((l) => (
              <button
                key={l}
                onClick={() => chooseLang(l)}
                aria-pressed={lang === l}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase transition ${lang === l ? "bg-accent text-white" : "text-zinc-400 hover:text-zinc-200"}`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
        <button onClick={props.onClose} aria-label={tr("assistant.close")} className={`${lang && !messages.some((m) => m.role === "user") ? "" : "ml-auto"} rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100`}>
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {!lang && (
          <div className="rounded-2xl border border-line bg-elevated p-4 text-center">
            <p className="text-sm text-zinc-200">Em que idioma você quer conversar?</p>
            <p className="mt-0.5 text-xs text-zinc-500">Which language do you want to chat in?</p>
            <div className="mt-3 flex justify-center gap-2">
              <button onClick={() => chooseLang("pt")} className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-500">
                Português
              </button>
              <button onClick={() => chooseLang("en")} className="rounded-full border border-line px-4 py-1.5 text-sm text-zinc-200 transition hover:bg-white/5">
                English
              </button>
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
            <div
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                m.role === "user" ? "rounded-br-md bg-accent text-white" : "rounded-tl-md border border-line bg-elevated text-zinc-200"
              }`}
            >
              {m.text}
              {m.changed && m.changed.length > 0 && (
                <p className="mt-2 border-t border-line pt-1.5 text-[11px] text-emerald-300">
                  {t.updated}: {m.changed.map((k) => FIELD_LABELS[lang ?? "pt"][k]).join(", ")}
                </p>
              )}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t.thinking}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 text-xs text-rose-300">
            {error}
            <button onClick={() => void request(messages)} className="rounded-full border border-rose-400/40 px-2.5 py-0.5 text-rose-200 hover:bg-rose-500/10">
              {t.retry}
            </button>
          </div>
        )}

        {ready && !busy && (
          <div className="flex flex-wrap gap-2 pt-1">
            {!props.hasPhoto && (
              <button
                onClick={props.onGeneratePhoto}
                disabled={props.generating}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs text-zinc-200 transition hover:bg-white/5 disabled:opacity-50"
              >
                {props.generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />} {t.photo}
              </button>
            )}
            <button
              onClick={props.onSave}
              disabled={props.saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> {t.save}
            </button>
          </div>
        )}
        <div ref={bottom} />
      </div>

      {lang && (
        <div className="shrink-0 border-t border-line p-3">
          <div className="flex items-end gap-2">
            <textarea
              autoFocus
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={t.placeholder}
              className="min-h-11 flex-1 resize-none rounded-xl border border-line bg-surface px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-indigo-500"
            />
            <button onClick={send} disabled={busy || !input.trim()} aria-label={tr("assistant.send")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-white transition hover:bg-indigo-500 disabled:opacity-30">
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 hidden text-[10px] text-zinc-600 sm:block">{t.hint}</p>
        </div>
      )}
    </aside>
  );
}
