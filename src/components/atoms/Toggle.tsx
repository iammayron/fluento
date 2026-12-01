"use client";
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2 text-xs text-zinc-400 transition hover:text-zinc-200"
    >
      <span className={`relative h-4 w-7 rounded-full transition ${checked ? "bg-accent" : "bg-zinc-700"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${checked ? "left-3.5" : "left-0.5"}`} />
      </span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
