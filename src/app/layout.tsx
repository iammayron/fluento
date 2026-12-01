import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppLanguage } from "@/components/providers/AppLanguage";
import { StopAudioOnNavigate } from "@/components/providers/StopAudioOnNavigate";

const description = "Converse em inglês por voz com professores de IA e veja suas correções, palavra por palavra.";

export const metadata: Metadata = {
  // Absolute OG/icon URLs: the public origin (AUTH_URL is set per environment).
  metadataBase: new URL(process.env.AUTH_URL || "http://localhost:3000"),
  title: { default: "Fluento — Inglês por voz", template: "%s · Fluento" },
  description,
  applicationName: "Fluento",
  openGraph: {
    type: "website",
    siteName: "Fluento",
    title: "Fluento — Inglês por voz",
    description,
    locale: "pt_BR",
    images: [{ url: "/logo-512.png", width: 512, height: 512, alt: "Fluento" }],
  },
};
export const viewport: Viewport = { themeColor: "#09090B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <StopAudioOnNavigate />
        <AppLanguage />
        {children}
      </body>
    </html>
  );
}
