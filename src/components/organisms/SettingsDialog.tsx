"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Mic, Volume2, X } from "lucide-react";
import { UI_LANGS, useT } from "@/i18n";
import { cn } from "@/lib/cn";
import { getTtsSource } from "@/lib/ttsClient";
import { useChat } from "@/store/chat";
import { usePlayer } from "@/store/player";
import { useDismiss } from "@/hooks/useDismiss";
import { Button } from "@/components/atoms/Button";
import { Hint } from "@/components/atoms/Hint";
import { IconButton } from "@/components/atoms/IconButton";
import { fieldClass } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { Select } from "@/components/atoms/Select";
import { Dialog } from "@/components/molecules/Dialog";
import { Field } from "@/components/molecules/Field";
import { useAnalyser } from "@/hooks/useAnalyser";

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

  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, close, { enabled: open, capture: true }); // capture: Esc closes this menu, not the whole dialog

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className={cn(fieldClass, "flex items-center gap-2.5 rounded-lg text-left transition")}
      >
        <Icon className="h-4 w-4 shrink-0 text-fg-subtle" />
        <span className="min-w-0 flex-1 truncate">{current?.label ?? t("settings.systemDefault")}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-fg-faint transition ${open ? "rotate-180" : ""}`} />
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
                  <Check className={`h-4 w-4 shrink-0 ${selected ? "text-accent-fg" : "invisible"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{d.label}</span>
                    {d.isDefault && <span className="block text-2xs text-accent-fg">{t("settings.systemDefault")}</span>}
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
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let live = true;
    void (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: micId ? { deviceId: { exact: micId } } : true }).catch(() => null);
      if (!stream) return;
      if (!live) return stream.getTracks().forEach((t) => t.stop()); // closed before the mic opened
      ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(an);
      setAnalyser(an);
    })();
    return () => {
      live = false;
      setAnalyser(null);
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      setLevel(0);
    };
  }, [active, micId]);
  useAnalyser(analyser, (an) => {
    const data = new Uint8Array(an.fftSize);
    an.getByteTimeDomainData(data);
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
    setLevel(Math.min(1, peak * 1.6));
  });
  return level;
}

/** App language, microphone and speaker. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { uiLang, setUiLang, micId, setMicId, speakerId, setSpeakerId, activeTeacher } = useChat();
  const { mics, speakers, named, refresh } = useDevices();
  const [testing, setTesting] = useState(false);
  const level = useMicLevel(testing, micId);
  const closeRef = useRef<HTMLButtonElement>(null);
  const canPickSpeaker = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

  const micDevices = toDevices(mics, (n) => t("settings.unnamedMic", { n }));
  const speakerDevices = toDevices(speakers, (n) => t("settings.unnamedSpeaker", { n }));

  const allow = async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null);
    s?.getTracks().forEach((tr) => tr.stop());
    await refresh();
  };

  return (
    <Dialog onClose={onClose} size="md" labelledBy="settings-title" initialFocus={closeRef}>
      <div className="mb-5 flex items-center justify-between">
        <h2 id="settings-title" className="text-base font-semibold">{t("settings.title")}</h2>
        <IconButton ref={closeRef} onClick={onClose} aria-label={t("settings.close")}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>

      <div className="space-y-5">
        <Field label={t("settings.language")} hint={t("settings.languageHint")}>
          <Select value={uiLang} onChange={(e) => setUiLang(e.target.value as typeof uiLang)}>
            {UI_LANGS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <Label>{t("settings.mic")}</Label>
          <DevicePicker icon={Mic} label={t("settings.mic")} devices={micDevices} value={micId} onChange={setMicId} />
          <div className="mt-2 flex items-center gap-3">
            {named ? (
              <Button variant="secondary" size="sm" pill onClick={() => setTesting((v) => !v)}>
                <Mic className="h-3.5 w-3.5" /> {testing ? t("settings.stopTest") : t("settings.testMic")}
              </Button>
            ) : (
              <Button variant="secondary" size="sm" pill onClick={allow}>
                <Mic className="h-3.5 w-3.5" /> {t("settings.allowMic")}
              </Button>
            )}
            {testing && (
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" role="meter" aria-valuenow={Math.round(level * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-correct transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
              </div>
            )}
          </div>
        </div>

        <div>
          <Label>{t("settings.speaker")}</Label>
          <DevicePicker icon={Volume2} label={t("settings.speaker")} devices={speakerDevices} value={speakerId} onChange={setSpeakerId} disabled={!canPickSpeaker} />
          {!canPickSpeaker && <Hint>{t("settings.speakerUnsupported")}</Hint>}
          <Button
            variant="secondary"
            size="sm"
            pill
            onClick={() => void usePlayer.getState().toggle("settings:test", () => getTtsSource(activeTeacher, t("settings.testPhrase")))}
            className="mt-2"
          >
            <Volume2 className="h-3.5 w-3.5" /> {t("settings.testSpeaker")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
