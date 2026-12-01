"use client";
import { useState } from "react";
import { Check, Plus, Settings, Settings2, X } from "lucide-react";
import Link from "next/link";
import { useT, type T } from "@/i18n";
import { usePlayer } from "@/store/player";
import { useChat, type StudentMessage } from "@/store/chat";
import { newConversation, openTeacher } from "@/lib/turn";
import { Avatar } from "@/components/atoms/Avatar";
import { SettingsDialog } from "./SettingsDialog";

export function Sidebar() {
  const { activeTeacher, level, placement, setPlacementOpen, sidebarOpen, setSidebarOpen, ttsProvider, setTtsProvider, kokoro, teachers, sessions, activeSessionId, openSession } = useChat();
  // History: newest activity first; only conversations where the student said something.
  const history = [...sessions].filter((x) => x.messages.some((m) => m.role === "student")).sort((a, b) => b.updatedAt - a.updatedAt);
  const t = useT();
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Cloud TTS is not offered yet: shown as "coming soon" whatever the server has configured.
  const providers = [
    { id: "kokoro" as const, label: "Kokoro", soon: false },
    { id: "cloud" as const, label: "Cloud", soon: true },
  ];

  const choose = (id: typeof activeTeacher) => {
    usePlayer.getState().stop();
    openTeacher(id);
  };
  const fresh = () => {
    usePlayer.getState().stop();
    void newConversation(activeTeacher);
  };
  const reopen = (id: string) => {
    usePlayer.getState().stop();
    openSession(id);
  };

  return (
    <>
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-panel transition-transform md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <span className="text-sm font-semibold tracking-tight">Fluento</span>
          <button className="md:hidden text-zinc-400" onClick={() => setSidebarOpen(false)} aria-label={t("sidebar.closeMenu")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-3">
          <button onClick={fresh} className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-elevated py-2 text-sm text-zinc-200 transition hover:bg-white/5">
            <Plus className="h-4 w-4" /> {t("sidebar.newChat")}
          </button>
        </div>

        <div className="flex items-center justify-between px-4 pb-2 pt-5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">{t("sidebar.teachers")}</p>
          <Link href="/teachers" className="inline-flex items-center gap-1 text-[11px] text-zinc-500 transition hover:text-zinc-200">
            <Settings2 className="h-3.5 w-3.5" /> {t("sidebar.manage")}
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {teachers.map((t) => {
            const active = t.id === activeTeacher;
            return (
              <button
                key={t.id}
                onClick={() => choose(t.id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                  active ? "border-line bg-elevated" : "border-transparent hover:bg-white/5"
                }`}
              >
                <Avatar teacher={t} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{t.name}</span>
                    <span className="rounded bg-white/10 px-1.5 py-px text-[10px] font-semibold text-zinc-300">{t.accent}</span>
                  </div>
                  <p className="truncate text-xs text-zinc-500">{t.vibe}</p>
                </div>
              </button>
            );
          })}

          {history.length > 0 && (
            <>
              <p className="px-1 pb-1 pt-5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">{t("sidebar.history")}</p>
              {history.map((x) => {
                const tt = teachers.find((y) => y.id === x.teacherId);
                if (!tt) return null;
                const first = x.messages.find((m): m is StudentMessage => m.role === "student" && !!m.rawTranscript)?.rawTranscript;
                return (
                  <button
                    key={x.id}
                    onClick={() => reopen(x.id)}
                    aria-current={x.id === activeSessionId}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition ${x.id === activeSessionId ? "bg-elevated" : "hover:bg-white/5"}`}
                  >
                    <Avatar teacher={tt} size={24} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-zinc-200">{first || t("sidebar.noAnswer")}</p>
                      <p className="text-[10px] text-zinc-500">
                        {tt.name} · {when(x.updatedAt, t)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </>
          )}
        </nav>

        <div className="border-t border-line p-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-zinc-500">{t("sidebar.level")}</p>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2">
            <div className="flex items-baseline gap-2">
              {placement && <span className="text-sm font-semibold text-indigo-300">{placement.cefr}</span>}
              <span className="text-xs text-zinc-300">{t(`level.${level}`)}</span>
            </div>
            <button
              onClick={() => { usePlayer.getState().stop(); setPlacementOpen(true); setSidebarOpen(false); }}
              className="text-[11px] text-zinc-500 transition hover:text-zinc-200"
            >
              {placement ? t("sidebar.retakeTest") : t("sidebar.takeTest")}
            </button>
          </div>
          <p className="mb-2 mt-4 text-[11px] font-medium uppercase tracking-wide text-zinc-500">{t("sidebar.voice")}</p>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-surface p-1">
            {providers.map((p) => (
              <button
                key={p.id}
                disabled={p.soon}
                title={p.soon ? t("sidebar.comingSoon") : undefined}
                onClick={() => { usePlayer.getState().stop(); setTtsProvider(p.id); }}
                className={`relative rounded-md py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed ${ttsProvider === p.id ? "bg-accent text-white" : "text-zinc-400 hover:text-zinc-200"}`}
              >
                <span className={`inline-flex items-center justify-center gap-1 ${p.soon ? "opacity-60" : ""}`}>
                  {p.label}
                  {p.id === "kokoro" && kokoro?.downloaded && <Check className="h-3 w-3 text-correct" aria-label={t("sidebar.modelReady")} />}
                </span>
                {p.soon && (
                  <span className="pointer-events-none absolute -right-1.5 -top-2.5 whitespace-nowrap rounded-full border border-line bg-zinc-800 px-1.5 py-px text-[8px] font-semibold uppercase tracking-wide text-zinc-300 shadow">
                    {t("sidebar.comingSoon")}
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-snug text-zinc-600">
            {t("sidebar.kokoroHint")}
          </p>
          <button
            onClick={() => setSettingsOpen(true)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-line py-2 text-xs text-zinc-300 transition hover:bg-white/5"
          >
            <Settings className="h-3.5 w-3.5" /> {t("sidebar.settings")}
          </button>
        </div>
      </aside>
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

/** "hoje 14:32", "ontem 09:10", or "12/11 18:05" (in the app language). */
function when(ts: number, t: T): string {
  const locale = t("locale");
  const d = new Date(ts);
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const day = new Date(d).setHours(0, 0, 0, 0);
  const today = new Date().setHours(0, 0, 0, 0);
  if (day === today) return t("time.today", { time });
  if (day === today - 86_400_000) return t("time.yesterday", { time });
  return `${d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit" })} ${time}`;
}
