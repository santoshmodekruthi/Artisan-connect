"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Store,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useT } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { isSpeechRecognitionSupported, listenOnce, speak, stopListening } from "@/lib/voice/speech";
import { SPEECH_LOCALE } from "@/lib/voice/commands";
import type { SupportedLang } from "@/lib/db/types";

interface ArtiProduct {
  id: string;
  title: string;
  price: number;
  images: string[];
  city: string;
  state: string;
  category: string;
  vendor: { artisanName: string; shopName: string; isDemo: boolean };
}

interface ArtiVendor {
  id: string;
  artisanName: string;
  shopName: string;
  city: string;
  district: string;
  state: string;
  category: string;
  profilePhoto: string;
  productCount?: number;
  isDemo: boolean;
}

interface ArtiMessage {
  id: string;
  role: "user" | "arti";
  text: string;
  products?: ArtiProduct[];
  vendors?: ArtiVendor[];
  actions?: { label: string; href: string }[];
  source?: string;
}

type GuidedFlow =
  | null
  | {
      type: "vendor_register";
      step: number;
      confirming: boolean;
      data: Record<string, string>;
    }
  | {
      type: "add_product";
      step: number;
      confirming: boolean;
      data: Record<string, string>;
    };

const VENDOR_STEPS: { key: string; prompt: Record<SupportedLang, string> }[] = [
  { key: "fullName", prompt: { en: "What is your full name?", te: "మీ పూర్తి పేరు ఏమిటి?", hi: "आपका पूरा नाम क्या है?" } },
  { key: "shopName", prompt: { en: "What is your shop or business name?", te: "మీ దుకాణం లేదా వ్యాపారం పేరు ఏమిటి?", hi: "आपकी दुकान या व्यवसाय का नाम क्या है?" } },
  { key: "mobile", prompt: { en: "What is your 10-digit mobile number?", te: "మీ 10 అంకెల మొబైల్ నంబర్ చెప్పండి.", hi: "आपका 10 अंकों का मोबाइल नंबर क्या है?" } },
  { key: "email", prompt: { en: "What is your email address?", te: "మీ ఈమెయిల్ చిరునామా ఏమిటి?", hi: "आपका ईमेल पता क्या है?" } },
  { key: "city", prompt: { en: "Which village or city are you from?", te: "మీ ఊరు లేదా నగరం పేరు ఏమిటి?", hi: "आप किस गाँव या शहर से हैं?" } },
  { key: "district", prompt: { en: "Which district is that in?", te: "మీ జిల్లా పేరు ఏమిటి?", hi: "आपका जिला कौन सा है?" } },
  { key: "state", prompt: { en: "Which state is that in?", te: "మీ రాష్ట్రం పేరు ఏమిటి?", hi: "आपका राज्य कौन सा है?" } },
  { key: "category", prompt: { en: "What craft do you make? (e.g., Handmade Pottery, Handmade Bags, Traditional Toys)", te: "మీరు ఏ చేతి వస్తువులు చేస్తారు? (ఉదా: మట్టి కుండలు, బ్యాగులు, బొమ్మలు)", hi: "आप कौन सा शिल्प बनाते हैं? (जैसे मिट्टी के बर्तन, बैग, खिलौने)" } },
  { key: "password", prompt: { en: "Choose a password (at least 6 characters) for your account.", te: "మీ ఖాతా కోసం కనీసం 6 అక్షరాల పాస్‌వర్డ్ చెప్పండి లేదా టైప్ చేయండి.", hi: "अपने खाते के लिए कम से कम 6 अक्षरों का पासवर्ड चुनें।" } },
];

const PRODUCT_STEPS: { key: string; prompt: Record<SupportedLang, string> }[] = [
  { key: "title", prompt: { en: "What is the name of your handmade product?", te: "మీ చేతి వస్తువు పేరు ఏమిటి?", hi: "आपके हस्तनिर्मित उत्पाद का नाम क्या है?" } },
  { key: "category", prompt: { en: "Which category fits best? (e.g., Traditional Toys, Handmade Bags, Handmade Pottery)", te: "ఇది ఏ వర్గానికి చెందింది? (ఉదా: బొమ్మలు, బ్యాగులు, మట్టి కుండలు)", hi: "यह किस श्रेणी में आता है? (जैसे खिलौने, बैग, मिट्टी के बर्तन)" } },
  { key: "price", prompt: { en: "What is the price of your product in rupees (INR)?", te: "మీ వస్తువు ధర ఎంత రూపాయలు?", hi: "आपके उत्पाद की कीमत कितने रुपये है?" } },
  { key: "stock", prompt: { en: "How many pieces are available in stock?", te: "ఎన్ని వస్తువులు అందుబాటులో ఉన్నాయి?", hi: "कितने पीस स्टॉक में उपलब्ध हैं?" } },
  { key: "description", prompt: { en: "Tell customers briefly about this handmade item.", te: "ఈ వస్తువు గురించి కొంచెం వివరించండి.", hi: "इस हस्तनिर्मित वस्तु के बारे में संक्षेप में बताएं।" } },
];

const QUICK_PROMPTS: Record<SupportedLang, string[]> = {
  en: [
    "Show me handmade bags",
    "Find clay pots",
    "Find artisans near Visakhapatnam",
    "I want to sell my handmade products",
    "I want to add a handmade wooden toy",
  ],
  te: [
    "నాకు హ్యాండ్ మేడ్ బ్యాగ్స్ కావాలి",
    "నాకు మట్టి కుండలు కావాలి",
    "విశాఖపట్నం దగ్గర కళాకారులు",
    "నా వస్తువులు అమ్మాలనుకుంటున్నాను",
  ],
  hi: [
    "मुझे मिट्टी के बर्तन चाहिए",
    "हस्तनिर्मित बैग दिखाओ",
    "विशाखापत्तनम के पास कारीगर",
    "मैं अपने उत्पाद बेचना चाहता हूं",
  ],
};

const WELCOME_MSG: Record<SupportedLang, string> = {
  en: "Namaste! I am ARTI — your Smart Artisan Assistant. Tap the microphone and speak in English, Telugu, or Hindi, or type below.",
  te: "నమస్కారం! నేను ఆర్టి (ARTI) — మీ స్మార్ట్ కళా సహాయకుడు. మైక్ నొక్కి తెలుగు, హిందీ లేదా ఇంగ్లీష్‌లో మాట్లాడండి.",
  hi: "नमस्ते! मैं आरती (ARTI) हूँ — आपका स्मार्ट कारीगर सहायक। माइक दबाकर हिंदी, तेलुगु या अंग्रेज़ी में बोलें।",
};

const newId = () => `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

export default function ArtiAssistant() {
  const router = useRouter();
  const { lang, setLang } = useT();
  const { role, refreshAuth } = useAuth();
  const [open, setOpen] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [micError, setMicError] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [flow, setFlow] = useState<GuidedFlow>(null);
  const [messages, setMessages] = useState<ArtiMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentLang: SupportedLang = lang === "te" || lang === "hi" ? lang : "en";

  useEffect(() => {
    setSpeechSupported(isSpeechRecognitionSupported());
  }, []);

  useEffect(() => {
    const onOpenArti = (event: Event) => {
      setOpen(true);
      const detail = (event as CustomEvent<{ autoListen?: boolean; prompt?: string }>).detail;
      if (detail?.prompt) {
        setTimeout(() => void handleUserUtterance(detail.prompt!), 150);
      } else if (detail?.autoListen) {
        setTimeout(() => void startVoice(), 250);
      }
    };
    window.addEventListener("arti:open", onOpenArti);
    return () => window.removeEventListener("arti:open", onOpenArti);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLang]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, busy, interimText, flow]);

  useEffect(() => () => stopListening(), []);

  const addArtiMsg = useCallback(
    (msg: Omit<ArtiMessage, "id" | "role">, spokenLang?: SupportedLang) => {
      setMessages((prev) => [...prev, { id: newId(), role: "arti", ...msg }]);
      if (voiceEnabled && msg.text) {
        speak(msg.text, SPEECH_LOCALE[spokenLang || currentLang]);
      }
    },
    [voiceEnabled, currentLang],
  );

  const handleGuidedAnswer = async (text: string, activeFlow: NonNullable<GuidedFlow>) => {
    const cleaned = text.trim();
    if (/^(cancel|stop|exit|ఆపు|రద్దు|रद्द|बंद)/i.test(cleaned)) {
      setFlow(null);
      addArtiMsg({
        text: currentLang === "te" ? "సరే, ఆ ప్రక్రియను రద్దు చేశాను." : currentLang === "hi" ? "ठीक है, यह प्रक्रिया रद्द कर दी गई है।" : "Okay, I cancelled that guided form. How else can I help you?",
      });
      return;
    }

    const steps = activeFlow.type === "vendor_register" ? VENDOR_STEPS : PRODUCT_STEPS;
    const stepDef = steps[activeFlow.step];
    if (!stepDef) return;

    const value = stepDef.key === "price" || stepDef.key === "stock" ? cleaned.replace(/[^\d.]/g, "") || cleaned : cleaned;
    const nextData = { ...activeFlow.data, [stepDef.key]: value };
    const nextStep = activeFlow.step + 1;

    if (nextStep < steps.length) {
      setFlow({ ...activeFlow, step: nextStep, data: nextData });
      addArtiMsg({ text: steps[nextStep].prompt[currentLang] });
    } else {
      // Never submit automatically — ALWAYS ask user for explicit confirmation!
      setFlow({ ...activeFlow, step: nextStep, confirming: true, data: nextData });
      const summaryText =
        activeFlow.type === "vendor_register"
          ? currentLang === "te"
            ? "దయచేసి మీ వివరాలను చూసి 'నిర్ధారించు' బటన్ నొక్కండి."
            : currentLang === "hi"
              ? "कृपया अपनी जानकारी जाँचें और पुष्टि करने के लिए बटन दबाएँ।"
              : "Please review your registration details below and click Confirm to create your artisan account."
          : currentLang === "te"
            ? "మీ వస్తువు వివరాలను చూసి నిర్ధారించండి."
            : currentLang === "hi"
              ? "अपने उत्पाद का विवरण जाँचकर पुष्टि करें।"
              : "Please review your product details below. You can confirm to open the full upload page with photo upload.";
      addArtiMsg({ text: summaryText });
    }
  };

  const submitGuidedVendor = async () => {
    if (!flow || flow.type !== "vendor_register") return;
    setBusy(true);
    try {
      const d = flow.data;
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "vendor",
          fullName: d.fullName,
          shopName: d.shopName,
          mobile: d.mobile,
          email: d.email,
          city: d.city,
          district: d.district,
          state: d.state,
          category: d.category,
          fullAddress: `${d.city}, ${d.district}, ${d.state}`,
          password: d.password,
          preferredLanguage: currentLang,
          consentPublicPhone: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addArtiMsg({ text: json.error || "Could not complete registration. Please try the registration page." });
        return;
      }
      setFlow(null);
      await refreshAuth();
      addArtiMsg({
        text: `Welcome ${d.fullName}! Your artisan account for ${d.shopName} has been created and is pending admin verification.`,
        actions: [{ label: "Open Vendor Dashboard", href: "/vendor/dashboard" }],
      });
    } catch {
      addArtiMsg({ text: "Network error while submitting registration. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const confirmGuidedProduct = () => {
    if (!flow || flow.type !== "add_product") return;
    const d = flow.data;
    const params = new URLSearchParams({
      new: "1",
      title: d.title || "",
      category: d.category || "",
      price: d.price || "",
      stock: d.stock || "1",
      description: d.description || "",
    });
    setFlow(null);
    if (role === "vendor" || role === "admin") {
      addArtiMsg({
        text: "Opening your Vendor Dashboard with these details pre-filled so you can add product photos and publish!",
        actions: [{ label: "Finish Upload with Photos", href: `/vendor/dashboard?${params.toString()}` }],
      });
      router.push(`/vendor/dashboard?${params.toString()}`);
      setOpen(false);
    } else {
      addArtiMsg({
        text: "Please sign in as an artisan vendor first to upload product photos and publish your listing.",
        actions: [
          { label: "Vendor Login", href: "/login?role=vendor" },
          { label: "Register as Artisan", href: "/register?role=vendor" },
        ],
      });
    }
  };

  const handleUserUtterance = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { id: newId(), role: "user", text }]);
    setInput("");
    setInterimText("");
    setMicError("");

    if (flow && !flow.confirming) {
      await handleGuidedAnswer(text, flow);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/arti", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, lang: currentLang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reach ARTI.");

      if (data.flow === "vendor_register") {
        setFlow({ type: "vendor_register", step: 0, confirming: false, data: {} });
      } else if (data.flow === "add_product") {
        const prefill = data.prefill || {};
        const startStep = prefill.categorySlug ? 2 : 0;
        setFlow({
          type: "add_product",
          step: startStep,
          confirming: false,
          data: {
            ...(prefill.title ? { title: prefill.title } : {}),
            ...(prefill.categorySlug ? { category: prefill.categorySlug } : {}),
          },
        });
      }

      addArtiMsg(
        {
          text: data.reply,
          products: data.products,
          vendors: data.vendors,
          actions: data.actions,
          source: data.source,
        },
        data.lang || currentLang,
      );

      if (data.navigateTo) {
        setTimeout(() => {
          router.push(data.navigateTo);
        }, 700);
      }
    } catch {
      addArtiMsg({
        text: currentLang === "te" ? "క్షమించండి, సర్వర్‌తో కనెక్ట్ కాలేదు. దయచేసి మళ్ళీ ప్రయత్నించండి." : currentLang === "hi" ? "माफ़ कीजिए, सर्वर से संपर्क नहीं हो पाया। कृपया पुनः प्रयास करें।" : "Sorry, I couldn't connect right now. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const startVoice = async () => {
    setMicError("");
    if (listening) {
      stopListening();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setSpeechSupported(false);
      setMicError("Voice recognition is not supported in this browser. Please use Chrome/Edge or type below.");
      return;
    }
    setListening(true);
    setInterimText("");
    const outcome = await listenOnce({
      lang: SPEECH_LOCALE[currentLang],
      interimResults: true,
      maxAlternatives: 3,
      onInterim: (txt) => setInterimText(txt),
    });
    setListening(false);
    if (outcome.aborted) return;
    if (outcome.error) {
      const messagesByErr: Record<string, string> = {
        "not-allowed": "Microphone permission was denied. Please allow microphone access in your browser settings, or type below.",
        "no-speech": "No speech was heard. Tap the microphone and speak clearly, or type your request.",
        "audio-capture": "No microphone was found on this device. Please type your request below.",
        network: "Voice recognition had a network issue. Please try again or type below.",
        unsupported: "Your browser does not support voice recognition. Please use the text box below.",
        other: "Could not recognize speech. Please try again or type below.",
      };
      setMicError(messagesByErr[outcome.error] || messagesByErr.other);
      return;
    }
    const best = outcome.alternatives[0]?.trim();
    if (best) {
      await handleUserUtterance(best);
    } else {
      setMicError("Nothing was captured. Please try speaking again or type below.");
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy && input.trim()) void handleUserUtterance(input);
  };

  return (
    <>
      {/* Always-accessible Floating ARTI Microphone Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close ARTI Voice Assistant" : "Open ARTI Voice Assistant"}
        className={`fixed bottom-5 right-5 z-[95] flex items-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-bold text-white shadow-[0_18px_40px_-10px_rgba(194,65,12,0.65)] transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F5A524]/60 ${
          open ? "bg-[#2A1A10]" : "bg-gradient-to-r from-[#C2410C] to-[#EA6A1F]"
        }`}
        data-testid="arti-fab"
      >
        {open ? (
          <>
            <X className="h-5 w-5" />
            <span>Close ARTI</span>
          </>
        ) : (
          <>
            <span className="relative flex h-6 w-6 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/40" />
              <Mic className="relative h-5 w-5" />
            </span>
            <span className="hidden sm:inline">Ask ARTI</span>
          </>
        )}
      </button>

      {/* Interactive Voice Panel */}
      {open ? (
        <aside
          role="dialog"
          aria-label="ARTI Smart Artisan Assistant"
          className="fixed bottom-20 right-4 z-[95] flex h-[min(42rem,calc(100dvh-6.5rem))] w-[min(27rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[#E4D5C3] bg-[#FFFAF3] shadow-[0_30px_80px_-20px_rgba(42,26,16,0.45)]"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#6F4E37] via-[#9A3F1F] to-[#C2410C] px-4 py-3 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                  <Sparkles className="h-5 w-5 text-[#F5A524]" />
                </div>
                <div>
                  <h2 className="text-base font-bold leading-tight">ARTI</h2>
                  <p className="text-[11px] text-white/85">Your Smart Artisan Assistant</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setVoiceEnabled((v) => !v)}
                  title={voiceEnabled ? "Mute spoken replies" : "Enable spoken replies"}
                  className="rounded-full p-2 transition hover:bg-white/20"
                >
                  {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setFlow(null);
                    setMicError("");
                  }}
                  title="Reset conversation"
                  className="rounded-full p-2 transition hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-2 transition hover:bg-white/20">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Language Selector */}
            <div className="mt-3 flex gap-1.5" role="group" aria-label="Voice language">
              {([
                ["en", "English"],
                ["te", "తెలుగు"],
                ["hi", "हिंदी"],
              ] as [SupportedLang, string][]).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`flex-1 rounded-full px-2.5 py-1.5 text-xs font-bold transition ${
                    currentLang === code ? "bg-white text-[#9A3F1F] shadow" : "bg-white/15 text-white hover:bg-white/25"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3.5" aria-live="polite">
            <div className="rounded-2xl rounded-tl-sm border border-[#E4D5C3] bg-white p-3.5 text-sm leading-6 text-[#2A1A10] shadow-sm">
              <p>{WELCOME_MSG[currentLang]}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS[currentLang].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleUserUtterance(prompt)}
                    className="rounded-full border border-[#F1E2D0] bg-[#FFF8F0] px-3 py-1.5 text-left text-xs font-semibold text-[#9A3F1F] transition hover:border-[#C2410C] hover:bg-[#C2410C] hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {messages.map((msg) => (
              <div key={msg.id} className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"} gap-2`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 shadow-sm ${
                    msg.role === "user"
                      ? "rounded-tr-sm bg-[#C2410C] text-white"
                      : "rounded-tl-sm border border-[#E4D5C3] bg-white text-[#2A1A10]"
                  }`}
                >
                  <p>{msg.text}</p>
                  {msg.role === "arti" && (
                    <button
                      type="button"
                      onClick={() => speak(msg.text, SPEECH_LOCALE[currentLang])}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#9A3F1F] hover:underline"
                    >
                      <Volume2 className="h-3 w-3" /> Play voice
                    </button>
                  )}
                </div>

                {/* Matching Product Cards inside ARTI */}
                {msg.products && msg.products.length > 0 && (
                  <div className="grid w-full grid-cols-2 gap-2">
                    {msg.products.slice(0, 4).map((product) => (
                      <Link
                        key={product.id}
                        href={`/product/${product.id}`}
                        onClick={() => setOpen(false)}
                        className="group overflow-hidden rounded-2xl border border-[#E4D5C3] bg-white shadow-sm transition hover:border-[#C2410C]"
                      >
                        <div className="aspect-square w-full overflow-hidden bg-[#F3E9DC]">
                          <img src={product.images[0]} alt={product.title} className="h-full w-full object-cover transition group-hover:scale-105" />
                        </div>
                        <div className="p-2">
                          <p className="line-clamp-1 text-xs font-bold text-[#2A1A10]">{product.title}</p>
                          <p className="mt-0.5 text-xs font-extrabold text-[#C2410C]">₹{product.price.toLocaleString("en-IN")}</p>
                          <p className="mt-0.5 truncate text-[10px] text-[#6B5446]">{product.vendor.artisanName} · {product.city}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Matching Artisan Vendor Cards inside ARTI */}
                {msg.vendors && msg.vendors.length > 0 && (
                  <div className="w-full space-y-2">
                    {msg.vendors.map((vendor) => (
                      <Link
                        key={vendor.id}
                        href={`/shop/${vendor.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-3 rounded-2xl border border-[#E4D5C3] bg-white p-2.5 shadow-sm transition hover:border-[#C2410C]"
                      >
                        <img src={vendor.profilePhoto} alt={vendor.artisanName} className="h-12 w-12 rounded-xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#2A1A10]">{vendor.artisanName}</p>
                          <p className="truncate text-[11px] font-semibold text-[#C2410C]">{vendor.shopName}</p>
                          <p className="flex items-center gap-1 text-[10px] text-[#6B5446]">
                            <MapPin className="h-3 w-3" /> {vendor.city}, {vendor.state}
                          </p>
                        </div>
                        <Store className="h-4 w-4 shrink-0 text-[#9A3F1F]" />
                      </Link>
                    ))}
                  </div>
                )}

                {msg.actions && msg.actions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.actions.map((action) => (
                      <Link
                        key={action.href}
                        href={action.href}
                        onClick={() => setOpen(false)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#2F6B4F] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#24543d]"
                      >
                        {action.label} <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* Confirmation Summary for Voice-Guided Flows (NEVER auto-submits!) */}
            {flow?.confirming && (
              <div className="rounded-2xl border-2 border-[#2F6B4F] bg-[#EAF7F0] p-3.5 text-xs text-[#2A1A10]">
                <p className="flex items-center gap-1.5 font-bold text-[#2F6B4F]">
                  <CheckCircle2 className="h-4 w-4" /> Confirm details before saving
                </p>
                <dl className="mt-2 space-y-1">
                  {Object.entries(flow.data)
                    .filter(([k]) => k !== "password")
                    .map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2 border-b border-[#2F6B4F]/15 pb-0.5">
                        <dt className="font-semibold capitalize text-[#6B5446]">{k}:</dt>
                        <dd className="text-right font-bold">{v}</dd>
                      </div>
                    ))}
                </dl>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => (flow.type === "vendor_register" ? void submitGuidedVendor() : confirmGuidedProduct())}
                    className="flex-1 rounded-xl bg-[#2F6B4F] py-2 font-bold text-white transition hover:bg-[#24543d]"
                  >
                    {flow.type === "vendor_register" ? "Confirm & Register" : "Confirm & Add Photo"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlow(null)}
                    className="rounded-xl border border-[#2A1A10]/20 bg-white px-3 py-2 font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {busy && (
              <div className="flex w-fit items-center gap-1.5 rounded-2xl border border-[#E4D5C3] bg-white px-3.5 py-2.5">
                {[0, 150, 300].map((delay) => (
                  <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-[#C2410C]" style={{ animationDelay: `${delay}ms` }} />
                ))}
              </div>
            )}
          </div>

          {/* Large Accessible Mic & Waveform Section */}
          <div className="border-t border-[#E4D5C3] bg-white px-3.5 py-3">
            {listening && (
              <div className="mb-2.5 flex flex-col items-center gap-1.5 rounded-2xl bg-[#FFF4E8] px-3 py-2 text-center">
                <div className="flex h-6 items-end gap-1" aria-hidden>
                  {[40, 80, 100, 65, 95, 55, 85].map((h, i) => (
                    <span
                      key={i}
                      className="w-1.5 animate-pulse rounded-full bg-[#C2410C]"
                      style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                    />
                  ))}
                </div>
                <p className="text-xs font-bold text-[#9A3F1F]">
                  {interimText || "Listening... Speak clearly now"}
                </p>
              </div>
            )}

            {micError && (
              <div className="mb-2 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900" role="alert">
                <MicOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{micError}</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void startVoice()}
                disabled={busy}
                aria-pressed={listening}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow-md transition ${
                  listening
                    ? "animate-pulse bg-red-600 hover:bg-red-700"
                    : speechSupported
                      ? "bg-gradient-to-br from-[#C2410C] to-[#EA6A1F] hover:scale-105"
                      : "bg-[#8A7565]"
                }`}
                title={listening ? "Stop listening" : "Start speaking"}
              >
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              <form onSubmit={onSubmit} className="flex min-w-0 flex-1 items-center gap-1.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    flow && !flow.confirming
                      ? "Speak or type your answer..."
                      : currentLang === "te"
                        ? "టైప్ చేయండి లేదా మాట్లాడండి..."
                        : currentLang === "hi"
                          ? "लिखें या माइक दबाकर बोलें..."
                          : "Type or tap mic to speak..."
                  }
                  className="min-w-0 flex-1 rounded-full border border-[#E4D5C3] bg-[#FFFAF3] px-4 py-2.5 text-sm outline-none transition focus:border-[#C2410C]"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6F4E37] text-white transition hover:bg-[#4A3220] disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </aside>
      ) : null}
    </>
  );
}
