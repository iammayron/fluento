"use client";
import { useEffect, useRef } from "react";

/**
 * Calls `onFrame(analyser)` on every animation frame while `analyser` is set (a mic meter or visualizer reads it
 * there). The latest `onFrame` is used without restarting the loop.
 */
export function useAnalyser(analyser: AnalyserNode | null, onFrame: (analyser: AnalyserNode) => void) {
  const frame = useRef(onFrame);
  frame.current = onFrame;

  useEffect(() => {
    if (!analyser) return;
    let raf = 0;
    const tick = () => {
      frame.current(analyser);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [analyser]);
}
