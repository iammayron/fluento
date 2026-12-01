"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { usePlayer } from "@/store/player";

/** Any page change stops whatever a teacher (or the student's recording) is saying. */
export function StopAudioOnNavigate() {
  const path = usePathname();
  useEffect(() => {
    return () => usePlayer.getState().stop();
  }, [path]);
  return null;
}
