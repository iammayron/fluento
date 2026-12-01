import "server-only";
import { TextToSpeechClient } from "@google-cloud/text-to-speech";
import type { Teacher } from "@/config/teachers";
import type { TtsPayload } from "./types";

let client: TextToSpeechClient | null = null;
function getClient() {
  if (!client) {
    const json = process.env.GOOGLE_CLOUD_CREDENTIALS_JSON;
    client = json
      ? new TextToSpeechClient({ credentials: JSON.parse(json) })
      : new TextToSpeechClient(); // falls back to GOOGLE_APPLICATION_CREDENTIALS / ADC
  }
  return client;
}

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain text -> SSML with natural pauses (Neural2 supports <break>). */
export function toSsml(text: string): string {
  const body = escapeXml(text.trim())
    .replace(/([.!?])\s+/g, '$1 <break time="320ms"/> ')
    .replace(/([,;:])\s+/g, '$1 <break time="140ms"/> ')
    .replace(/\s+—\s+/g, ' <break time="200ms"/> ');
  return `<speak>${body}</speak>`;
}

export async function synthesize(
  teacher: Teacher,
  text: string,
  opts: { slow?: boolean } = {},
): Promise<TtsPayload> {
  const [res] = await getClient().synthesizeSpeech({
    input: { ssml: toSsml(text) },
    voice: { languageCode: teacher.voice.languageCode, name: teacher.voice.name },
    audioConfig: {
      audioEncoding: "MP3",
      speakingRate: opts.slow ? 0.85 : 1,
      pitch: teacher.voice.pitch,
    },
  });
  const content = res.audioContent;
  if (!content) throw new Error("TTS returned no audio");
  const buf = typeof content === "string" ? Buffer.from(content, "base64") : Buffer.from(content);
  return { audioBase64: buf.toString("base64"), mimeType: "audio/mpeg" };
}

export function isCloudConfigured(): boolean {
  return !!(process.env.GOOGLE_CLOUD_CREDENTIALS_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS);
}
