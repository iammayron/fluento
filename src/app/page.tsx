"use client";
import { useEffect } from "react";
import { AudioRecorder } from "@/components/AudioRecorder";
import { ChatHeader } from "@/components/ChatHeader";
import { ChatStream } from "@/components/ChatStream";
import { PlacementTest } from "@/components/PlacementTest";
import { Sidebar } from "@/components/Sidebar";
import { VoiceDownloadDialog } from "@/components/VoiceDownloadDialog";
import { WordSpeaker } from "@/components/WordSpeaker";
import { newConversation, openTeacher, submitTurn } from "@/lib/turn";
import { loadTeachers } from "@/lib/teachersClient";
import { initKokoro } from "@/lib/ttsClient";
import { activeSession, useChat } from "@/store/chat";

export default function Home() {
  const sessionId = useChat((s) => s.activeSessionId);
  // The mic waits for the teacher's answer only; corrections can finish while the student replies.
  const busy = useChat((s) => !!s.sessions.find((x) => x.id === s.activeSessionId)?.messages.some((m) => m.role === "teacher" && m.status === "pending"));
  const ready = useChat((s) => s.teachers.length > 0);
  const placementOpen = useChat((s) => s.placementOpen);

  useEffect(() => {
    const kokoroReady = initKokoro(); // checks the server right away; opens the download dialog if the model isn't on disk
    void (async () => {
      const [cloud] = await Promise.all([
        fetch("/api/config").then((r) => r.json()).then((j) => !!j.cloudTts).catch(() => false),
        loadTeachers(),
      ]);
      const st = useChat.getState();
      st.setCloudAvailable(cloud);
      // Kokoro only for now: Cloud is "coming soon" (also migrates the old "browser" provider).
      if (st.ttsProvider !== "kokoro") st.setTtsProvider("kokoro");
      // The saved teacher may have been deleted.
      if (!st.teachers.some((t) => t.id === st.activeTeacher)) useChat.setState({ activeTeacher: st.teachers[0].id });
      // First visit: the placement test sets the level; the conversation starts after it.
      if (!st.placement) st.setPlacementOpen(true);
      // Back on the chat: keep the open conversation (if its teacher still exists), else the teacher's latest.
      else if (!activeSession()) openTeacher(useChat.getState().activeTeacher);
    })();
  }, []);

  return (
    <div className="flex h-dvh bg-surface">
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
