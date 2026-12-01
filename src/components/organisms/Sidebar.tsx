"use client";
import { Check, Plus, Settings2, X } from "lucide-react";
import Link from "next/link";
import { useT, type T } from "@/i18n";
import { usePlayer } from "@/store/player";
import { useChat, type StudentMessage } from "@/store/chat";
import { newConversation, openTeacher } from "@/lib/turn";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { Eyebrow } from "@/components/atoms/Eyebrow";
import { Hint } from "@/components/atoms/Hint";
import { IconButton } from "@/components/atoms/IconButton";
import { Scrim } from "@/components/atoms/Scrim";
import { TeacherRow } from "@/components/molecules/TeacherRow";

export function Sidebar() {
  const { activeTeacher, level, placement, setPlacementOpen, sidebarOpen, setSidebarOpen, kokoro, teachers, sessions, activeSessionId, openSession } = useChat();
  // History: newest activity first; only conversations where the student said something.
  const history = [...sessions].filter((x) => x.messages.some((m) => m.role === "student")).sort((a, b) => b.updatedAt - a.updatedAt);
  const t = useT();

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
      {sidebarOpen && (
        // z-30 stacking context: the mobile scrim sits under the drawer (z-40), not over it like a dialog's.
        <div className="fixed z-30 md:hidden">
          <Scrim onClick={() => setSidebarOpen(false)} />
        </div>
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-line bg-panel transition-transform md:static md:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <img src="/logo.svg" alt="Fluento" className="h-7 w-auto" />
          <IconButton className="md:hidden" onClick={() => setSidebarOpen(false)} aria-label={t("sidebar.closeMenu")}>
            <X className="h-5 w-5" />
          </IconButton>
        </div>

        <div className="px-3">
          <Button variant="secondary" onClick={fresh} className="w-full bg-elevated">
            <Plus className="h-4 w-4" /> {t("sidebar.newChat")}
          </Button>
        </div>

        <div className="flex items-center justify-between px-4 pb-2 pt-5">
          <Eyebrow>{t("sidebar.teachers")}</Eyebrow>
          <Link href="/teachers" className="inline-flex items-center gap-1 text-2xs text-fg-faint transition hover:text-fg">
            <Settings2 className="h-3.5 w-3.5" /> {t("sidebar.manage")}
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {teachers.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => choose(x.id)}
              className={cn(
                "flex w-full rounded-xl border p-3 text-left transition",
                x.id === activeTeacher ? "border-line bg-elevated" : "border-transparent hover:bg-white/5",
              )}
            >
              <TeacherRow teacher={x} subtitle={x.vibe} />
            </button>
          ))}

          {history.length > 0 && (
            <>
              <Eyebrow className="px-1 pb-1 pt-5">{t("sidebar.history")}</Eyebrow>
              {history.map((x) => {
                const tt = teachers.find((y) => y.id === x.teacherId);
                if (!tt) return null;
                const first = x.messages.find((m): m is StudentMessage => m.role === "student" && !!m.rawTranscript)?.rawTranscript;
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => reopen(x.id)}
                    aria-current={x.id === activeSessionId}
                    className={cn("flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition", x.id === activeSessionId ? "bg-elevated" : "hover:bg-white/5")}
                  >
                    <Avatar teacher={tt} size={24} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-fg">{first || t("sidebar.noAnswer")}</p>
                      <p className="text-3xs text-fg-faint">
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
          <Eyebrow className="mb-2">{t("sidebar.level")}</Eyebrow>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2">
            <div className="flex items-baseline gap-2">
              {placement && <span className="text-sm font-semibold text-accent-fg">{placement.cefr}</span>}
              <span className="text-xs text-fg-muted">{t(`level.${level}`)}</span>
            </div>
            <button
              type="button"
              onClick={() => { usePlayer.getState().stop(); setPlacementOpen(true); setSidebarOpen(false); }}
              className="text-2xs text-fg-faint transition hover:text-fg"
            >
              {placement ? t("sidebar.retakeTest") : t("sidebar.takeTest")}
            </button>
          </div>
          {/* Developer info: only when the app runs on this machine, never for students on the deployed site. */}
          {isLocalHost() && (
            <>
              <Eyebrow className="mb-2 mt-4">{t("sidebar.localModels")}</Eyebrow>
              <ul className="space-y-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-fg-muted">
                {(["kokoro", "whisper"] as const).map((id) => (
                  <li key={id} className="flex items-center gap-1.5">
                    {t(`voiceDl.${id}`)}
                    {(kokoro?.parts?.find((p) => p.id === id)?.downloaded ?? kokoro?.downloaded) && (
                      <Check className="h-3 w-3 text-correct" aria-label={t("sidebar.modelReady")} />
                    )}
                  </li>
                ))}
              </ul>
              <Hint>{t("sidebar.localModelsHint")}</Hint>
            </>
          )}
        </div>
      </aside>
    </>
  );
}

/** The app is open on this machine (npm run dev / docker:up), not the deployed site. */
const isLocalHost = () => typeof window !== "undefined" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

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
