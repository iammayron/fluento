"use client";
import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const GAP = 8;

/** Centred under the anchor, flipped above when it would run off the bottom; always inside the viewport. */
export function placePopover(anchor: DOMRect, w: number, h: number, vw: number, vh: number) {
  const left = Math.max(GAP, Math.min(vw - w - GAP, anchor.left + anchor.width / 2 - w / 2));
  const below = anchor.bottom + GAP;
  const top = below + h > vh - GAP ? Math.max(GAP, anchor.top - h - GAP) : below;
  return { left, top };
}

/**
 * Floating panel next to `anchor` (a viewport rect), portalled to `<body>`. Keeps `role="dialog"`:
 * DiffTranscript's outside-tap check skips `[role=dialog]`.
 */
export function Popover({
  anchor,
  width,
  ref,
  className,
  style,
  ...props
}: ComponentProps<"div"> & { anchor: DOMRect; width: number }) {
  const inner = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    setPos(placePopover(anchor, width, inner.current?.offsetHeight ?? 180, window.innerWidth, window.innerHeight));
  }, [anchor, width]);

  const setRef = (el: HTMLDivElement | null) => {
    inner.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  return createPortal(
    <div
      ref={setRef}
      role="dialog"
      style={{ ...style, position: "fixed", left: pos?.left ?? 0, top: pos?.top ?? 0, width, opacity: pos ? 1 : 0 }}
      className={cn("z-[60] rounded-xl border border-line bg-elevated p-3 shadow-2xl shadow-black/60 transition-opacity", className)}
      {...props}
    />,
    document.body,
  );
}
