// Server-side Gemini AI fallback for the Artisan Connect Voice Action Agent.
// GEMINI_API_KEY is read strictly on the server and never sent to the browser.
// Actionable commands (search/book/edit/delete/phone/availability) are handled locally
// with explicit user confirmation; conversational questions & natural phrasing come here.

import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { extractCategory } from "@/lib/cooperative/commandParser";
import type { CoopLang, ServiceCategoryId } from "@/lib/cooperative/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_PRIMARY_MODEL = "gemini-flash-lite-latest";
const DEFAULT_FALLBACK_MODEL = "gemini-flash-latest";
const TIMEOUT_MS = 10_000;

interface HistoryTurn {
  role: "user" | "assistant";
  text: string;
}

interface VoiceAiBody {
  message?: string;
  lang?: CoopLang;
  role?: "user" | "vendor" | "guest";
  contextSummary?: string;
  history?: HistoryTurn[];
}

export interface VoiceAiResponse {
  reply: string;
  source: "gemini" | "fallback";
  suggestedCategory?: ServiceCategoryId | null;
}

const LANG_NAMES: Record<CoopLang, string> = {
  en: "English",
  te: "Telugu (Telugu script only)",
  hi: "Hindi (Devanagari script only)",
};

function offlineReply(lang: CoopLang, role: string): string {
  if (role === "vendor") {
    if (lang === "te") {
      return "మీరు 'పెండింగ్ బుకింగ్స్ చూపించు', 'కొత్త ఫ్యాన్ సర్వీస్ 300 రూపాయలకు జోడించు', లేదా 'నా అందుబాటును మార్చు' అని చెప్పవచ్చు.";
    }
    if (lang === "hi") {
      return "आप 'मेरी पेंडिंग बुकिंग दिखाओ', '300 रुपये में नई पंखा सेवा जोड़ो', या 'मेरी उपलब्धता बदलो' बोल सकते हैं।";
    }
    return "You can say: Add a new fan installation service for 300 rupees, Show my pending bookings, Accept my latest booking, or Change my availability to unavailable.";
  }
  if (lang === "te") {
    return "నమస్కారం! నేను ఆర్టిసన్ కనెక్ట్ వాయిస్ సహాయకుడిని. 'నాకు దగ్గరలో ప్లంబర్ కావాలి', 'ఎలక్ట్రీషియన్ చూపించు', లేదా 'నా బుకింగ్స్ చూపించు' అని చెప్పండి.";
  }
  if (lang === "hi") {
    return "नमस्ते! मैं आर्टिसन कनेक्ट वॉयस सहायक हूँ। बोलें 'मुझे पास में प्लंबर चाहिए', '500 से कम इलेक्ट्रीशियन दिखाओ', या 'मेरी बुकिंग दिखाओ'।";
  }
  return "I can help you find and book local electricians, plumbers, carpenters, caregivers, painters, or appliance repair technicians. Try saying: Find an electrician near me, or Show plumbers below 500 rupees.";
}

export async function POST(request: Request) {
  let body: VoiceAiBody;
  try {
    body = (await request.json()) as VoiceAiBody;
  } catch {
    return NextResponse.json({ reply: offlineReply("en", "guest"), source: "fallback" } satisfies VoiceAiResponse, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
  const lang: CoopLang = body.lang === "te" || body.lang === "hi" ? body.lang : "en";
  const role = body.role === "vendor" ? "vendor" : body.role === "user" ? "user" : "guest";
  const suggestedCategory = extractCategory(message);

  if (!message) {
    return NextResponse.json({ reply: offlineReply(lang, role), source: "fallback", suggestedCategory } satisfies VoiceAiResponse, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ reply: offlineReply(lang, role), source: "fallback", suggestedCategory } satisfies VoiceAiResponse);
  }

  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((t): t is HistoryTurn => (t?.role === "user" || t?.role === "assistant") && typeof t?.text === "string" && t.text.trim().length > 0)
    .slice(-6)
    .map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.text.slice(0, 300) }] }));

  const contextSummary = typeof body.contextSummary === "string" ? body.contextSummary.slice(0, 2200) : "No live vendor list provided.";

  const systemInstruction = `You are the friendly AI voice assistant for Artisan Connect, a local home-services marketplace in India connecting households with verified electricians, plumbers, carpenters, caregivers, painters, and appliance repair technicians.
Current speaker role: ${role}.

Rules:
- Reply ONLY in ${LANG_NAMES[lang]} using 1 to 2 short, warm, spoken sentences (maximum 45 words). Use standard digits (like 199, 299) for prices, and NEVER mix Urdu, Arabic, or unrelated scripts into Hindi or Telugu.
- Plain text only: NO markdown, NO asterisks, NO bullet points, NO emojis.
- Ground every vendor name, price, area, or booking fact ONLY in the LIVE DATA below. Never invent phone numbers, prices, or booking confirmations.
- Do NOT claim you already booked, cancelled, or edited a record — instead tell the user what simple command to say or tap to do it.
- Keep language very simple for users with limited digital literacy.

LIVE DATA:
${contextSummary}`;

  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: process.env.GEMINI_API_VERSION || "v1beta" } });
  const deadline = Date.now() + TIMEOUT_MS;

  const callModel = async (model: string) => {
    const remaining = Math.max(1500, deadline - Date.now());
    const res = await ai.models.generateContent({
      model,
      contents: [...history, { role: "user", parts: [{ text: message }] }],
      config: {
        systemInstruction,
        temperature: 0.35,
        maxOutputTokens: 220,
        abortSignal: AbortSignal.timeout(remaining),
      },
    });
    return res.text?.replace(/[*_`#]+/g, "").replace(/\s+/g, " ").trim() || null;
  };

  // Prefer gemini-flash-lite-latest (fast & reliable); retry fallback model if overloaded.
  const primary = process.env.GEMINI_VOICE_MODEL || DEFAULT_PRIMARY_MODEL;
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL;

  try {
    let text: string | null = null;
    try {
      text = await callModel(primary);
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      if ([429, 503, 504].includes(status ?? 0) && fallbackModel !== primary && deadline - Date.now() > 2500) {
        console.warn(`[voice-ai] ${primary} returned ${status}; retrying ${fallbackModel}`);
        text = await callModel(fallbackModel);
      } else {
        throw err;
      }
    }

    if (text) {
      return NextResponse.json({ reply: text, source: "gemini", suggestedCategory } satisfies VoiceAiResponse);
    }
  } catch (err) {
    console.warn("[voice-ai] Gemini fallback:", err instanceof Error ? err.message : err);
  }

  return NextResponse.json({ reply: offlineReply(lang, role), source: "fallback", suggestedCategory } satisfies VoiceAiResponse);
}
