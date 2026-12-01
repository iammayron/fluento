import type { Level } from "./teachers";

export type Cefr = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export const CEFRS: Cefr[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/**
 * Spoken placement test: two questions per band, A1 to C1, getting harder.
 * Each pair tests different skills (present / past / future / conditionals / opinion). The server reads these by index.
 */
export const PLACEMENT_QUESTIONS: { target: Cefr; en: string; pt: string }[] = [
  { target: "A1", en: "Hi! What's your name, and where are you from?", pt: "Oi! Qual é o seu nome e de onde você é?" },
  { target: "A1", en: "Tell me about your family. Do you have brothers or sisters?", pt: "Me fale sobre a sua família. Você tem irmãos ou irmãs?" },
  { target: "A2", en: "What do you usually do on the weekend?", pt: "O que você costuma fazer no fim de semana?" },
  { target: "A2", en: "What did you do yesterday, from the morning to the evening?", pt: "O que você fez ontem, de manhã até a noite?" },
  {
    target: "B1",
    en: "Tell me about a trip or a moment you remember well. What happened?",
    pt: "Me conte sobre uma viagem ou um momento de que você se lembra bem. O que aconteceu?",
  },
  {
    target: "B1",
    en: "What are your plans for the next year, and why are they important to you?",
    pt: "Quais são seus planos para o próximo ano e por que eles são importantes para você?",
  },
  {
    target: "B2",
    en: "If you could change one thing about your job or your city, what would it be, and why?",
    pt: "Se você pudesse mudar uma coisa no seu trabalho ou na sua cidade, o que seria e por quê?",
  },
  {
    target: "B2",
    en: "Some people prefer working from home, and others prefer the office. Compare the two and tell me which you prefer.",
    pt: "Algumas pessoas preferem trabalhar de casa e outras preferem o escritório. Compare os dois e diga qual você prefere.",
  },
  {
    target: "C1",
    en: "Some people say artificial intelligence will replace many jobs. Do you agree? Explain your point of view.",
    pt: "Algumas pessoas dizem que a inteligência artificial vai substituir muitos empregos. Você concorda? Explique seu ponto de vista.",
  },
  {
    target: "C1",
    en: "Looking back, what is a decision you would have made differently, and how might your life be different now?",
    pt: "Olhando para trás, que decisão você teria tomado de outro jeito, e como sua vida poderia ser diferente hoje?",
  },
];

export interface PlacementResult {
  cefr: Cefr;
  level: Level;
  summary_pt: string;
  strengths_pt: string[];
  focus_pt: string[];
  date: string; // ISO
}

/** Examiner notes for one answer (step 1 of the analysis). */
export interface PlacementAnswerNote {
  transcript: string;
  estimate: Cefr | "none";
  notes: string;
}

export const cefrToLevel = (c: Cefr): Level => (c.startsWith("A") ? "beginner" : c.startsWith("B") ? "intermediate" : "advanced");
