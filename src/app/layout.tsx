import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppLanguage } from "@/components/providers/AppLanguage";
import { StopAudioOnNavigate } from "@/components/providers/StopAudioOnNavigate";

export const metadata: Metadata = {
  title: "Fluento — Inglês por voz",
  description: "Converse em inglês com professores de IA e veja suas correções, palavra por palavra.",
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
