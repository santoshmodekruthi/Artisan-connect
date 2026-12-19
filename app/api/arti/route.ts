import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { queryProducts, readDb, toPublicVendor } from "@/lib/db/store";
import type { SupportedLang } from "@/lib/db/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ArtiIntent =
  | "product_search"
  | "artisan_location"
  | "vendor_register"
  | "add_product"
  | "navigate"
  | "help"
  | "greeting";

export interface ArtiRequestBody {
  message: string;
  lang?: SupportedLang;
}

const LOCATIONS_KEYWORDS = [
  "visakhapatnam", "vizag", "విశాఖపట్నం", "విశాఖ", "विशाखापत्तनम",
  "kondapalli", "కొండపల్లి", "कोंडापल्ली",
  "vijayawada", "విజయవాడ", "ntr",
  "jaipur", "జైపూర్", "जयपुर",
  "bagru", "బగ్రు",
  "varanasi", "వారణాసి", "बनारस", "वाराणसी", "banaras",
  "madhubani", "మధుబని", "मधुबनी",
  "gangtok", "గాంగ్టక్", "గ్యాంగ్‌టక్", "गंगटोक",
  "bhuj", "భుజ్", "भुज", "kutch",
  "andhra pradesh", "andhra", "ఆంధ్రప్రదేశ్",
  "rajasthan", "రాజస్థాన్", "राजस्थान",
  "bihar", "బీహార్", "बिहार",
  "gujarat", "గుజరాత్", "गुजरात",
  "sikkim", "సిక్కిం", "सिक्किम",
  "uttar pradesh", "bheemunipatnam",
];

const VENDOR_REGISTER_TERMS = [
  "sell my", "want to sell", "become an artisan", "register as artisan", "register as vendor", "vendor registration",
  "open a shop", "sell handmade", "sell products", "join as artisan", "sell online",
  "అమ్మాలి", "అమ్మాలనుకుంటున్నాను", "అమ్మడానికి", "కళాకారుడిగా", "వెండర్ రిజిస్ట్రేషన్", "నా వస్తువులు అమ్మ",
  "बेचना चाहता", "बेचना चाहती", "बेचना है", "कारीगर बनना", "विक्रेता पंजीकरण", "दुकान खोलना",
];

const ADD_PRODUCT_TERMS = [
  "add a product", "add product", "upload product", "add new product", "add a handmade", "list a product",
  "want to add", "post a product", "upload my", "new listing",
  "కొత్త వస్తువు", "వస్తువు జోడించ", "ప్రొడక్ట్ జోడించ", "ఉత్పత్తి జోడించ", "అప్లోడ్ చేయాలి",
  "नया प्रोडक्ट", "उत्पाद जोड़ें", "प्रोडक्ट जोड़ना", "सामान जोड़", "अपलोड करना",
];

const GREETING_TERMS = ["hello", "hi", "hey", "namaste", "namaskaram", "నమస్కారం", "హలో", "హాయ్", "नमस्ते", "हेलो"];

const HELP_TERMS = ["help", "how to", "how does", "support", "payment", "delivery", "shipping", "contact", "సహాయం", "ఎలా", "మदत", "मदद", "कैसे"];

const CATEGORY_MAP: { slug: string; label: Record<SupportedLang, string>; terms: string[] }[] = [
  {
    slug: "handmade-bags",
    label: { en: "handmade bags", te: "హ్యాండ్ మేడ్ బ్యాగ్స్", hi: "हस्तनिर्मित बैग" },
    terms: ["bag", "bags", "tote", "sling", "jute", "హ్యాండ్ మేడ్ బ్యాగ్స్", "బ్యాగ్", "బ్యాగులు", "बैग", "थैला", "झोला"],
  },
  {
    slug: "handmade-pottery",
    label: { en: "handmade clay pots", te: "మట్టి కుండలు", hi: "मिट्टी के बर्तन" },
    terms: ["pot", "pots", "clay", "matka", "terracotta", "pottery", "matti kunda", "మట్టి కుండలు", "మట్టి కుండ", "కుండలు", "కుండ", "मिट्टी के बर्तन", "मिट्टी", "मटका", "कुंड"],
  },
  {
    slug: "traditional-toys",
    label: { en: "traditional wooden toys", te: "సాంప్రదాయ బొమ్మలు", hi: "पारंपरिक खिलौने" },
    terms: ["toy", "toys", "wooden toy", "kondapalli", "doll", "బొమ్మ", "బొమ్మలు", "కొండపల్లి", "खिलौना", "खिलौने"],
  },
  {
    slug: "wooden-handicrafts",
    label: { en: "wooden handicrafts", te: "చెక్క హస్తకళలు", hi: "लकड़ी के हस्तशिल्प" },
    terms: ["wood", "wooden", "carved", "elephant", "rosewood", "teak", "చెక్క", "ఏనుగు", "लकड़ी", "हाथी"],
  },
  {
    slug: "handmade-jewellery",
    label: { en: "handmade jewellery", te: "చేతి ఆభరణాలు", hi: "हस्तनिर्मित आभूषण" },
    terms: ["jewellery", "jewelry", "necklace", "earring", "earrings", "ఆభరణాలు", "నెక్లెస్", "आभूषण", "हार", "गहने"],
  },
  {
    slug: "handloom-and-textiles",
    label: { en: "handloom textiles", te: "చేనేత వస్త్రాలు", hi: "हथकरघा वस्त्र" },
    terms: ["handloom", "saree", "stole", "dupatta", "silk", "banarasi", "textile", "చేనేత", "చీర", "వస్త్రాలు", "हथकरघा", "दुपट्टा", "साड़ी"],
  },
  {
    slug: "traditional-paintings",
    label: { en: "traditional paintings", te: "సాంప్రదాయ చిత్రాలు", hi: "पारंपरिक चित्रकला" },
    terms: ["painting", "paintings", "madhubani", "mithila", "art", "చిత్రం", "చిత్రాలు", "పెయింటింగ్", "चित्र", "पेंटिंग", "मधुबनी"],
  },
  {
    slug: "bamboo-crafts",
    label: { en: "bamboo crafts", te: "వెదురు కళాఖండాలు", hi: "बांस के शिल्प" },
    terms: ["bamboo", "cane", "basket", "baskets", "వెదురు", "బుట్ట", "बांस", "टोकरी"],
  },
  {
    slug: "home-decor",
    label: { en: "home decor", te: "ఇంటి అలంకరణ", hi: "घर की सजावट" },
    terms: ["decor", "cushion", "wall hanging", "vase", "అలంకరణ", "सजावट"],
  },
  {
    slug: "eco-friendly-products",
    label: { en: "eco-friendly products", te: "పర్యావరణ అనుకూల వస్తువులు", hi: "पर्यावरण के अनुकूल उत्पाद" },
    terms: ["eco", "eco-friendly", "coconut", "sustainable", "పర్యావరణ", "కొబ్బరి", "पर्यावरण"],
  },
];

function normalizeLocation(term: string): string {
  const map: Record<string, string> = {
    vizag: "Visakhapatnam",
    "విశాఖపట్నం": "Visakhapatnam",
    "విశాఖ": "Visakhapatnam",
    "विशाखापत्तनम": "Visakhapatnam",
    "కొండపల్లి": "Kondapalli",
    "कोंडापल्ली": "Kondapalli",
    "జైపూర్": "Jaipur",
    "जयपुर": "Jaipur",
    "వారణాసి": "Varanasi",
    "वाराणसी": "Varanasi",
    "बनारस": "Varanasi",
    banaras: "Varanasi",
    "మధుబని": "Madhubani",
    "मधुबनी": "Madhubani",
    "గాంగ్టక్": "Gangtok",
    "गंगटोक": "Gangtok",
    "భుజ్": "Bhuj",
    "भुज": "Bhuj",
    "ఆంధ్రప్రదేశ్": "Andhra Pradesh",
    "రాజస్థాన్": "Rajasthan",
    "राजस्थान": "Rajasthan",
    "బీహార్": "Bihar",
    "बिहार": "Bihar",
    "గుజరాత్": "Gujarat",
    "गुजरात": "Gujarat",
    "సిక్కిం": "Sikkim",
    "सिक्किम": "Sikkim",
  };
  return map[term] || term;
}

function detectLanguage(text: string, preferred: SupportedLang): SupportedLang {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return preferred;
}

function extractMaxPrice(text: string): number | undefined {
  const match = text.match(/(?:under|below|less than|లోపు|कम)\s*₹?\s*(\d{2,6})/i);
  if (match) return Number(match[1]);
  return undefined;
}

async function maybePolishWithGemini(
  message: string,
  lang: SupportedLang,
  contextSummary: string,
  fallbackReply: string,
): Promise<{ reply: string; source: "gemini" | "smart-engine" }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { reply: fallbackReply, source: "smart-engine" };
  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: process.env.GEMINI_API_VERSION || "v1beta" } });
    const langName = lang === "te" ? "Telugu (Telugu script)" : lang === "hi" ? "Hindi (Devanagari script)" : "English";
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-flash-latest",
      contents: message,
      config: {
        systemInstruction: `You are ARTI, the warm, friendly voice assistant for Artisan Connect, an Indian handmade crafts marketplace built for users with low literacy.
Reply in ${langName} ONLY in 1 to 2 short spoken sentences (under 40 words). Plain text only, no markdown, no bullets.
Use ONLY these factual results from our database:\n${contextSummary}\nDefault phrasing hint: ${fallbackReply}`,
        temperature: 0.35,
        maxOutputTokens: 200,
      },
    });
    const text = response.text?.replace(/\*\*/g, "").trim();
    if (text) return { reply: text, source: "gemini" };
  } catch (err) {
    console.warn("[arti] Gemini fallback:", err instanceof Error ? err.message : err);
  }
  return { reply: fallbackReply, source: "smart-engine" };
}

export async function POST(request: NextRequest) {
  let body: ArtiRequestBody;
  try {
    body = (await request.json()) as ArtiRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const message = (body.message || "").trim().slice(0, 500);
  if (!message) {
    return NextResponse.json({ error: "Please speak or type a message." }, { status: 400 });
  }

  const requestedLang: SupportedLang = body.lang === "te" || body.lang === "hi" ? body.lang : "en";
  const lang = detectLanguage(message, requestedLang);
  const lower = message.toLowerCase();
  const db = await readDb();

  // 1. Add product intent (check BEFORE vendor registration so "add a wooden toy" triggers upload guide)
  if (ADD_PRODUCT_TERMS.some((term) => lower.includes(term))) {
    const matchedCat = CATEGORY_MAP.find((c) => c.terms.some((t) => lower.includes(t)));
    const replyMap: Record<SupportedLang, string> = {
      en: matchedCat
        ? `Sure! I can help you add a ${matchedCat.label.en} product. Let's fill it one step at a time. What is the price of your product in rupees?`
        : "Sure! I can help you upload your handmade product. Let's do it step by step. What is the name of your product?",
      te: matchedCat
        ? `తప్పకుండా! నేను మీ ${matchedCat.label.te} వస్తువును జోడించడంలో సహాయం చేస్తాను. దీని ధర ఎంత రూపాయలు?`
        : "తప్పకుండా! మీ చేతి వస్తువును జోడించడంలో నేను సహాయం చేస్తాను. మీ వస్తువు పేరు ఏమిటి?",
      hi: matchedCat
        ? `ज़रूर! मैं आपका ${matchedCat.label.hi} उत्पाद जोड़ने में मदद करूँगा। इसकी कीमत कितने रुपये है?`
        : "ज़रूर! मैं आपका हस्तनिर्मित उत्पाद जोड़ने में मदद करूँगा। आपके उत्पाद का नाम क्या है?",
    };
    return NextResponse.json({
      intent: "add_product" satisfies ArtiIntent,
      lang,
      reply: replyMap[lang],
      flow: "add_product",
      prefill: matchedCat ? { categorySlug: matchedCat.slug, title: message.replace(/i want to add|add a|add new|upload/gi, "").trim() } : {},
      actions: [{ label: lang === "te" ? "వెండర్ డాష్‌బోర్డ్" : lang === "hi" ? "विक्रेता डैशबोर्ड" : "Open Vendor Dashboard", href: "/vendor/dashboard" }],
      source: "smart-engine",
    });
  }

  // 2. Vendor registration intent
  if (VENDOR_REGISTER_TERMS.some((term) => lower.includes(term))) {
    const replyMap: Record<SupportedLang, string> = {
      en: "Welcome! I can help you register as an artisan. What is your full name?",
      te: "స్వాగతం! కళాకారుడిగా నమోదు చేసుకోవడంలో నేను సహాయం చేస్తాను. మీ పూర్తి పేరు ఏమిటి?",
      hi: "स्वागत है! कारीगर के रूप में पंजीकरण में मैं आपकी मदद करूँगा। आपका पूरा नाम क्या है?",
    };
    return NextResponse.json({
      intent: "vendor_register" satisfies ArtiIntent,
      lang,
      reply: replyMap[lang],
      flow: "vendor_register",
      actions: [{ label: lang === "te" ? "నమోదు ఫారమ్" : lang === "hi" ? "पंजीकरण फ़ॉर्म" : "Open Vendor Registration", href: "/register?role=vendor" }],
      source: "smart-engine",
    });
  }

  // 3. Direct navigation commands
  const navRules: { terms: string[]; href: string; label: Record<SupportedLang, string> }[] = [
    { terms: ["open cart", "my cart", "show cart", "కార్ట్", "कार्ट"], href: "/marketplace?tab=cart", label: { en: "Cart", te: "కార్ట్", hi: "कार्ट" } },
    { terms: ["open wishlist", "my wishlist", "favorites", "ఇష్టమైనవి", "पसंदीदा"], href: "/customer/dashboard", label: { en: "Wishlist", te: "ఇష్టమైనవి", hi: "पसंदीदा" } },
    { terms: ["open marketplace", "explore products", "all products", "show products", "అన్ని వస్తువులు", "सभी उत्पाद"], href: "/marketplace", label: { en: "Marketplace", te: "మార్కెట్‌ప్లేస్", hi: "मार्केटप्लेस" } },
    { terms: ["open orders", "my orders", "order history", "ఆర్డర్లు", "ऑर्डर"], href: "/customer/dashboard", label: { en: "Orders", te: "ఆర్డర్లు", hi: "ऑर्डर" } },
    { terms: ["open admin", "admin dashboard"], href: "/admin/dashboard", label: { en: "Admin Dashboard", te: "అడ్మిన్", hi: "एडमिन" } },
    { terms: ["open dashboard", "vendor dashboard", "డాష్‌బోర్డ్", "डैशबोर्ड"], href: "/vendor/dashboard", label: { en: "Dashboard", te: "డాష్‌బోర్డ్", hi: "डैशबोर्ड" } },
    { terms: ["login", "sign in", "లాగిన్", "लॉगिन"], href: "/login", label: { en: "Login", te: "లాగిన్", hi: "लॉगिन" } },
  ];
  const matchedNav = navRules.find((r) => r.terms.some((t) => lower.includes(t)));
  if (matchedNav) {
    const replyMap: Record<SupportedLang, string> = {
      en: `Opening ${matchedNav.label.en} for you.`,
      te: `మీ కోసం ${matchedNav.label.te} తెరుస్తున్నాను.`,
      hi: `आपके लिए ${matchedNav.label.hi} खोल रहा हूँ।`,
    };
    return NextResponse.json({
      intent: "navigate" satisfies ArtiIntent,
      lang,
      reply: replyMap[lang],
      navigateTo: matchedNav.href,
      actions: [{ label: matchedNav.label[lang], href: matchedNav.href }],
      source: "smart-engine",
    });
  }

  // 4. Location-based artisan discovery
  const matchedLocTerm = LOCATIONS_KEYWORDS.find((loc) => lower.includes(loc));
  const asksForArtisans = /(artisan|vendor|seller|shop|maker|near|కళాకారుల|దుకాణం|कारीगर|दुकान)/i.test(message);
  if (matchedLocTerm && (asksForArtisans || !CATEGORY_MAP.some((c) => c.terms.some((t) => lower.includes(t))))) {
    const locName = normalizeLocation(matchedLocTerm);
    const matchingVendors = db.vendors
      .filter((v) => v.status === "approved" && `${v.city} ${v.district} ${v.state}`.toLowerCase().includes(locName.toLowerCase()))
      .map((v) => ({
        ...toPublicVendor(v, false),
        productCount: db.products.filter((p) => p.vendorId === v.id && p.isPublished).length,
      }));
    const localProducts = queryProducts(db, { q: locName }).slice(0, 6);

    const fallback: Record<SupportedLang, string> = {
      en: matchingVendors.length
        ? `I found ${matchingVendors.length} artisan ${matchingVendors.length === 1 ? "studio" : "studios"} near ${locName}. You can view their handmade products or contact them directly.`
        : `I didn't find any artisans listed near ${locName} yet. Here are all our handmade categories instead.`,
      te: matchingVendors.length
        ? `${locName} దగ్గర ${matchingVendors.length} కళాకారుల దుకాణాలు కనిపించాయి. వారి చేతి వస్తువులను చూడండి.`
        : `${locName} దగ్గర ఇంకా కళాకారులు నమోదు కాలేదు. అన్ని ఉత్పత్తులను చూడవచ్చు.`,
      hi: matchingVendors.length
        ? `${locName} के पास ${matchingVendors.length} कारीगर मिले हैं। आप उनके हस्तनिर्मित उत्पाद देख सकते हैं।`
        : `${locName} के पास अभी कोई कारीगर उपलब्ध नहीं है।`,
    };
    const polished = await maybePolishWithGemini(
      message,
      lang,
      `Found ${matchingVendors.length} vendors near ${locName}: ${matchingVendors.map((v) => v.shopName).join(", ")}`,
      fallback[lang],
    );
    return NextResponse.json({
      intent: "artisan_location" satisfies ArtiIntent,
      lang,
      reply: polished.reply,
      vendors: matchingVendors,
      products: localProducts,
      searchUrl: `/artisans?location=${encodeURIComponent(locName)}`,
      actions: [{ label: lang === "te" ? "అన్ని కళాకారులు" : lang === "hi" ? "सभी कारीगर" : "Explore Artisans", href: `/artisans?location=${encodeURIComponent(locName)}` }],
      source: polished.source,
    });
  }

  // 5. Greeting
  if (GREETING_TERMS.some((term) => lower === term || lower.startsWith(`${term} `)) && message.split(/\s+/).length <= 3) {
    const replyMap: Record<SupportedLang, string> = {
      en: "Namaste! I am ARTI, your smart artisan assistant. Say what handmade product you want, find artisans near you, or say 'I want to sell' to register as an artisan.",
      te: "నమస్కారం! నేను ఆర్టి (ARTI), మీ స్మార్ట్ కళా సహాయకుడు. మీకు ఏ చేతి వస్తువు కావాలో చెప్పండి, లేదా 'నాకు వస్తువులు అమ్మాలి' అని చెప్పండి.",
      hi: "नमस्ते! मैं आरती (ARTI) हूँ, आपका स्मार्ट कारीगर सहायक। बताइए कौन सा हस्तनिर्मित उत्पाद चाहिए, या 'मुझे बेचना है' कहिए।",
    };
    return NextResponse.json({
      intent: "greeting" satisfies ArtiIntent,
      lang,
      reply: replyMap[lang],
      source: "smart-engine",
    });
  }

  // 6. Help / Support
  if (HELP_TERMS.some((term) => lower.includes(term)) && !CATEGORY_MAP.some((c) => c.terms.some((t) => lower.includes(t)))) {
    const replyMap: Record<SupportedLang, string> = {
      en: "You can tap the microphone and ask for handmade bags, clay pots, wooden toys, or artisans near your city. Artisans can register easily and upload products using voice guidance.",
      te: "మైక్ బటన్ నొక్కి బ్యాగులు, మట్టి కుండలు, చెక్క బొమ్మలు లేదా మీ ఊరి కళాకారుల గురించి అడగవచ్చు. కళాకారులు వాయిస్ ద్వారా నమోదు చేసుకోవచ్చు.",
      hi: "माइक बटन दबाकर बैग, मिट्टी के बर्तन, लकड़ी के खिलौने या अपने शहर के कारीगर खोज सकते हैं। कारीगर आवाज़ से भी पंजीकरण कर सकते हैं।",
    };
    return NextResponse.json({
      intent: "help" satisfies ArtiIntent,
      lang,
      reply: replyMap[lang],
      actions: [
        { label: lang === "te" ? "ఉత్పత్తులు చూడండి" : lang === "hi" ? "उत्पाद देखें" : "Explore Marketplace", href: "/marketplace" },
        { label: lang === "te" ? "కళాకారుడిగా చేరండి" : lang === "hi" ? "कारीगर बनें" : "Become an Artisan", href: "/register?role=vendor" },
      ],
      source: "smart-engine",
    });
  }

  // 7. Product Search (uses the exact same marketplace search engine!)
  const matchedCat = CATEGORY_MAP.find((c) => c.terms.some((t) => lower.includes(t)));
  const maxPrice = extractMaxPrice(message);
  const locTerm = matchedLocTerm ? normalizeLocation(matchedLocTerm) : undefined;

  let found = queryProducts(db, {
    ...(matchedCat ? { category: matchedCat.slug } : { q: message }),
    ...(locTerm ? { district: locTerm } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    availableOnly: true,
    sort: "rating",
  });

  if (found.length === 0 && matchedCat && locTerm) {
    found = queryProducts(db, { category: matchedCat.slug, availableOnly: true, sort: "rating" });
  }
  if (found.length === 0 && !matchedCat) {
    found = queryProducts(db, { q: message, sort: "rating" });
  }

  const label = matchedCat ? matchedCat.label[lang] : message;
  const top = found.slice(0, 6);
  const searchUrl = matchedCat
    ? `/marketplace?category=${encodeURIComponent(matchedCat.slug)}${maxPrice ? `&maxPrice=${maxPrice}` : ""}`
    : `/marketplace?q=${encodeURIComponent(message)}`;

  const fallback: Record<SupportedLang, string> = found.length
    ? {
        en: `Sure! I found ${found.length} ${label} available right now. Here are the best matches with prices and artisan details.`,
        te: `తప్పకుండా! నాకు ${found.length} ${label} కనిపించాయి. ధరలు మరియు కళాకారుల వివరాలతో ఇక్కడ చూడండి.`,
        hi: `ज़रूर! मुझे ${found.length} ${label} मिले हैं। कीमत और कारीगर की जानकारी के साथ यहाँ देखिए।`,
      }
    : {
        en: `I couldn't find exact matches for "${message}". Try saying "handmade bags", "clay pots", "wooden toys", or "artisans near Visakhapatnam".`,
        te: `"${message}" కోసం సరిపోయే వస్తువులు కనిపించలేదు. "హ్యాండ్ మేడ్ బ్యాగ్స్", "మట్టి కుండలు", లేదా "చెక్క బొమ్మలు" అని చెప్పి చూడండి.`,
        hi: `"${message}" के लिए कोई उत्पाद नहीं मिला। "हस्तनिर्मित बैग", "मिट्टी के बर्तन", या "लकड़ी के खिलौने" बोलकर देखें।`,
      };

  const polished = await maybePolishWithGemini(
    message,
    lang,
    top.length
      ? top.map((p) => `${p.title} - ₹${p.price} by ${p.vendor.artisanName} (${p.city}, ${p.state})`).join("; ")
      : "No matching products found.",
    fallback[lang],
  );

  return NextResponse.json({
    intent: "product_search" satisfies ArtiIntent,
    lang,
    reply: polished.reply,
    products: top,
    totalMatches: found.length,
    searchUrl,
    actions: [
      {
        label: lang === "te" ? "అన్నీ మార్కెట్‌లో చూడండి" : lang === "hi" ? "मार्केटप्लेस में सभी देखें" : "View All Matches",
        href: searchUrl,
      },
    ],
    source: polished.source,
  });
}
