"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useActiveSession, type Message } from "@/store/chat";
import { StudentBubble } from "./StudentBubble";
import { TeacherBubble } from "./TeacherBubble";

const EMPTY: Message[] = [];
/** Within this distance of the bottom counts as "reading the latest message". */
const STICKY_PX = 120;

export function ChatStream() {
  const session = useActiveSession();
  const teacherId = session?.teacherId ?? "";
  const messages = session?.messages ?? EMPTY;
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const autoScrollAt = useRef(0);

  const toBottom = (behavior: ScrollBehavior) => {
    const el = scroller.current;
    if (!el) return;
    autoScrollAt.current = Date.now();
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  // Opening a conversation: start at the last message, no animation.
  useLayoutEffect(() => toBottom("auto"), []);

  // A new message (the student's or the teacher's) always brings the view down.
  useEffect(() => {
    atBottom.current = true;
    toBottom("smooth");
  }, [messages.length]);

  // Content that grows in place (reply text, live transcript, corrections, a translation) keeps the view
  // pinned to the bottom, unless the student scrolled up to reread something.
  useEffect(() => {
    const el = content.current;
    if (!el) return;
    const ro = new ResizeObserver(() => atBottom.current && toBottom("smooth"));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={scroller}
      onScroll={(e) => {
        // Our own smooth scroll passes through "not at the bottom" positions: only the student's scrolling counts.
        if (Date.now() - autoScrollAt.current < 700) return;
        const el = e.currentTarget;
        atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICKY_PX;
      }}
      className="flex-1 overflow-y-auto"
    >
      {/* pb-44 leaves room for the floating recorder, so the last message is never hidden behind it. */}
      <div ref={content} className="mx-auto flex max-w-[768px] flex-col gap-5 px-4 pb-44 pt-6">
        {messages.map((m) =>
          m.role === "teacher" ? (
            m.status === "error" ? null : <TeacherBubble key={m.id} msg={m} teacherId={teacherId} />
          ) : (
            <StudentBubble key={m.id} msg={m} teacherId={teacherId} />
          ),
        )}
      </div>
    </div>
  );
}
