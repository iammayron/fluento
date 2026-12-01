"use client";
import { useState } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import { ACCENTS, COUNTRIES, KOKORO_VOICES, TEACHER_COLORS, blankTeacher, validateTeacher, type Teacher } from "@/config/teachers";
import { tMaybe, useT, type Key } from "@/i18n";
import { base64ToBlob } from "@/lib/audioStore";
import { createTeacher, deleteTeacher, updateTeacher } from "@/lib/teachersClient";
import type { TtsPayload } from "@/lib/types";
import { useChat } from "@/store/chat";
import { usePlayer } from "@/store/player";
import type { AssistantPatch } from "@/lib/teacherAssistant";
import { Avatar } from "@/components/atoms/Avatar";
import { ConfirmDialog } from "@/components/molecules/ConfirmDialog";
import { TeacherAssistant } from "./TeacherAssistant";
import { PlayButton } from "@/components/atoms/PlayButton";

const input =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-indigo-500";

/** Settings-page section: title and description on the left, fields on the right (stacked on mobile). */
function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line py-8 first:pt-2 md:grid-cols-3 md:gap-8">
      <div>
        <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">{description}</p>
      </div>
      <div className="space-y-4 md:col-span-2">{children}</div>
    </section>
  );
}

function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-zinc-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-zinc-500">{hint}</span>}
    </label>
  );
}

/** Create (no `initial`) or edit a teacher. Rendered as a full page by /teachers/new and /teachers/[id]. */
export function TeacherForm({
  initial,
  onDone,
  assistantOpen = false,
  onAssistantClose,
}: {
  initial?: Teacher;
  onDone: () => void;
  assistantOpen?: boolean;
  onAssistantClose?: () => void;
}) {
  const tr = useT();
  /** kokoroVoiceLabel from the config, with the group ("EUA, feminina") translated. */
  const voiceLabel = (id: string) => `${id.charAt(3).toUpperCase()}${id.slice(4)} (${tr(`voiceGroup.${id.slice(0, 2)}` as Key)})`;
  // New teachers get a colour no one else uses (name colour in the chat, avatar without photo).
  const [t, setT] = useState<Teacher>(() => {
    if (initial) return initial;
    const used = new Set(useChat.getState().teachers.map((x) => x.avatarGradient));
    const c = TEACHER_COLORS.find((x) => !used.has(x.gradient)) ?? TEACHER_COLORS[0];
    return { ...blankTeacher(), avatarGradient: c.gradient, accentText: c.text };
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [appearance, setAppearance] = useState("");
  const [generating, setGenerating] = useState(false);
  const set = (patch: Partial<Teacher>) => setT((p) => ({ ...p, ...patch }));
  // A new teacher's voice is only a default until someone picks one, so the assistant must not treat it as chosen.
  const [voiceChosen, setVoiceChosen] = useState(!!initial);

  /** What the assistant sees as already filled. */
  const assistantDraft: AssistantPatch = {
    name: t.name,
    city: t.city,
    country: t.country,
    accent: t.accent,
    vibe: t.vibe,
    tagline: t.tagline,
    backstory: t.backstory,
    personality: t.personality,
    kokoro_voice: voiceChosen ? t.localVoice.kokoro : "",
    appearance,
  };
  /** Applies the assistant's field changes to the form (the user still reviews and saves). */
  const applyPatch = (p: AssistantPatch) => {
    setT((prev) => ({
      ...prev,
      name: p.name ?? prev.name,
      city: p.city ?? prev.city,
      country: p.country ?? prev.country,
      accent: p.accent ?? prev.accent,
      vibe: p.vibe ?? prev.vibe,
      tagline: p.tagline ?? prev.tagline,
      backstory: p.backstory ?? prev.backstory,
      personality: p.personality ?? prev.personality,
      localVoice: p.kokoro_voice ? { ...prev.localVoice, kokoro: p.kokoro_voice } : prev.localVoice,
    }));
    if (p.appearance) setAppearance(p.appearance);
    if (p.kokoro_voice) setVoiceChosen(true);
  };

  const generatePhoto = async () => {
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/avatars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...t, appearance }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ? tMaybe(body.error) : tr("form.photoFailed"));
      set({ avatarUrl: body.url });
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("form.photoFailed"));
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    const valid = validateTeacher(t, t.id);
    if (typeof valid === "string") return setError(tMaybe(valid));
    setSaving(true);
    setError("");
    try {
      if (initial) await updateTeacher(initial.id, valid);
      else await createTeacher(valid);
      usePlayer.getState().stop();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("form.saveError"));
      setSaving(false);
    }
  };

  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const lastOne = useChat((st) => st.teachers.length <= 1);
  const remove = async () => {
    if (!initial) return;
    setDeleting(true);
    try {
      usePlayer.getState().stop();
      await deleteTeacher(initial.id);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("form.deleteError"));
      setDeleting(false);
      setConfirming(false);
    }
  };

  const previewText = `Hi! I'm ${t.name || "your new teacher"}${t.city ? `, from ${t.city}` : ""}. It's really nice to meet you.`;
  const preview = async () => {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft: t, text: previewText.slice(0, 600), provider: "kokoro" }),
    });
    if (!res.ok) throw new Error("preview failed");
    const p = (await res.json()) as TtsPayload;
    return { kind: "url" as const, url: URL.createObjectURL(base64ToBlob(p.audioBase64, p.mimeType)) };
  };

  return (
    // With the assistant drawer open, leave room to scroll every field above it.
    <div className={assistantOpen ? "pb-[calc(min(60vh,520px)+5rem)]" : "pb-24"}>
      <Section title={tr("form.identity")} description={tr("form.identityDesc")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tr("form.name")}>
            <input className={input} value={t.name} onChange={(e) => set({ name: e.target.value })} placeholder="Liam" />
          </Field>
          <Field label={tr("form.accent")} hint={tr("form.accentHint")}>
            <select className={input} value={t.accent} onChange={(e) => set({ accent: e.target.value })}>
              <option value="" disabled>
                {tr("form.choose")}
              </option>
              {ACCENTS.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.code} · {tr(`accent.${a.code}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("form.city")}>
            <input className={input} value={t.city} onChange={(e) => set({ city: e.target.value })} placeholder="Vancouver" />
          </Field>
          <Field label={tr("form.country")}>
            <select className={input} value={t.country} onChange={(e) => set({ country: e.target.value })}>
              <option value="" disabled>
                {tr("form.choose")}
              </option>
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {tr(`country.${c.value}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tr("form.vibe")} hint={tr("form.vibeHint")}>
            <input className={input} value={t.vibe} onChange={(e) => set({ vibe: e.target.value })} />
          </Field>
          <Field label={tr("form.tagline")}>
            <input className={input} value={t.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="Kayak guide in Vancouver" />
          </Field>
        </div>
      </Section>

      <Section title={tr("form.personalitySection")} description={tr("form.personalityDesc")}>
        <Field label={tr("form.backstory")} hint={tr("form.backstoryHint")}>
          <textarea className={`${input} min-h-24`} value={t.backstory} onChange={(e) => set({ backstory: e.target.value })} />
        </Field>
        <Field label={tr("form.personality")} hint={tr("form.personalityHint")}>
          <textarea className={`${input} min-h-32`} value={t.personality} onChange={(e) => set({ personality: e.target.value })} />
        </Field>
      </Section>

      <Section title={tr("form.voice")} description={tr("form.voiceDesc")}>
        <Field label={tr("form.voiceKokoro")}>
          <div className="flex items-center gap-2">
            <select
              className={input}
              value={t.localVoice.kokoro}
              onChange={(e) => {
                set({ localVoice: { ...t.localVoice, kokoro: e.target.value } });
                setVoiceChosen(true);
              }}
            >
              {KOKORO_VOICES.map((v) => (
                <option key={v} value={v}>
                  {voiceLabel(v)}
                </option>
              ))}
            </select>
            <PlayButton audioId={`preview:${t.localVoice.kokoro}:${previewText}`} label={tr("play.listen")} resolveUrl={preview} />
          </div>
        </Field>
      </Section>

      <Section title={tr("form.appearance")} description={tr("form.appearanceDesc")}>
        <div className="flex items-start gap-4">
          <Avatar teacher={{ ...t, name: t.name || "?" }} size={88} />
          <div className="min-w-0 flex-1 space-y-2">
            <input className={input} value={appearance} onChange={(e) => setAppearance(e.target.value)} placeholder={tr("form.appearancePlaceholder")} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={generatePhoto}
                disabled={generating}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-zinc-200 transition hover:bg-white/5 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" /> {generating ? tr("form.generating") : t.avatarUrl ? tr("form.regenPhoto") : tr("form.genPhoto")}
              </button>
              {t.avatarUrl && (
                <button type="button" onClick={() => set({ avatarUrl: undefined })} className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 transition hover:bg-white/5">
                  {tr("form.removePhoto")}
                </button>
              )}
            </div>
          </div>
        </div>
      </Section>

      {confirming && initial && (
        <ConfirmDialog
          title={tr("form.deleteTitle", { name: initial.name })}
          message={tr("form.deleteMsg", { name: initial.name })}
          confirmLabel={tr("form.delete")}
          busy={deleting}
          onCancel={() => setConfirming(false)}
          onConfirm={remove}
        />
      )}

      {assistantOpen && (
        <TeacherAssistant
          draft={assistantDraft}
          editingName={initial?.name}
          hasPhoto={!!t.avatarUrl}
          generating={generating}
          saving={saving}
          onPatch={applyPatch}
          onGeneratePhoto={generatePhoto}
          onSave={save}
          onClose={() => onAssistantClose?.()}
        />
      )}

      {/* Sticky save bar: always reachable on a long form. The assistant drawer sits right above it. */}
      <div className="fixed inset-x-0 bottom-0 z-20 h-16 border-t border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-end gap-3 px-4 sm:px-8">
          {initial && (
            <button
              onClick={() => setConfirming(true)}
              disabled={lastOne}
              title={lastOne ? tr("form.keepOne") : undefined}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-30"
            >
              <Trash2 className="h-4 w-4" /> {tr("form.deleteTeacher")}
            </button>
          )}
          <p className="mr-auto text-sm text-rose-300">{error}</p>
          <button onClick={onDone} className="rounded-lg border border-line px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/5">
            {tr("common.cancel")}
          </button>
          <button onClick={save} disabled={saving} className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50">
            {saving ? tr("form.saving") : initial ? tr("form.saveChanges") : tr("form.create")}
          </button>
        </div>
      </div>
    </div>
  );
}
