import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { TEACHER_COLORS, type Teacher } from "@/config/teachers";
import { getGemini } from "./gemini";

/** Generated in the app at runtime. Shipped portraits live in public/avatars instead (public/ is fixed at build time). */
export const AVATAR_DIR = path.join(process.cwd(), "data", "avatars");

type Draft = Pick<Teacher, "name" | "city" | "country" | "vibe" | "tagline" | "backstory" | "avatarGradient"> & { appearance?: string };

/** Same style for every teacher, so the sidebar looks like one set. */
function avatarPrompt(t: Draft): string {
  // The app is dark, so the portrait needs a light, colourful backdrop in the teacher's colour to stand out.
  const backdrop = (TEACHER_COLORS.find((c) => c.gradient === t.avatarGradient) ?? TEACHER_COLORS[0]).backdrop;
  return [
    "Square head-and-shoulders portrait for the profile picture of a fictional English teacher in a language-learning app.",
    "Style: warm, modern digital painting, soft bright studio lighting, friendly expression looking at the camera,",
    `plain, light, pastel ${backdrop} gradient studio backdrop (bright, never dark or black), centered face, no text, no logos, no watermark, no frame.`,
    `The character: ${t.name}, ${t.tagline || t.vibe}, from ${t.city}, ${t.country}.`,
    t.backstory ? `Background: ${t.backstory}` : "",
    t.appearance ? `Appearance: ${t.appearance}` : "",
    "This is an original character: do not depict, resemble or reference any real person, actor or celebrity.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Generates a portrait with Gemini and returns a 256px WebP. */
export async function generateAvatar(t: Draft): Promise<Buffer> {
  const res = await getGemini().models.generateContent({
    model: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
    contents: avatarPrompt(t),
    config: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "1:1" } },
  });
  const data = res.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
  if (!data) throw new Error(res.candidates?.[0]?.finishReason ? `Imagem recusada (${res.candidates[0].finishReason}).` : "O Gemini não retornou imagem.");
  return sharp(Buffer.from(data, "base64")).resize(256, 256, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
}

/** Saves a runtime avatar and returns its URL (served by /api/avatars/[file]). */
export async function saveAvatar(img: Buffer, name: string): Promise<string> {
  const slug = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "teacher";
  const file = `${slug}-${Date.now().toString(36)}.webp`;
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  await fs.writeFile(path.join(AVATAR_DIR, file), img);
  return `/api/avatars/${file}`;
}
