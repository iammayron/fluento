import type { LegalDoc } from "@/content/legal";
import { Eyebrow } from "@/components/atoms/Eyebrow";

/** Terms / privacy body: title, date, intro, numbered sections. */
export function LegalArticle({ doc }: { doc: LegalDoc }) {
  return (
    <article className="mx-auto max-w-2xl px-5 py-14 sm:py-20">
      <Eyebrow>{doc.updated}</Eyebrow>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{doc.title}</h1>
      <p className="mt-5 text-base leading-relaxed text-fg-muted">{doc.intro}</p>
      <ol className="mt-12 space-y-10">
        {doc.sections.map((s, i) => (
          <li key={s.h} className="grid gap-3 sm:grid-cols-[2.5rem_1fr]">
            <span className="font-mono text-sm text-accent-fg/70">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{s.h}</h2>
              {s.p.map((p) => (
                <p key={p} className="mt-3 text-sm leading-relaxed text-fg-subtle">{p}</p>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
