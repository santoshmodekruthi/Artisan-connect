// Server-side audio transcription using Gemini (fallback for browsers/networks where
// Web Speech API fails with error: "network" or is unsupported, e.g. Brave/Firefox/proxies).
// GEMINI_API_KEY is read strictly on the server and never sent to the browser.

import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { CoopLang } from "@/lib/cooperative/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const PRIMARY_MODEL = "gemini-flash-lite-latest";
const FALLBACK_MODEL = "gemini-flash-latest";

function cleanMimeType(raw: string): string {
  const base = (raw || "audio/webm").split(";")[0].trim().toLowerCase();
  if (base === "audio/wave" || base === "audio/x-wav") return "audio/wav";
  if (base === "audio/m4a" || base === "audio/x-m4a") return "audio/mp4";
  if (
    base === "audio/webm" ||
    base === "audio/ogg" ||
    base === "audio/mp4" ||
    base === "audio/wav" ||
    base === "audio/mpeg" ||
    base === "audio/aac" ||
    base === "audio/flac"
  ) {
    return base;
  }
  return "audio/webm";
}

function langPrompt(lang: CoopLang): string {
  const silenceRule = "Never guess words, digits, or timestamps from silence or noise. If there is no clear human speech, reply with exact text: [NO_SPEECH]";
  if (lang === "te") {
    return `Transcribe the exact spoken human words in this audio. The speaker prefers Telugu (write Telugu words in Telugu script, keep common English words like 'plumber' or 'fan' natural if spoken in English). Return ONLY the transcript text with no quotes or explanation. ${silenceRule}`;
  }
  if (lang === "hi") {
    return `Transcribe the exact spoken human words in this audio. The speaker prefers Hindi (write Hindi words in Devanagari script, keep common English words like 'plumber' or 'fan' natural if spoken in English). Return ONLY the transcript text with no quotes or explanation. ${silenceRule}`;
  }
  return `Transcribe the exact spoken human words in this audio in English (or Telugu/Hindi script if clearly spoken in that language). Return ONLY the transcript text with no quotes or explanation. ${silenceRule}`;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { text: "", error: "Server voice transcription is not configured (missing GEMINI_API_KEY)." },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ text: "", error: "Invalid audio upload." }, { status: 400 });
  }

  const file = form.get("audio");
  const langRaw = String(form.get("lang") || "en");
  const lang: CoopLang = langRaw === "te" || langRaw === "hi" ? langRaw : "en";

  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ text: "", error: "No audio clip received." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ text: "", noSpeech: true });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ text: "", error: "Audio clip is too large (max 5 MB)." }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const base64 = buffer.toString("base64");
  const mimeType = cleanMimeType(file.type);
  console.log(`[transcribe] incoming lang=${lang} rawType=${file.type || "none"} mime=${mimeType} bytes=${buffer.length}`);

  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: process.env.GEMINI_API_VERSION || "v1beta" } });
  const callModel = async (model: string) => {
    const res = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType, data: base64 } },
            { text: langPrompt(lang) },
          ],
        },
      ],
      config: {
        temperature: 0,
        maxOutputTokens: 160,
        abortSignal: AbortSignal.timeout(12_000),
      },
    });
    return (res.text || "").trim();
  };

  try {
    let raw = "";
    try {
      raw = await callModel(process.env.GEMINI_VOICE_MODEL || PRIMARY_MODEL);
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      if ([429, 503, 504].includes(status ?? 0)) {
        raw = await callModel(process.env.GEMINI_FALLBACK_MODEL || FALLBACK_MODEL);
      } else {
        throw err;
      }
    }

    const cleaned = raw.replace(/^["'`]+|["'`]+$/g, "").trim();
    const isHallucinatedSilence =
      !cleaned ||
      cleaned.includes("[NO_SPEECH]") ||
      /^[0.:,\s-]+$/.test(cleaned);
    console.log(`[transcribe] result noSpeech=${isHallucinatedSilence} chars=${cleaned.length} preview=${JSON.stringify(cleaned.slice(0, 60))}`);
    if (isHallucinatedSilence) {
      return NextResponse.json({ text: "", noSpeech: true, bytes: buffer.length, mimeType });
    }
    return NextResponse.json({ text: cleaned, noSpeech: false, bytes: buffer.length, mimeType });
  } catch (err) {
    console.warn("[transcribe] failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { text: "", error: "Could not transcribe audio right now. Please try again or type below." },
      { status: 502 },
    );
  }
}
