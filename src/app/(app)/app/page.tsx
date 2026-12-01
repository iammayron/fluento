"use client";
import { useEffect, useState } from "react";
import { AudioRecorder } from "@/components/organisms/AudioRecorder";
import { ChatHeader } from "@/components/organisms/ChatHeader";
import { ChatStream } from "@/components/organisms/ChatStream";
import { PlacementTest } from "@/components/organisms/PlacementTest";
import { Sidebar } from "@/components/organisms/Sidebar";
import { VoiceDownloadDialog } from "@/components/organisms/VoiceDownloadDialog";
import { WordSpeaker } from "@/components/organisms/WordSpeaker";
import { newConversation, openTeacher, submitTurn } from "@/lib/turn";
import { Spinner } from "@/components/atoms/Spinner";
import { initKokoro } from "@/lib/ttsClient";
import { useT } from "@/i18n";
import { activeSession, useChat } from "@/store/chat";

export default function Home() {
  const sessionId = useChat((s) => s.activeSessionId);
  // The mic waits for the teacher's answer only; corrections can finish while the student replies.
  const busy = useChat((s) => !!s.sessions.find((x) => x.id === s.activeSessionId)?.messages.some((m) => m.role === "teacher" && m.status === "pending"));
  // Everything below reads the user's saved state, so nothing renders before hydrate() loaded it.
  const ready = useChat((s) => s.hydrated);
  const placementOpen = useChat((s) => s.placementOpen);
  const [failed, setFailed] = useState(false);
  const tr = useT();

  useEffect(() => {
    void initKokoro(); // checks the server right away; opens the download dialog if the model isn't on disk
    void (async () => {
      try {
        await useChat.getState().hydrate();
      } catch (e) {
        console.error("[state]", e);
        return setFailed(true);
      }
      const st = useChat.getState();
      // The saved teacher may have been deleted.
      if (!st.teachers.some((t) => t.id === st.activeTeacher)) st.setTeacher(st.teachers[0].id);
      // First visit: the placement test sets the level; the conversation starts after it.
      if (!st.placement) st.setPlacementOpen(true);
      // Back on the chat: keep the open conversation (if its teacher still exists), else the teacher's latest.
      else if (!activeSession()) openTeacher(useChat.getState().activeTeacher);
    })();
  }, []);

  return (
    <div className="flex h-dvh bg-surface">
      {!ready && (
        <div className="flex flex-1 items-center justify-center text-sm text-fg-subtle">
          {failed ? <p className="text-error">{tr("data.loadError")}</p> : <Spinner className="h-5 w-5" />}
        </div>
      )}
      {ready && (
        <>
          <Sidebar />
          <main className="relative flex min-w-0 flex-1 flex-col">
            <ChatHeader />
            <ChatStream key={sessionId ?? "none"} />
            {/* Hidden during the placement test, which has its own recorder (one Space press = one recording). */}
            {!placementOpen && <AudioRecorder disabled={busy} onSend={submitTurn} />}
          </main>
        </>
      )}
      {ready && placementOpen && <PlacementTest onDone={() => !activeSession() && void newConversation(useChat.getState().activeTeacher)} />}
      <VoiceDownloadDialog />
      <WordSpeaker />
    </div>
  );
}
