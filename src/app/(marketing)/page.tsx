import { redirect } from "next/navigation";
import { AudioLines, GraduationCap, Mic, SpellCheck } from "lucide-react";
import { auth } from "@/lib/auth";
import { langOf, tFor } from "@/i18n/server";
import { Card } from "@/components/atoms/Card";
import { Badge } from "@/components/atoms/Badge";
import { Eyebrow } from "@/components/atoms/Eyebrow";
import { GoogleSignInButton } from "@/components/organisms/GoogleSignInButton";
import { PublicShell } from "@/components/templates/PublicShell";

type Props = { searchParams: Promise<{ lang?: string | string[] }> };

const FEATURES = [
  { icon: Mic, title: "landing.f1Title", body: "landing.f1Body" },
  { icon: SpellCheck, title: "landing.f2Title", body: "landing.f2Body" },
  { icon: AudioLines, title: "landing.f3Title", body: "landing.f3Body" },
  { icon: GraduationCap, title: "landing.f4Title", body: "landing.f4Body" },
] as const;

/** Waveform bar heights for the demo recording (px). */
const WAVE = [6, 14, 22, 12, 18, 28, 16, 10, 20, 26, 14, 8, 18, 12, 6, 10, 16, 8];

export default async function Landing({ searchParams }: Props) {
  if ((await auth())?.user) redirect("/app");
  const lang = langOf((await searchParams).lang);
  const t = tFor(lang);

  return (
    <PublicShell lang={lang} path="/">
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[28rem] w-[52rem] -translate-x-1/2 rounded-full bg-accent/15 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-16 sm:pt-24 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <Eyebrow className="text-accent-fg">{t("landing.eyebrow")}</Eyebrow>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">{t("landing.title")}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-subtle">{t("landing.lead")}</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <GoogleSignInButton label={t("landing.google")} className="px-5 py-3 text-base" />
              <span className="text-sm text-fg-faint">{t("landing.free")}</span>
            </div>
          </div>

          {/* A static turn: what the student said, corrected word by word. Example sentences stay in English. */}
          <Card className="relative p-5 shadow-2xl shadow-black/60" aria-hidden>
            <div className="flex items-center gap-3">
              <span className="relative grid h-9 w-9 place-items-center rounded-full bg-accent">
                <span className="absolute inset-0 animate-ring rounded-full bg-accent" />
                <Mic className="relative h-4 w-4 text-white" />
              </span>
              <div className="flex h-8 flex-1 items-center gap-[3px]">
                {WAVE.map((h, i) => (
                  <span key={i} className="w-1 rounded-full bg-accent-fg/60" style={{ height: h }} />
                ))}
              </div>
              <span className="font-mono text-2xs text-fg-faint">0:07</span>
            </div>

            <div className="mt-5 rounded-xl border border-line bg-surface p-4">
              <Eyebrow>{t("landing.demoYou")}</Eyebrow>
              <p className="mt-2 text-lg leading-relaxed text-fg-muted">
                Yesterday I <span className="text-error line-through decoration-2">go</span>{" "}
                <span className="font-medium text-correct">went</span> to the beach.{" "}
                <span className="font-medium text-correct">It</span> was very cold.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge>{t("category.Gramática")}</Badge>
                <Badge>{t("category.Sujeito Oculto")}</Badge>
              </div>
              <p className="mt-3 text-sm text-fg-subtle">{t("landing.demoTip")}</p>
            </div>

            <div className="mt-3 ml-8 rounded-xl bg-accent/10 p-4">
              <Eyebrow className="text-accent-fg/70">{t("landing.demoTeacher")}</Eyebrow>
              <p className="mt-2 text-fg">Brr! Did you still go in the water?</p>
            </div>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("landing.featuresTitle")}</h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-surface p-7">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent-fg">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-lg font-semibold tracking-tight">{t(title)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-subtle">{t(body)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24 pt-8">
        <Card className="flex flex-col items-start gap-6 p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{t("landing.ctaTitle")}</h2>
            <p className="mt-2 text-fg-subtle">{t("landing.ctaBody")}</p>
          </div>
          <GoogleSignInButton label={t("landing.google")} className="px-5 py-3 text-base" />
        </Card>
      </section>
    </PublicShell>
  );
}
