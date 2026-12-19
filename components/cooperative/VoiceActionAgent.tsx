"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCoop } from "@/context/CoopContext";
import {
  detectLangFromText,
  parseUserCommand,
  parseVendorCommand,
} from "@/lib/cooperative/commandParser";
import { haversineKm } from "@/lib/cooperative/distance";
import { CATEGORY_MAP } from "@/lib/cooperative/mockData";
import { bookingService, vendorService } from "@/lib/cooperative/services";
import { supabaseDataService } from "@/lib/cooperative/supabaseServices";
import type { CoopLang, CoopVendor, ServiceCategoryId } from "@/lib/cooperative/types";
import { SPEECH_LOCALE } from "@/lib/voice/commands";
import {
  finishListening,
  isAudioRecordingSupported,
  isSpeechRecognitionSupported,
  listenOnce,
  speak,
  startAudioRecording,
  stopListening,
  stopSpeaking,
  type ActiveRecorder,
  type AudioRecordingResult,
} from "@/lib/voice/speech";

interface VoiceMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  lang: CoopLang;
  source?: "action" | "gemini" | "fallback";
  vendors?: CoopVendor[];
  bookings?: { id: string; title: string; status: string; price: number }[];
  callPhone?: string;
}

type PendingAction =
  | null
  | { kind: "book_vendor"; vendor: CoopVendor; summary: string }
  | { kind: "cancel_booking"; bookingId: string; summary: string }
  | { kind: "add_service"; vendorId: string; category: ServiceCategoryId; title: string; price: number; summary: string }
  | { kind: "update_price"; serviceId: string; title: string; newPrice: number; summary: string }
  | { kind: "accept_booking"; bookingId: string; summary: string }
  | { kind: "complete_booking"; bookingId: string; summary: string }
  | { kind: "set_availability"; vendorId: string; available: boolean; summary: string }
  | { kind: "update_phone"; vendorId: string; phone: string; summary: string };

const USER_EXAMPLES: Record<CoopLang, string[]> = {
  en: [
    "Find an electrician near me",
    "Show plumbers below 500 rupees",
    "Cheapest carpenter",
    "Book the nearest electrician",
    "Show my current bookings",
  ],
  te: [
    "నాకు దగ్గరలో ప్లంబర్ కావాలి",
    "ఎలక్ట్రీషియన్ కావాలి",
    "నా బుకింగ్స్ చూపించు",
  ],
  hi: [
    "मुझे पास में एक बढ़ई चाहिए",
    "500 रुपये से कम प्लंबर दिखाओ",
    "मेरी बुकिंग दिखाओ",
  ],
};

const VENDOR_EXAMPLES: Record<CoopLang, string[]> = {
  en: [
    "Add a new fan installation service for 300 rupees",
    "Change my electrical price to 400 rupees",
    "Show my pending bookings",
    "Accept my latest booking",
    "Change my availability to unavailable",
    "Update my shop phone number to 9988776655",
  ],
  te: [
    "పెండింగ్ బుకింగ్స్ చూపించు",
    "నా అందుబాటును మార్చు",
  ],
  hi: [
    "मेरी पेंडिंग बुकिंग दिखाओ",
    "300 रुपये में नई पंखा सेवा जोड़ो",
  ],
};

const newId = () => `vm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

function pickLocalized(lang: CoopLang, texts: Record<CoopLang, string>) {
  return texts[lang] || texts.en;
}

export default function VoiceActionAgent() {
  const router = useRouter();
  const { user, isSupabaseMode, vendor, vendors, services, bookings, lang, setLang, userCoords, refresh, showToast } = useCoop();
  const [open, setOpen] = useState(false);
  const [voiceOut, setVoiceOut] = useState(true);
  const [listening, setListening] = useState(false);
  const [recordingMode, setRecordingMode] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [sttMode, setSttMode] = useState<"browser" | "ai">("browser");
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [interim, setInterim] = useState("");
  const [micError, setMicError] = useState("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<VoiceMsg[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<VoiceMsg[]>([]);
  const processingRef = useRef(false);
  const recorderRef = useRef<ActiveRecorder | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const preferServerSttRef = useRef(false);

  // Restore saved AI Mic preference (or detect Brave / missing SpeechRecognition) so tap #1 is instant!
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ac_stt_mode");
      const hasBrave = Boolean((navigator as unknown as { brave?: unknown }).brave);
      if (saved === "ai" || hasBrave || !isSpeechRecognitionSupported()) {
        preferServerSttRef.current = true;
        setSttMode("ai");
      }
    } catch {}
  }, []);

  const setPreferAiMic = (enabled: boolean) => {
    preferServerSttRef.current = enabled;
    setSttMode(enabled ? "ai" : "browser");
    try {
      window.localStorage.setItem("ac_stt_mode", enabled ? "ai" : "browser");
    } catch {}
  };

  const isVendorMode = user?.role === "vendor" && Boolean(vendor);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const speakNow = useCallback((text: string, spokenLang: CoopLang) => {
    if (!text) return;
    speak(text, SPEECH_LOCALE[spokenLang], {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  }, []);

  const say = useCallback(
    (msg: Omit<VoiceMsg, "id" | "role" | "lang">, spokenLang: CoopLang = lang) => {
      setMessages((prev) => [...prev, { id: newId(), role: "assistant", lang: spokenLang, ...msg }]);
      if (voiceOut && msg.text) {
        speakNow(msg.text, spokenLang);
      }
    },
    [voiceOut, lang, speakNow],
  );

  const sortNearby = useCallback(
    (list: CoopVendor[]) => {
      if (!userCoords) return list;
      return [...list].sort(
        (a, b) =>
          haversineKm(userCoords[0], userCoords[1], a.lat, a.lng) -
          haversineKm(userCoords[0], userCoords[1], b.lat, b.lng),
      );
    },
    [userCoords],
  );

  const buildContextSummary = useCallback(() => {
    const activeVendors = vendors.filter((v) => v.verificationStatus !== "rejected").slice(0, 14);
    const vendorLines = activeVendors.map((v) => {
      const svcs = services
        .filter((s) => s.vendorId === v.id && s.available)
        .slice(0, 4)
        .map((s) => `${s.title} ₹${s.price}`)
        .join(", ");
      return `- ${v.shopName} (${v.ownerName}, ${CATEGORY_MAP[v.primaryCategory].label.en}, ${v.locationArea}, from ₹${v.startingPrice}, ${v.available ? "available" : "unavailable"})${svcs ? ` Services: ${svcs}` : ""}`;
    });
    if (isVendorMode && vendor) {
      const myPending = bookings.filter((b) => b.vendorId === vendor.id && b.status === "pending").length;
      return `Logged-in vendor: ${vendor.shopName} (${vendor.ownerName}), availability: ${vendor.available ? "available" : "unavailable"}, pending bookings: ${myPending}.\nMarket vendors:\n${vendorLines.join("\n")}`;
    }
    const myBookingsCount = user ? bookings.filter((b) => b.userId === user.id).length : 0;
    return `Logged-in user: ${user ? `${user.fullName} (${myBookingsCount} bookings)` : "Guest (not logged in)"}.\nAvailable vendors:\n${vendorLines.join("\n")}`;
  }, [bookings, isVendorMode, services, user, vendor, vendors]);

  const askAiFallback = useCallback(
    async (text: string, activeLang: CoopLang) => {
      setThinking(true);
      try {
        const res = await fetch("/api/voice-ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            lang: activeLang,
            role: isVendorMode ? "vendor" : user ? "user" : "guest",
            contextSummary: buildContextSummary(),
            history: messagesRef.current.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          source?: "gemini" | "fallback";
          suggestedCategory?: ServiceCategoryId | null;
        };
        const replyText = data.reply?.trim();
        if (!replyText) throw new Error("Empty reply");

        // Attach matching vendor cards when the AI reply relates to a service category for users.
        const matchedVendors =
          !isVendorMode && data.suggestedCategory
            ? sortNearby(
                vendors.filter(
                  (v) => v.verificationStatus !== "rejected" && v.primaryCategory === data.suggestedCategory,
                ),
              ).slice(0, 3)
            : undefined;

        say(
          {
            text: replyText,
            source: data.source || "fallback",
            vendors: matchedVendors?.length ? matchedVendors : undefined,
          },
          activeLang,
        );
      } catch {
        say(
          {
            source: "fallback",
            text: pickLocalized(activeLang, {
              en: "I could not reach the AI helper right now. Try saying 'Find an electrician near me', 'Show plumbers below 500 rupees', or 'Show my current bookings'.",
              te: "ప్రస్తుతం AI సహాయం అందుబాటులో లేదు. 'నాకు దగ్గరలో ప్లంబర్ కావాలి' లేదా 'నా బుకింగ్స్ చూపించు' అని ప్రయత్నించండి.",
              hi: "अभी AI सेवा उपलब्ध नहीं है। कृपया 'मुझे पास में एक बढ़ई चाहिए' या 'मेरी बुकिंग दिखाओ' बोलकर देखें।",
            }),
          },
          activeLang,
        );
      } finally {
        setThinking(false);
      }
    },
    [buildContextSummary, isVendorMode, say, sortNearby, user, vendors],
  );

  const processCommand = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || processingRef.current) return;
      processingRef.current = true;
      try {
        const activeLang = detectLangFromText(text, lang);
        setMessages((prev) => [...prev, { id: newId(), role: "user", text, lang: activeLang }]);
        setInput("");
        setInterim("");
        setMicError("");
        setPendingAction(null);

        // ===== VENDOR VOICE ACTION HANDLER (Strictly gated to vendor role!) =====
        if (isVendorMode && vendor) {
          const cmd = parseVendorCommand(text);
          if (cmd.type === "greeting") {
            say(
              {
                source: "action",
                text: pickLocalized(activeLang, {
                  en: `Hello ${vendor.ownerName}! I can help you add services, change prices, manage bookings, or update your phone and availability.`,
                  te: `నమస్కారం ${vendor.ownerName}! కొత్త సర్వీస్ జోడించడానికి, ధర మార్చడానికి లేదా బుకింగ్స్ చూడడానికి చెప్పండి.`,
                  hi: `नमस्ते ${vendor.ownerName}! मैं नई सेवा जोड़ने, कीमत बदलने, बुकिंग देखने या उपलब्धता अपडेट करने में मदद कर सकता हूँ।`,
                }),
              },
              activeLang,
            );
            return;
          }
          if (cmd.type === "add_service") {
            const cat = cmd.category || vendor.primaryCategory;
            const price = cmd.price || 300;
            setPendingAction({
              kind: "add_service",
              vendorId: vendor.id,
              category: cat,
              title: cmd.title,
              price,
              summary: `Add service "${cmd.title}" (${CATEGORY_MAP[cat].label.en}) at ₹${price}`,
            });
            say(
              {
                source: "action",
                text: pickLocalized(activeLang, {
                  en: `Please confirm adding "${cmd.title}" for ₹${price} to your shop listings.`,
                  te: `"${cmd.title}" ను ₹${price} ధరతో మీ జాబితాలో జోడించాలా? దయచేసి నిర్ధారించండి.`,
                  hi: `क्या आप "${cmd.title}" को ₹${price} में अपनी सेवाओं में जोड़ना चाहते हैं? कृपया पुष्टि करें।`,
                }),
              },
              activeLang,
            );
            return;
          }
          if (cmd.type === "update_price") {
            const myServices = services.filter((s) => s.vendorId === vendor.id);
            const target =
              (cmd.category && myServices.find((s) => s.category === cmd.category)) ||
              myServices.find((s) => text.toLowerCase().includes(s.title.toLowerCase())) ||
              myServices[0];
            if (!target || !cmd.price) {
              say(
                {
                  source: "action",
                  text: pickLocalized(activeLang, {
                    en: "Please say the service and new price, for example: Change my electrical price to 400 rupees.",
                    te: "దయచేసి సర్వీస్ పేరు మరియు కొత్త ధర చెప్పండి.",
                    hi: "कृपया सेवा का नाम और नई कीमत बताएं, जैसे: मेरी पंखा सेवा की कीमत 400 रुपये करो।",
                  }),
                },
                activeLang,
              );
              return;
            }
            setPendingAction({
              kind: "update_price",
              serviceId: target.id,
              title: target.title,
              newPrice: cmd.price,
              summary: `Update "${target.title}" price from ₹${target.price} to ₹${cmd.price}`,
            });
            say(
              {
                source: "action",
                text: `Confirm changing "${target.title}" price to ₹${cmd.price}?`,
              },
              activeLang,
            );
            return;
          }
          if (cmd.type === "show_pending_bookings") {
            const pending = bookings.filter((b) => b.vendorId === vendor.id && b.status === "pending");
            say(
              {
                source: "action",
                text: pending.length
                  ? pickLocalized(activeLang, {
                      en: `You have ${pending.length} pending booking${pending.length > 1 ? "s" : ""}.`,
                      te: `మీకు ${pending.length} పెండింగ్ బుకింగ్స్ ఉన్నాయి.`,
                      hi: `आपके पास ${pending.length} पेंडिंग बुकिंग हैं।`,
                    })
                  : pickLocalized(activeLang, {
                      en: "You have no pending bookings right now.",
                      te: "ప్రస్తుతం మీకు పెండింగ్ బుకింగ్స్ లేవు.",
                      hi: "अभी कोई पेंडिंग बुकिंग नहीं है।",
                    }),
                bookings: pending.map((b) => ({
                  id: b.id,
                  title: `${b.serviceTitle} (${b.userName})`,
                  status: b.status,
                  price: b.price,
                })),
              },
              activeLang,
            );
            return;
          }
          if (cmd.type === "accept_latest") {
            const latest = bookings.find((b) => b.vendorId === vendor.id && b.status === "pending");
            if (!latest) {
              say({ source: "action", text: "There are no pending bookings to accept." }, activeLang);
              return;
            }
            setPendingAction({
              kind: "accept_booking",
              bookingId: latest.id,
              summary: `Accept booking ${latest.id}: ${latest.serviceTitle} for ${latest.userName} (₹${latest.price})`,
            });
            say({ source: "action", text: `Confirm accepting booking ${latest.id} for ${latest.userName}?` }, activeLang);
            return;
          }
          if (cmd.type === "complete_latest") {
            const active = bookings.find(
              (b) => b.vendorId === vendor.id && ["accepted", "worker_assigned", "on_the_way", "in_progress"].includes(b.status),
            );
            if (!active) {
              say({ source: "action", text: "No active booking found to mark completed." }, activeLang);
              return;
            }
            setPendingAction({
              kind: "complete_booking",
              bookingId: active.id,
              summary: `Mark booking ${active.id} (${active.serviceTitle}) as Completed & generate DEMO welfare ledger entry`,
            });
            say({ source: "action", text: `Confirm marking booking ${active.id} as completed?` }, activeLang);
            return;
          }
          if (cmd.type === "set_availability") {
            setPendingAction({
              kind: "set_availability",
              vendorId: vendor.id,
              available: cmd.available,
              summary: `Set your shop availability to ${cmd.available ? "AVAILABLE" : "UNAVAILABLE"}`,
            });
            say(
              {
                source: "action",
                text: `Confirm changing your availability to ${cmd.available ? "available" : "unavailable"}?`,
              },
              activeLang,
            );
            return;
          }
          if (cmd.type === "update_phone") {
            if (!cmd.phone) {
              say(
                {
                  source: "action",
                  text: "Please speak a valid 10-digit phone number, like: Update my shop phone number to 9988776655.",
                },
                activeLang,
              );
              return;
            }
            setPendingAction({
              kind: "update_phone",
              vendorId: vendor.id,
              phone: cmd.phone,
              summary: `Update shop phone number from ${vendor.phone} to ${cmd.phone}`,
            });
            say({ source: "action", text: `Confirm updating your shop phone number to ${cmd.phone}?` }, activeLang);
            return;
          }
          if (cmd.type === "show_welfare") {
            router.push("/vendor-dashboard?tab=welfare");
            say({ source: "action", text: "Opening your Welfare & Fair Wage Ledger." }, activeLang);
            return;
          }
          if (cmd.type === "navigate") {
            router.push(cmd.target);
            say({ source: "action", text: `Opening ${cmd.label}.` }, activeLang);
            return;
          }

          await askAiFallback(text, activeLang);
          return;
        }

        // ===== USER / GUEST VOICE ACTION HANDLER =====
        const extraAreas = Array.from(new Set(vendors.map((v) => v.locationArea).filter(Boolean)));
        const cmd = parseUserCommand(text, extraAreas);

        if (cmd.type === "greeting") {
          say(
            {
              source: "action",
              text: pickLocalized(activeLang, {
                en: "Namaste! I am your Artisan Connect voice assistant. Ask me to find an electrician, plumber, carpenter, or check your bookings.",
                te: "నమస్కారం! నేను ఆర్టిసన్ కనెక్ట్ వాయిస్ సహాయకుడిని. మీకు ఎలక్ట్రీషియన్, ప్లంబర్ లేదా వడ్రంగి కావాలంటే చెప్పండి.",
                hi: "नमस्ते! मैं आर्टिसन कनेक्ट वॉयस सहायक हूँ। इलेक्ट्रीशियन, प्लंबर, बढ़ई खोजने या अपनी बुकिंग देखने के लिए बोलें।",
              }),
            },
            activeLang,
          );
          return;
        }

        if (cmd.type === "navigate") {
          router.push(cmd.target);
          say({ source: "action", text: `Opening ${cmd.label}.` }, activeLang);
          return;
        }

        if (cmd.type === "show_bookings") {
          if (!user) {
            say(
              {
                source: "action",
                text: pickLocalized(activeLang, {
                  en: "Please log in as a User to view your bookings.",
                  te: "మీ బుకింగ్స్ చూడడానికి దయచేసి యూజర్‌గా లాగిన్ అవ్వండి.",
                  hi: "अपनी बुकिंग देखने के लिए कृपया यूज़र के रूप में लॉगिन करें।",
                }),
              },
              activeLang,
            );
            return;
          }
          const mine = bookings.filter((b) => b.userId === user.id);
          say(
            {
              source: "action",
              text: mine.length
                ? pickLocalized(activeLang, {
                    en: `You have ${mine.length} booking${mine.length > 1 ? "s" : ""}.`,
                    te: `మీకు ${mine.length} బుకింగ్స్ ఉన్నాయి.`,
                    hi: `आपकी ${mine.length} बुकिंग हैं।`,
                  })
                : pickLocalized(activeLang, {
                    en: "You have no bookings yet. Ask me to find an electrician or plumber!",
                    te: "మీకు ఇంకా బుకింగ్స్ లేవు. ఎలక్ట్రీషియన్ లేదా ప్లంబర్ కోసం అడగండి!",
                    hi: "अभी आपकी कोई बुकिंग नहीं है। इलेक्ट्रीशियन या प्लंबर खोजने के लिए बोलें!",
                  }),
              bookings: mine.slice(0, 4).map((b) => ({
                id: b.id,
                title: `${b.serviceTitle} · ${b.shopName}`,
                status: b.status,
                price: b.price,
              })),
            },
            activeLang,
          );
          return;
        }

        if (cmd.type === "cancel_booking") {
          if (!user) {
            say({ source: "action", text: "Please log in first to cancel a booking." }, activeLang);
            return;
          }
          const latest = bookings.find((b) => b.userId === user.id && ["pending", "accepted"].includes(b.status));
          if (!latest) {
            say({ source: "action", text: "No cancellable active booking found." }, activeLang);
            return;
          }
          setPendingAction({
            kind: "cancel_booking",
            bookingId: latest.id,
            summary: `Cancel booking ${latest.id}: ${latest.serviceTitle} with ${latest.shopName}`,
          });
          say({ source: "action", text: `Are you sure you want to cancel booking ${latest.id}? Please tap Confirm.` }, activeLang);
          return;
        }

        if (cmd.type === "call_vendor") {
          let pool = vendors.filter((v) => v.verificationStatus !== "rejected");
          if (cmd.category) pool = pool.filter((v) => v.primaryCategory === cmd.category);
          if (cmd.area) {
            const areaMatches = pool.filter((v) => v.locationArea.toLowerCase() === cmd.area!.toLowerCase());
            if (areaMatches.length) pool = areaMatches;
          }
          const match = sortNearby(pool)[0];
          if (match) {
            say(
              {
                source: "action",
                text: `Here is ${match.ownerName} from ${match.shopName}. Tap the button to call ${match.phone}.`,
                callPhone: match.phone,
                vendors: [match],
              },
              activeLang,
            );
          } else {
            say({ source: "action", text: "No matching vendor found to call." }, activeLang);
          }
          return;
        }

        if (cmd.type === "book_nearest") {
          let pool = vendors.filter((v) => v.verificationStatus !== "rejected" && v.available);
          if (cmd.category) pool = pool.filter((v) => v.primaryCategory === cmd.category);
          if (cmd.area) {
            const areaMatches = pool.filter((v) => v.locationArea.toLowerCase() === cmd.area!.toLowerCase());
            if (areaMatches.length) pool = areaMatches;
          }
          const match = sortNearby(pool)[0];
          if (!match) {
            say({ source: "action", text: "No available vendors matched your request." }, activeLang);
            return;
          }
          if (!user) {
            say(
              {
                source: "action",
                text: `The nearest match is ${match.shopName} (₹${match.startingPrice}). Please log in as a User to confirm booking.`,
                vendors: [match],
              },
              activeLang,
            );
            return;
          }
          setPendingAction({
            kind: "book_vendor",
            vendor: match,
            summary: `Book ${match.shopName} (${match.ownerName}, ${CATEGORY_MAP[match.primaryCategory].label.en}) starting at ₹${match.startingPrice}`,
          });
          say(
            {
              source: "action",
              text: pickLocalized(activeLang, {
                en: `I found ${match.shopName} in ${match.locationArea}, starting at ₹${match.startingPrice}. Please confirm to book.`,
                te: `${match.locationArea} లో ${match.shopName} (₹${match.startingPrice}) దొరికారు. బుక్ చేయడానికి నిర్ధారించండి.`,
                hi: `${match.locationArea} में ${match.shopName} (₹${match.startingPrice}) मिले हैं। बुक करने के लिए पुष्टि करें।`,
              }),
              vendors: [match],
            },
            activeLang,
          );
          return;
        }

        if (cmd.type === "search_vendors" || cmd.type === "emergency") {
          const maxPrice = cmd.type === "search_vendors" ? cmd.maxPrice : null;
          const sortByPrice = cmd.type === "search_vendors" ? cmd.sortByPrice : false;
          let matches = vendors.filter((v) => v.verificationStatus !== "rejected");
          if (cmd.category) matches = matches.filter((v) => v.primaryCategory === cmd.category);
          if (cmd.area) {
            const areaMatches = matches.filter((v) => v.locationArea.toLowerCase() === cmd.area!.toLowerCase());
            if (areaMatches.length) matches = areaMatches;
          }
          if (maxPrice) matches = matches.filter((v) => v.startingPrice <= maxPrice);

          // Keyword match against shop/owner/services when no category matched
          if (!cmd.category && cmd.type === "search_vendors") {
            const tokens = cmd.query
              .toLowerCase()
              .split(/\s+/)
              .filter((w) => w.length >= 3 && !["find", "show", "need", "want", "near", "below", "under", "rupees", "looking", "for", "cheapest"].includes(w));
            if (tokens.length) {
              const kwMatches = matches.filter((v) => {
                const svcTitles = services.filter((s) => s.vendorId === v.id).map((s) => s.title).join(" ");
                const hay = `${v.shopName} ${v.ownerName} ${v.locationArea} ${v.skills.join(" ")} ${svcTitles}`.toLowerCase();
                return tokens.some((t) => hay.includes(t));
              });
              if (kwMatches.length) matches = kwMatches;
            }
          }

          if (cmd.type === "emergency") {
            matches = matches.filter((v) => v.available);
          }

          matches = (sortByPrice ? [...matches].sort((a, b) => a.startingPrice - b.startingPrice) : sortNearby(matches)).slice(0, 4);

          const catText = cmd.category
            ? CATEGORY_MAP[cmd.category].label[activeLang]
            : activeLang === "te"
              ? "నిపుణులు"
              : activeLang === "hi"
                ? "कारीगर"
                : "service providers";
          const areaNote = cmd.area ? ` in ${cmd.area}` : "";
          const reply: Record<CoopLang, string> = matches.length
            ? {
                en: `I found ${matches.length} ${catText}${areaNote}${maxPrice ? ` under ₹${maxPrice}` : ""}. Tap any card to view or book.`,
                te: `${matches.length} ${catText} దొరికారు. వివరాలకు లేదా బుకింగ్ కోసం కార్డ్ నొక్కండి.`,
                hi: `मुझे ${matches.length} ${catText} मिले हैं। बुक करने के लिए कार्ड चुनें।`,
              }
            : {
                en: "No matching workers found for that filter. Try searching for electrician, plumber, or carpenter.",
                te: "సరిపోయే నిపుణులు కనిపించలేదు. ఎలక్ట్రీషియన్ లేదా ప్లంబర్ అని ప్రయత్నించండి.",
                hi: "कोई कारीगर नहीं मिला। इलेक्ट्रीशियन, प्लंबर या बढ़ई खोजें।",
              };
          say({ source: "action", text: reply[activeLang], vendors: matches }, activeLang);
          return;
        }

        // Everything else (natural questions, complaints, follow-ups, multi-language chat) goes to Gemini AI!
        await askAiFallback(text, activeLang);
      } finally {
        processingRef.current = false;
      }
    },
    [askAiFallback, bookings, isVendorMode, lang, router, say, services, sortNearby, user, vendor, vendors],
  );

  const confirmPendingAction = async () => {
    if (!pendingAction || confirming) return;
    setConfirming(true);
    try {
      switch (pendingAction.kind) {
        case "book_vendor": {
          if (!user) return;
          const created = isSupabaseMode
            ? await supabaseDataService.createBooking({
                user,
                vendor: pendingAction.vendor,
                address: user.address,
                preferredDate: new Date().toISOString().slice(0, 10),
                preferredTime: "10:00",
                instructions: "Booked via Artisan Connect AI Voice Assistant",
              })
            : bookingService.create({
                user,
                vendor: pendingAction.vendor,
                address: user.address,
                preferredDate: new Date().toISOString().slice(0, 10),
                preferredTime: "10:00",
                instructions: "Booked via Artisan Connect AI Voice Assistant",
              });
          say({ source: "action", text: `Booking ${created.id} confirmed with ${pendingAction.vendor.shopName}!` });
          showToast(`Booking ${created.id} confirmed!`);
          break;
        }
        case "cancel_booking":
          if (isSupabaseMode) await supabaseDataService.updateBookingStatus(pendingAction.bookingId, "cancelled");
          else bookingService.updateStatus(pendingAction.bookingId, "cancelled", "Cancelled via voice assistant");
          say({ source: "action", text: `Booking ${pendingAction.bookingId} has been cancelled.` });
          showToast(`Cancelled ${pendingAction.bookingId}`);
          break;
        case "add_service":
          if (isSupabaseMode) {
            await supabaseDataService.addService({
              vendorId: pendingAction.vendorId,
              category: pendingAction.category,
              title: pendingAction.title,
              price: pendingAction.price,
              description: "Added via Vendor Voice Assistant",
              image: CATEGORY_MAP[pendingAction.category].image,
              available: true,
            });
          } else {
            vendorService.addServiceItem({
              vendorId: pendingAction.vendorId,
              category: pendingAction.category,
              title: pendingAction.title,
              price: pendingAction.price,
              description: "Added via Vendor Voice Assistant",
              image: CATEGORY_MAP[pendingAction.category].image,
              available: true,
            });
          }
          say({ source: "action", text: `Added "${pendingAction.title}" at ₹${pendingAction.price} to your services.` });
          showToast(`Added "${pendingAction.title}" (₹${pendingAction.price})`);
          break;
        case "update_price":
          if (isSupabaseMode) await supabaseDataService.updateService(pendingAction.serviceId, { price: pendingAction.newPrice });
          else vendorService.updateServiceItem(pendingAction.serviceId, { price: pendingAction.newPrice });
          say({ source: "action", text: `Updated "${pendingAction.title}" price to ₹${pendingAction.newPrice}.` });
          showToast(`Updated price to ₹${pendingAction.newPrice}`);
          break;
        case "accept_booking":
          if (isSupabaseMode) await supabaseDataService.updateBookingStatus(pendingAction.bookingId, "accepted");
          else bookingService.updateStatus(pendingAction.bookingId, "accepted", "Accepted via voice assistant");
          say({ source: "action", text: `Booking ${pendingAction.bookingId} accepted!` });
          showToast(`Accepted ${pendingAction.bookingId}`);
          break;
        case "complete_booking":
          if (isSupabaseMode) await supabaseDataService.updateBookingStatus(pendingAction.bookingId, "completed");
          else bookingService.updateStatus(pendingAction.bookingId, "completed", "Completed via voice assistant");
          say({ source: "action", text: `Booking ${pendingAction.bookingId} completed and added to your welfare ledger.` });
          showToast(`Completed ${pendingAction.bookingId}`);
          break;
        case "set_availability":
          if (isSupabaseMode) await supabaseDataService.updateVendorProfile(pendingAction.vendorId, { available: pendingAction.available });
          else vendorService.setAvailability(pendingAction.vendorId, pendingAction.available);
          say({ source: "action", text: `Availability updated to ${pendingAction.available ? "available" : "unavailable"}.` });
          showToast(`Status: ${pendingAction.available ? "Available" : "Unavailable"}`);
          break;
        case "update_phone":
          if (isSupabaseMode) await supabaseDataService.updateVendorProfile(pendingAction.vendorId, { phone: pendingAction.phone });
          else vendorService.updateVendorPhone(pendingAction.vendorId, pendingAction.phone);
          say({ source: "action", text: `Your shop phone number is now updated to ${pendingAction.phone}.` });
          showToast(`Phone updated to ${pendingAction.phone}`);
          break;
      }
      setPendingAction(null);
      await refresh();
    } catch (err) {
      say({ source: "fallback", text: err instanceof Error ? err.message : "Could not complete this voice action." });
    } finally {
      setConfirming(false);
    }
  };

  const clearRecTimer = () => {
    if (recTimerRef.current !== null) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
  };

  const transcribeAndRun = async (clip: AudioRecordingResult | null) => {
    clearRecTimer();
    recorderRef.current = null;
    setListening(false);
    setRecordingMode(false);
    setRecSeconds(0);
    setMicLevel(0);
    if (!clip || clip.blob.size < 200) {
      setMicError("No speech heard. Tap the mic, speak clearly, then pause.");
      return;
    }
    setTranscribing(true);
    setInterim("");
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : clip.mimeType.includes("ogg") ? "ogg" : clip.mimeType.includes("wav") ? "wav" : "webm";
      form.append("audio", clip.blob, `voice.${ext}`);
      form.append("lang", lang);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = (await res.json()) as { text?: string; noSpeech?: boolean; error?: string; bytes?: number; mimeType?: string };
      if (data.text?.trim()) {
        await processCommand(data.text.trim());
      } else if (data.noSpeech) {
        const kb = data.bytes ? ` (${Math.max(1, Math.round(data.bytes / 1024))} KB received)` : "";
        setMicError(
          `No clear speech heard${kb}. Check that your browser/Windows microphone isn't muted, then try again or switch between AI Mic / Live Mic.`,
        );
      } else {
        setMicError(data.error || "Could not transcribe audio. Please try again or type below.");
      }
    } catch {
      setMicError("Could not reach the voice transcription server. Please check your internet or type below.");
    } finally {
      setTranscribing(false);
    }
  };

  const startServerMic = async (notice?: string) => {
    if (!isAudioRecordingSupported()) {
      setMicError("Microphone recording is not supported in this browser. Please type below.");
      return;
    }
    if (notice) setMicError("");
    setInterim(notice || "Listening... speak now (auto-stops when you pause)");
    setRecSeconds(0);
    setMicLevel(0);
    const { recorder, error } = await startAudioRecording(
      12_000,
      (autoClip) => {
        void transcribeAndRun(autoClip);
      },
      (lvl) => setMicLevel(lvl),
    );
    if (error || !recorder) {
      const map: Record<string, string> = {
        "not-allowed": "Microphone permission denied. Please enable it in browser settings or type below.",
        "audio-capture": "No microphone found. Please use the text box below.",
        unsupported: "Microphone recording is not supported in this browser. Please type below.",
        other: "Could not access the microphone. Please try again or type below.",
      };
      setMicError(map[error || "other"] || map.other);
      setInterim("");
      return;
    }
    recorderRef.current = recorder;
    setRecordingMode(true);
    setListening(true);
    recTimerRef.current = window.setInterval(() => {
      setRecSeconds((s) => s + 1);
    }, 1000);
  };

  const toggleListen = async () => {
    if (transcribing) return;
    setMicError("");
    if (listening) {
      if (recordingMode && recorderRef.current) {
        const clip = await recorderRef.current.stop();
        await transcribeAndRun(clip);
      } else {
        // Gracefully finalize browser speech recognition so interim speech is NOT thrown away!
        finishListening();
      }
      return;
    }

    // Mobile/LAN HTTP check: browsers block microphone access outside HTTPS or localhost.
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setMicError("Mobile & PC browsers require HTTPS (or localhost) to access the microphone. Please deploy on HTTPS or type below.");
      return;
    }

    // Use Gemini server-side audio transcription when browser Web Speech is unavailable
    // OR previously failed with a "network" error (common in Brave, proxies, restricted Wi-Fi).
    if (preferServerSttRef.current || !isSpeechRecognitionSupported()) {
      await startServerMic();
      return;
    }

    stopSpeaking();
    setSpeaking(false);
    setInterim("");
    setListening(true);
    const outcome = await listenOnce({
      lang: SPEECH_LOCALE[lang],
      interimResults: true,
      maxAlternatives: 3,
      onInterim: setInterim,
    });
    setListening(false);
    if (outcome.aborted) return;
    if (outcome.error) {
      // Automatically switch & remember AI Audio Recording -> /api/transcribe when browser Speech API hits "network"!
      if ((outcome.error === "network" || outcome.error === "unsupported") && isAudioRecordingSupported()) {
        setPreferAiMic(true);
        await startServerMic("AI Mic active — speak now (auto-stops when you pause)");
        return;
      }
      const map: Record<string, string> = {
        "not-allowed": "Microphone permission denied. Please enable it in browser settings or type below.",
        "no-speech": "No speech heard. Please tap the mic and speak clearly.",
        "audio-capture": "No microphone found. Please use the text box below.",
        network: "Network issue during speech recognition. Please try typing.",
        unsupported: "Browser does not support this speech language. Please type below.",
        other: "Could not recognize speech. Please try again or type below.",
      };
      setMicError(map[outcome.error] || map.other);
      return;
    }
    const transcript = outcome.alternatives[0]?.trim();
    if (transcript) {
      await processCommand(transcript);
    } else {
      setMicError("Nothing captured. Try again or type below.");
    }
  };

  const toggleVoiceOut = () => {
    setVoiceOut((prev) => {
      if (prev) {
        stopSpeaking();
        setSpeaking(false);
      }
      return !prev;
    });
  };

  const closePanel = () => {
    clearRecTimer();
    recorderRef.current?.cancel();
    recorderRef.current = null;
    stopListening();
    stopSpeaking();
    setListening(false);
    setRecordingMode(false);
    setSpeaking(false);
    setOpen(false);
  };

  useEffect(() => {
    const onOpen = (event: Event) => {
      setOpen(true);
      const prompt = (event as CustomEvent<{ prompt?: string }>).detail?.prompt;
      if (prompt) setTimeout(() => void processCommand(prompt), 120);
    };
    window.addEventListener("coop:voice-open", onOpen);
    return () => window.removeEventListener("coop:voice-open", onOpen);
  }, [processCommand]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, pendingAction, interim, thinking]);

  useEffect(
    () => () => {
      clearRecTimer();
      recorderRef.current?.cancel();
      stopListening();
      stopSpeaking();
    },
    [],
  );

  const submitForm = (e: FormEvent) => {
    e.preventDefault();
    if (input.trim() && !thinking) void processCommand(input);
  };

  const examples = isVendorMode ? VENDOR_EXAMPLES[lang] : USER_EXAMPLES[lang];

  return (
    <>
      <button
        type="button"
        onClick={() => (open ? closePanel() : setOpen(true))}
        aria-label="Open Artisan Connect AI Voice Assistant"
        className={`fixed bottom-5 right-5 z-[95] flex items-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-bold text-white shadow-2xl transition hover:-translate-y-0.5 ${
          open ? "bg-[#1F2937]" : "bg-[#EA580C] hover:bg-[#C2410C] ring-4 ring-orange-400/35"
        }`}
      >
        {!open && (
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-300" aria-hidden />
        )}
        {open ? <X className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        <span className="hidden sm:inline">{open ? "Close Voice" : isVendorMode ? "Vendor Voice AI" : "AI Voice Assistant"}</span>
      </button>

      {open && (
        <aside
          role="dialog"
          aria-label="Artisan Connect Voice Action Agent"
          className="fixed bottom-20 left-2 right-2 z-[95] flex h-[min(42rem,calc(100dvh-6.25rem))] flex-col overflow-hidden rounded-3xl border border-[#E5E7EB] bg-[#F8F7F2] shadow-2xl sm:left-auto sm:right-4 sm:w-[27rem]"
        >
          <header className="bg-[#14532D] px-4 py-3 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className={`flex h-10 w-10 items-center justify-center rounded-2xl ${speaking ? "animate-pulse bg-[#EA580C]" : "bg-[#059669]"}`}>
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold leading-tight">Artisan Connect Voice AI</h2>
                  <p className="text-[11px] text-emerald-200">
                    {speaking ? "Speaking..." : thinking ? "Thinking..." : isVendorMode ? "Vendor Action Mode" : "User Search & Booking Mode"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={toggleVoiceOut} className="rounded-full p-2 hover:bg-white/15" title={voiceOut ? "Mute voice output" : "Enable voice output"}>
                  {voiceOut ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setSpeaking(false);
                    setMessages([]);
                    setPendingAction(null);
                    setMicError("");
                  }}
                  className="rounded-full p-2 hover:bg-white/15"
                  title="Clear conversation"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button type="button" onClick={closePanel} className="rounded-full p-2 hover:bg-white/15" aria-label="Close">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5">
              {([["en", "English"], ["te", "తెలుగు"], ["hi", "हिंदी"]] as [CoopLang, string][]).map(([c, label]) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setLang(c)}
                  className={`flex-1 rounded-full py-1.5 text-xs font-bold ${lang === c ? "bg-white text-[#14532D]" : "bg-white/15 text-white"}`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPreferAiMic(sttMode !== "ai")}
                title="Switch between AI Mic and Browser Mic"
                className="shrink-0 rounded-full border border-white/30 bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-emerald-100 hover:bg-white/20"
              >
                {sttMode === "ai" ? "AI Mic" : "Live Mic"}
              </button>
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3.5" aria-live="polite">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 text-xs leading-5 text-[#374151] shadow-sm">
              <p className="font-bold text-[#14532D]">
                {isVendorMode
                  ? `Hello ${vendor?.ownerName}! Speak commands to manage services, prices, bookings, phone, or availability.`
                  : "Tap the mic and speak in English, Telugu, or Hindi to search, ask questions, call, or book local workers."}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => void processCommand(ex)}
                    disabled={thinking}
                    className="rounded-full border border-[#059669]/30 bg-emerald-50 px-2.5 py-1 text-left text-[11px] font-semibold text-[#14532D] hover:bg-[#14532D] hover:text-white disabled:opacity-50"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col gap-2 ${m.role === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 shadow-sm ${m.role === "user" ? "bg-[#14532D] text-white" : "border border-[#E5E7EB] bg-white text-[#1F2937]"}`}>
                  <p>{m.text}</p>
                  {m.role === "assistant" && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[#6B7280]">
                      <span>{m.source === "gemini" ? "AI Assistant" : m.source === "action" ? "Live Action" : ""}</span>
                      <button
                        type="button"
                        onClick={() => speakNow(m.text, m.lang)}
                        className="inline-flex items-center gap-1 font-bold text-[#059669] hover:text-[#14532D]"
                        aria-label="Replay voice reply"
                      >
                        <Volume2 className="h-3 w-3" /> Play
                      </button>
                    </div>
                  )}
                </div>
                {m.vendors && m.vendors.length > 0 && (
                  <div className="w-full space-y-2">
                    {m.vendors.map((v) => (
                      <div key={v.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-3 text-xs shadow-sm transition hover:border-[#059669]/50">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-[#14532D]">{v.shopName}</p>
                            <p className="text-[11px] font-semibold text-[#374151]">{v.ownerName}</p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#4B5563]">
                              <MapPin className="h-3 w-3 shrink-0 text-[#EA580C]" />
                              <span className="truncate">{v.locationArea}, {v.city}</span>
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#1F2937]">
                              <Phone className="h-3 w-3 shrink-0 text-[#059669]" />
                              <span>{v.phone}</span>
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-[#14532D]">
                            ₹{v.startingPrice}
                          </span>
                        </div>
                        <div className="mt-2.5 flex items-center gap-1.5">
                          <a
                            href={`tel:${v.phone}`}
                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] hover:bg-emerald-100"
                          >
                            <Phone className="h-3 w-3" /> Call
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              closePanel();
                              router.push(`/user-dashboard?vendor=${v.id}`);
                            }}
                            className="flex-1 rounded-lg border border-[#14532D]/30 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] hover:bg-[#F8F7F2]"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!user) {
                                showToast("Please log in as a User to book.");
                                closePanel();
                                router.push("/user-login");
                                return;
                              }
                              setPendingAction({
                                kind: "book_vendor",
                                vendor: v,
                                summary: `Book ${v.shopName} (${v.ownerName}, ${v.locationArea}) starting at ₹${v.startingPrice}`,
                              });
                            }}
                            className="flex-1 rounded-lg bg-[#EA580C] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#C2410C]"
                          >
                            Book
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {m.bookings && m.bookings.length > 0 && (
                  <div className="w-full space-y-1.5">
                    {m.bookings.map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs">
                        <span className="font-semibold">{b.id} · {b.title}</span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#14532D]">{b.status}</span>
                      </div>
                    ))}
                  </div>
                )}
                {m.callPhone && (
                  <a href={`tel:${m.callPhone}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#059669] px-4 py-2 text-xs font-bold text-white">
                    <Phone className="h-3.5 w-3.5" /> Call {m.callPhone}
                  </a>
                )}
              </div>
            ))}

            {thinking && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#14532D] w-fit shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#059669]" /> Thinking...
              </div>
            )}

            {pendingAction && (
              <div className="rounded-2xl border-2 border-[#EA580C] bg-orange-50 p-3.5 text-xs">
                <p className="flex items-center gap-1.5 font-extrabold text-[#EA580C]">
                  <CheckCircle2 className="h-4 w-4" /> Confirmation Required
                </p>
                <p className="mt-1 font-semibold text-[#1F2937]">{pendingAction.summary}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={() => void confirmPendingAction()}
                    className="flex-1 rounded-xl bg-[#14532D] py-2 font-bold text-white disabled:opacity-50"
                  >
                    {confirming ? "Saving..." : "Confirm Action"}
                  </button>
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={() => setPendingAction(null)}
                    className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[#E5E7EB] bg-white p-3">
            {listening && (
              <div className="mb-2 flex items-center justify-center gap-2.5 rounded-xl bg-orange-50 px-3 py-2 text-center text-xs font-bold text-[#EA580C]">
                {recordingMode ? (
                  <>
                    <span className="flex h-4 items-center gap-0.5" aria-hidden>
                      {[0.6, 1, 0.85, 0.95, 0.55].map((m, i) => (
                        <span
                          key={i}
                          className="w-1 rounded-full bg-[#EA580C] transition-all duration-75"
                          style={{ height: `${Math.max(4, Math.round(16 * Math.max(0.2, micLevel) * m))}px` }}
                        />
                      ))}
                    </span>
                    <span>Listening ({recSeconds}s) — auto-stops on pause</span>
                  </>
                ) : (
                  <span className="animate-pulse">{interim || "Listening... Speak clearly now"}</span>
                )}
              </div>
            )}
            {transcribing && (
              <p className="mb-2 flex items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#14532D]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#059669]" /> Understanding your voice...
              </p>
            )}
            {micError && <p className="mb-2 rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-800">{micError}</p>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={transcribing}
                onClick={() => void toggleListen()}
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white shadow transition disabled:opacity-50 ${listening ? "animate-pulse bg-red-600" : "bg-[#EA580C] hover:bg-[#C2410C]"}`}
                aria-label={listening ? "Stop listening" : "Start voice command"}
              >
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
              <form onSubmit={submitForm} className="flex min-w-0 flex-1 items-center gap-1.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={lang === "te" ? "మాట్లాడండి లేదా టైప్ చేయండి..." : lang === "hi" ? "बोलें या टाइप करें..." : "Speak or ask anything..."}
                  className="min-w-0 flex-1 rounded-full border border-[#E5E7EB] bg-[#F8F7F2] px-4 py-2.5 text-xs outline-none focus:border-[#14532D]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || thinking}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-white disabled:opacity-40"
                  aria-label="Send"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
