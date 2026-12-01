"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Mic, Volume2, X } from "lucide-react";
import { UI_LANGS, useT } from "@/i18n";
import { getTtsSource } from "@/lib/ttsClient";
import { useChat } from "@/store/chat";
import { usePlayer } from "@/store/player";

/** A real device; `id: ""` marks the system default (choosing it follows the OS default). */
type Device = { id: string; label: string; isDefault: boolean };

/** "Default - fifine SC3 (3142:0c33)" -> "fifine SC3": no "Default -" prefix, no USB vendor:product id. */
const cleanLabel = (l: string) => l.replace(/^(Default|Padrão)\s*-\s*/i, "").replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "").trim();

/**
 * Audio inputs/outputs. "" = system default, shown first with the default device's name.
 * Chrome lists a "default" (and on Windows "communications") pseudo-device; other browsers list the default first.
 * Names are empty until the site has microphone permission.
 */
function useDevices() {
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [speakers, setSpeakers] = useState<MediaDeviceInfo[]>([]);
  const refresh = useCallback(async () => {
    const all = await navigator.mediaDevices?.enumerateDevices().catch(() => []) ?? [];
    setMics(all.filter((d) => d.kind === "audioinput"));
    setSpeakers(all.filter((d) => d.kind === "audiooutput"));
  }, []);
  useEffect(() => {
    void refresh();
    navigator.mediaDevices?.addEventListener("devicechange", refresh);
    return () => navigator.mediaDevices?.removeEventListener("devicechange", refresh);
  }, [refresh]);
  const named = mics.some((d) => d.label);
  return { mics, speakers, named, refresh };
}

/**
 * Each real device once, Google Meet style. The system default is identified by Chrome's "default"
 * pseudo-device (same groupId / name) or, in other browsers, by being listed first.
 */
function toDevices(list: MediaDeviceInfo[], unnamed: (n: number) => string): Device[] {
  const pseudo = new Set(["default", "communications"]);
  const real = list.filter((d) => d.deviceId && !pseudo.has(d.deviceId));
  const def = list.find((d) => d.deviceId === "default");
  const defaultId =
    (def && (real.find((d) => d.groupId === def.groupId) ?? real.find((d) => cleanLabel(d.label) === cleanLabel(def.label)))?.deviceId) ?? real[0]?.deviceId;
  return real.map((d, i) => ({ id: d.deviceId, label: cleanLabel(d.label) || unnamed(i + 1), isDefault: d.deviceId === defaultId }));
}

/** Meet-style device menu: name + "System default" subtitle, check on the current one. */
function DevicePicker({
  icon: Icon,
  devices,
  value,
  onChange,
  disabled,
  label,
}: {
  icon: typeof Mic;
  devices: Device[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  label: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // "" (follow the system) shows as the default device; a pinned device that was unplugged falls back too.
  const current = devices.find((d) => (value ? d.id === value : d.isDefault)) ?? devices.find((d) => d.isDefault);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // close this menu, not the whole dialog
      setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className="flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-left text-sm text-zinc-100 outline-none transition focus-visible:border-indigo-500 disabled:opacity-50"
      >
        <Icon className="h-4 w-4 shrink-0 text-zinc-400" />
        <span className="min-w-0 flex-1 truncate">{current?.label ?? t("settings.systemDefault")}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-zinc-500 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-elevated py-1 shadow-2xl shadow-black/60">
          {devices.map((d) => {
            const selected = d.id === current?.id;
            return (
              <li key={d.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(d.isDefault ? "" : d.id); // the default device = follow the system default
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-white/5 ${selected ? "bg-white/5" : ""}`}
                >
                  <Check className={`h-4 w-4 shrink-0 ${selected ? "text-indigo-300" : "invisible"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-zinc-100">{d.label}</span>
                    {d.isDefault && <span className="block text-[11px] text-indigo-300">{t("settings.systemDefault")}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Live input level while testing the mic (0..1). */
function useMicLevel(active: boolean, micId: string) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    void (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: micId ? { deviceId: { exact: micId } } : true }).catch(() => null);
      if (!stream) return;
      ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      const data = new Uint8Array(an.fftSize);
      const tick = () => {
        an.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
        setLevel(Math.min(1, peak * 1.6));
        raf = requestAnimationFrame(tick);
      };
      tick();
    })();
    return () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      setLevel(0);
    };
  }, [active, micId]);
  return level;
}

const select = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-zinc-100 outline-none focus:border-indigo-500";

/** App language, microphone and speaker. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { uiLang, setUiLang, micId, setMicId, speakerId, setSpeakerId, activeTeacher } = useChat();
  const { mics, speakers, named, refresh } = useDevices();
  const [testing, setTesting] = useState(false);
  const level = useMicLevel(testing, micId);
  const closeRef = useRef<HTMLButtonElement>(null);
  const canPickSpeaker = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

  useEffect(() => {
    closeRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const micDevices = toDevices(mics, (n) => t("settings.unnamedMic", { n }));
  const speakerDevices = toDevices(speakers, (n) => t("settings.unnamedSpeaker", { n }));

  const allow = async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    s?.getTracks().forEach((tr) => tr.stop());
    await refresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-line bg-elevated p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="settings-title" className="text-base font-semibold">{t("settings.title")}</h2>
          <button ref={closeRef} onClick={onClose} aria-label={t("settings.close")} className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-300">{t("settings.language")}</span>
            <select className={select} value={uiLang} onChange={(e) => setUiLang(e.target.value as typeof uiLang)}>
              {UI_LANGS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] leading-snug text-zinc-500">{t("settings.languageHint")}</span>
          </label>

          <div>
            <span className="mb-1 block text-xs font-medium text-zinc-300">{t("settings.mic")}</span>
            <DevicePicker icon={Mic} label={t("settings.mic")} devices={micDevices} value={micId} onChange={setMicId} />
            <div className="mt-2 flex items-center gap-3">
              {named ? (
                <button onClick={() => setTesting((v) => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-zinc-200 transition hover:bg-white/5">
                  <Mic className="h-3.5 w-3.5" /> {testing ? t("settings.stopTest") : t("settings.testMic")}
                </button>
              ) : (
                <button onClick={allow} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-zinc-200 transition hover:bg-white/5">
                  <Mic className="h-3.5 w-3.5" /> {t("settings.allowMic")}
                </button>
              )}
              {testing && (
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" role="meter" aria-valuenow={Math.round(level * 100)} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
                </div>
              )}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium text-zinc-300">{t("settings.speaker")}</span>
            <DevicePicker icon={Volume2} label={t("settings.speaker")} devices={speakerDevices} value={speakerId} onChange={setSpeakerId} disabled={!canPickSpeaker} />
            {!canPickSpeaker && <p className="mt-1 text-[11px] text-zinc-500">{t("settings.speakerUnsupported")}</p>}
            <button
              onClick={() => void usePlayer.getState().toggle("settings:test", () => getTtsSource(activeTeacher, t("settings.testPhrase")))}
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-zinc-200 transition hover:bg-white/5"
            >
              <Volume2 className="h-3.5 w-3.5" /> {t("settings.testSpeaker")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
