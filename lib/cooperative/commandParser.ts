// Structured multilingual command parser for Artisan Connect.
// Supports English, Telugu (తెలుగు), and Hindi (हिंदी) for BOTH User and Vendor roles.

import type { CoopLang, ServiceCategoryId } from "./types";

const CATEGORY_KEYWORDS: Record<ServiceCategoryId, string[]> = {
  electrician: [
    "electrician", "electrical", "electric", "elek", "fan", "switch", "socket", "wire", "wiring",
    "mcb", "short circuit", "inverter", "power", "light", "bulb", "current",
    "ఎలక్ట్రీషియన్", "ఎలక్ట్రికల్", "ఫ్యాన్", "స్విచ్", "వైరింగ్", "విద్యుత్", "కరెంట్", "లైట్",
    "इलेक्ट्रीशियन", "बिजली", "पंखा", "स्विच", "वायरिंग", "लाइट", "इन्वर्टर",
  ],
  plumber: [
    "plumber", "plumbing", "plambar", "pipe", "tap", "leak", "leakage", "drain", "sink",
    "bathroom", "toilet", "flush", "shower", "water tank", "motor",
    "ప్లంబర్", "ప్లంబింగ్", "పైపు", "నల్లా", "ట్యాప్", "లీకేజీ", "నీరు", "బాత్రూమ్", "సింక్", "డ్రైన్",
    "प्लंबर", "प्लंबिंग", "नल", "पाइप", "लीकेज", "बाथरूम", "टंकी", "नाली", "सिंक",
  ],
  carpenter: [
    "carpenter", "carpentry", "wood", "wooden", "door", "furniture", "shelf", "lock",
    "cupboard", "wardrobe", "hinge", "table", "chair", "bed", "window", "cabinet",
    "వడ్రంగి", "తలుపు", "చెక్క", "ఫర్నిచర్", "బీరువా", "మంచం", "కుర్చీ", "షెల్ఫ్", "తాళం",
    "बढ़ई", "लकड़ी", "दरवाजा", "दरवाज़ा", "फर्नीचर", "अलमारी", "पलंग", "कुर्सी", "ताला",
  ],
  caregiver: [
    "caregiver", "elder", "elderly", "senior", "nurse", "nursing", "patient", "caretaker", "home care", "care",
    "కేర్‌గివర్", "కేర్ గివర్", "వృద్ధుల", "నర్స్", "రోగి", "సంరక్షణ",
    "केयरगिवर", "देखभाल", "नर्स", "बुजुर्ग", "मरीज",
  ],
  painter: [
    "painter", "painting", "paint", "wall", "putty", "waterproof", "waterproofing", "whitewash", "colour", "color",
    "పెయింటర్", "పెయింటింగ్", "పెయింట్", "రంగు", "గోడ", "వాటర్‌ప్రూఫింగ్",
    "पेंटर", "पेंटिंग", "पेंट", "रंग", "पुट्टी", "दीवार", "वॉटरप्रूफिंग",
  ],
  appliance_repair: [
    "appliance", "air conditioner", "ac service", "ac repair", "ac ", "fridge", "refrigerator",
    "washing machine", "geyser", "microwave", "oven", "cooler", "tv repair", "ro purifier", "water purifier",
    "ఉపకరణ", "ఏసీ", "ఫ్రిడ్జ్", "వాషింగ్ మెషీన్", "గీజర్", "మైక్రోవేవ్", "కూలర్",
    "उपकरण", "एसी", "फ्रिज", "वॉशिंग मशीन", "गीज़र", "गीजर", "माइक्रोवेव", "कूलर",
  ],
};

const KNOWN_AREAS: { canonical: string; terms: string[] }[] = [
  { canonical: "Kukatpally", terms: ["kukatpally", "కూకట్‌పల్లి", "కూకట్పల్లి", "कुकटपल्ली"] },
  { canonical: "Miyapur", terms: ["miyapur", "మియాపూర్", "मियापुर"] },
  { canonical: "KPHB", terms: ["kphb", "కెపిహెచ్‌బి", "కేపీహెచ్‌బీ"] },
  { canonical: "Madhapur", terms: ["madhapur", "మాదాపూర్", "माधापुर"] },
  { canonical: "Ameerpet", terms: ["ameerpet", "అమీర్‌పేట్", "अमीरपेट"] },
  { canonical: "Gachibowli", terms: ["gachibowli", "గచ్చిబౌలి", "गच्चीबौली"] },
  { canonical: "Kondapur", terms: ["kondapur", "కొండాపూర్", "कोंडापुर"] },
  { canonical: "Secunderabad", terms: ["secunderabad", "సికింద్రాబాద్", "सिकंदराबाद"] },
  { canonical: "Begumpet", terms: ["begumpet", "బేగంపేట్", "बेगमपेट"] },
  { canonical: "Uppal", terms: ["uppal", "ఉప్పల్", "उप्पल"] },
  { canonical: "Banjara Hills", terms: ["banjara hills", "banjara", "బంజారా హిల్స్", "बंजारा हिल्स"] },
];

export function detectLangFromText(text: string, fallback: CoopLang): CoopLang {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  return fallback;
}

export function extractCategory(text: string): ServiceCategoryId | null {
  // Pad with spaces so short terms like "ac " match cleanly at word boundaries.
  const padded = ` ${text.toLowerCase()} `;
  // Check more specific categories first (appliance_repair before electrician/plumber)
  const order: ServiceCategoryId[] = [
    "appliance_repair",
    "electrician",
    "plumber",
    "carpenter",
    "caregiver",
    "painter",
  ];
  for (const cat of order) {
    if (
      CATEGORY_KEYWORDS[cat].some((w) => {
        const kw = w.toLowerCase();
        // Pure short ASCII words (<=3 chars) require word boundaries to avoid matching inside other words.
        if (/^[a-z ]+$/.test(kw) && kw.trim().length <= 3) {
          return new RegExp(`\\b${kw.trim()}\\b`, "i").test(padded);
        }
        return padded.includes(kw);
      })
    ) {
      return cat;
    }
  }
  return null;
}

export function extractArea(text: string, extraAreas: string[] = []): string | null {
  const lower = text.toLowerCase();
  for (const area of KNOWN_AREAS) {
    if (area.terms.some((t) => lower.includes(t.toLowerCase()))) return area.canonical;
  }
  for (const area of extraAreas) {
    if (area && area.length >= 3 && lower.includes(area.toLowerCase())) return area;
  }
  return null;
}

export function extractPhone(text: string): string | null {
  const digits = text.replace(/[\s-]/g, "");
  const m = digits.match(/(?:\+91)?([6-9]\d{9})/);
  return m ? m[1] : null;
}

export function extractNumber(text: string): number | null {
  // Strip 10-digit phone numbers first so we never grab part of a phone number as a price.
  const cleaned = text.replace(/(?:\+91)?\s*[6-9]\d{9}/g, " ");
  const withCurrency = cleaned.match(/(?:₹|rs\.?|rupees?|inr)\s*(\d{2,6})/i) || cleaned.match(/(\d{2,6})\s*(?:₹|rs\.?|rupees?|inr|రూపాయలు|రూపాయల|रुपये|रुपए)/i);
  if (withCurrency) return Number(withCurrency[1]);
  const contextual = cleaned.match(/(?:for|to|at|price|rate|cost|below|under|less than|max|within|లోపు|కు|కి|में|कम)\s*(\d{2,6})/i);
  if (contextual) return Number(contextual[1]);
  const standalone = cleaned.match(/\b(\d{2,5})\b/);
  return standalone ? Number(standalone[1]) : null;
}

export function extractMaxPrice(text: string): number | null {
  const m = text.match(/(?:below|under|less than|max|maximum|within|upto|up to|లోపు|తక్కువ|कम)\s*(?:₹|rs\.?|rupees?)?\s*(\d{2,6})/i);
  if (m) return Number(m[1]);
  const rev = text.match(/(\d{2,6})\s*(?:rupees?|rs\.?|₹|రూపాయలు|రూపాయల|रुपये|रुपए)?\s*(?:లోపు|से कम|के अंदर|के नीचे|below|under|or less)/i);
  if (rev) return Number(rev[1]);
  return null;
}

export function wantsCheapest(text: string): boolean {
  return /(cheapest|lowest|affordable|budget|cheap|low price|తక్కువ ధర|చౌక|सस्ता|कम कीमत|कम दाम)/i.test(text);
}

export type ParsedUserCommand =
  | { type: "greeting" }
  | { type: "navigate"; target: string; label: string }
  | { type: "book_nearest"; category: ServiceCategoryId | null; area: string | null }
  | { type: "search_vendors"; category: ServiceCategoryId | null; maxPrice: number | null; area: string | null; sortByPrice: boolean; query: string }
  | { type: "show_bookings" }
  | { type: "cancel_booking" }
  | { type: "call_vendor"; category: ServiceCategoryId | null; area: string | null }
  | { type: "emergency"; category: ServiceCategoryId | null; area: string | null }
  | { type: "unknown" };

export type ParsedVendorCommand =
  | { type: "greeting" }
  | { type: "add_service"; title: string; price: number | null; category: ServiceCategoryId | null }
  | { type: "update_price"; category: ServiceCategoryId | null; price: number | null; keyword: string }
  | { type: "show_pending_bookings" }
  | { type: "accept_latest" }
  | { type: "complete_latest" }
  | { type: "set_availability"; available: boolean }
  | { type: "update_phone"; phone: string | null }
  | { type: "show_welfare" }
  | { type: "navigate"; target: string; label: string }
  | { type: "unknown" };

export function parseUserCommand(raw: string, extraAreas: string[] = []): ParsedUserCommand {
  const lower = raw.toLowerCase().trim();
  const category = extractCategory(raw);
  const maxPrice = extractMaxPrice(raw);
  const area = extractArea(raw, extraAreas);
  const sortByPrice = wantsCheapest(raw);

  // Pure greetings
  if (/^(hi|hello|hey|namaste|namaskaram|good morning|good afternoon|good evening|హలో|హాయ్|నమస్కారం|నమస్తే|नमस्ते|हेलो|हाय)[\s!.,?]*$/i.test(lower)) {
    return { type: "greeting" };
  }

  // Cancel booking
  if (/(cancel|రద్దు|रद्द)/i.test(lower) && /(booking|order|appointment|బుకింగ్|ఆర్డర్|बुकिंग)/i.test(lower)) {
    return { type: "cancel_booking" };
  }

  // Emergency dispatch
  if (/(emergency|urgent|immediately|asap|right now|అత్యవసర|తక్షణం|आपातकालीन|तुरंत|इमरजेंसी)/i.test(lower)) {
    return { type: "emergency", category, area };
  }

  // Direct call request
  if (/(call|phone|contact|number|కాల్|ఫోన్|నంబర్|कॉल|फ़ोन|फोन|नंबर)/i.test(lower) && (category || /(vendor|worker|technician|వెండర్|నిపుణుడు|कारीगर|वर्कर)/i.test(lower))) {
    return { type: "call_vendor", category, area };
  }

  // Book nearest / specific category
  if (/(book|hire|schedule|బుక్|बुक)/i.test(lower) && (category || area || /(nearest|near|worker|now|దగ్గర|पास)/i.test(lower))) {
    return { type: "book_nearest", category, area };
  }

  // View user bookings
  if (/(my booking|current booking|bookings|my orders|booking status|నా బుకింగ్|బుకింగ్స్|मेरी बुकिंग|बुकिंग)/i.test(lower)) {
    return { type: "show_bookings" };
  }

  // Simple navigation
  if (/(open|go to|take me to|show me)\s+(my\s+)?(profile|dashboard|map|home|login|register)/i.test(lower)) {
    if (/map/i.test(lower)) return { type: "navigate", target: "/user-dashboard?tab=nearby", label: "Nearby Map" };
    if (/dashboard|profile/i.test(lower)) return { type: "navigate", target: "/user-dashboard", label: "User Dashboard" };
    if (/login|sign in/i.test(lower)) return { type: "navigate", target: "/user-login", label: "User Login" };
    if (/register|sign up/i.test(lower)) return { type: "navigate", target: "/user-register", label: "User Registration" };
    if (/home/i.test(lower)) return { type: "navigate", target: "/", label: "Home" };
  }

  // Search vendors / services — only trigger when it looks like a real search request, NOT a generic "how does this work?" question.
  const isQuestionAboutPlatform = /^(how|what|why|can you explain|who are you|tell me about artisan connect|help)/i.test(lower) && !category && !area && !maxPrice;
  if (!isQuestionAboutPlatform && (category || maxPrice || area || /(find|show|need|want|search|near|looking for|cheapest|కావాలి|దగ్గర|చూపించు|వెతకండి|चाहिए|दिखाओ|पास|खोजो)/i.test(lower))) {
    // Exclude bare "help" / "show help" style phrases
    if (/(find|show|need|want|search|near|looking for|cheapest|కావాలి|దగ్గర|చూపించు|चाहिए|दिखाओ|पास|खोजो)/i.test(lower) || category || maxPrice || area) {
      return { type: "search_vendors", category, maxPrice, area, sortByPrice, query: raw };
    }
  }

  return { type: "unknown" };
}

export function parseVendorCommand(raw: string): ParsedVendorCommand {
  const lower = raw.toLowerCase().trim();
  const category = extractCategory(raw);

  if (/^(hi|hello|hey|namaste|namaskaram|హలో|హాయ్|నమస్కారం|నమస్తే|नमस्ते|हेलो|हाय)[\s!.,?]*$/i.test(lower)) {
    return { type: "greeting" };
  }

  if (/(phone|mobile|contact|number|ఫోన్|నంబర్|फोन|नंबर)/i.test(lower) && /(update|change|set|edit|new|మార్చు|बदल)/i.test(lower)) {
    return { type: "update_phone", phone: extractPhone(raw) };
  }
  if (/(unavailable|offline|busy|not available|close shop|turn off|అందుబాటులో లేదు|అవకాశం లేదు|उपलब्ध नहीं|बंद)/i.test(lower)) {
    return { type: "set_availability", available: false };
  }
  if (/(available|online|open shop|turn on|అందుబాటులో|उपलब्ध)/i.test(lower) && /(availability|status|change|set|mark|make|go|మార్చు|बदल|कर)/i.test(lower)) {
    return { type: "set_availability", available: true };
  }
  if (/(accept|confirm|approve|అంగీకరించు|स्वीकार)/i.test(lower) && !/(service|price)/i.test(lower)) {
    return { type: "accept_latest" };
  }
  if (/(complete|completed|done|finish|mark done|పూర్తి|पूरा|समाप्त)/i.test(lower)) {
    return { type: "complete_latest" };
  }
  if (/(pending|bookings|requests|orders|బుకింగ్|పెండింగ్|बुकिंग)/i.test(lower)) {
    return { type: "show_pending_bookings" };
  }
  if (/(welfare|ledger|earnings|insurance|payout|income|ఆదాయం|సంక్షేమ|कमाई|बीमा)/i.test(lower) && !/^(how|what|why|when|explain)\b/i.test(lower)) {
    return { type: "show_welfare" };
  }
  if (/(price|rate|cost|charge|ధర|రేటు|कीमत|दाम)/i.test(lower) && /(change|update|set|edit|increase|decrease|make|మార్చు|बदल)/i.test(lower)) {
    return { type: "update_price", category, price: extractNumber(raw), keyword: raw };
  }
  if (/(add|new|create|list|publish|జోడించు|కొత్త|जोड़|नया|नई)/i.test(lower)) {
    const cleaned = raw
      .replace(/(?:\+91)?\s*[6-9]\d{9}/g, " ")
      .replace(/\b(add|create|list|publish|a|an|my|new|service|item|for|at|price|rs\.?|rupees?|inr|జోడించు|కొత్త|సేవ|जोड़ो|जोड़ें|नया|नई|सेवा|रुपये|रुपए|में)\b/gi, " ")
      .replace(/[₹\d]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const title = cleaned.length >= 3
      ? cleaned.replace(/\b\w/g, (c) => c.toUpperCase())
      : "New Service";
    return { type: "add_service", title, price: extractNumber(raw), category };
  }
  if (/(open|go to)\s+(my\s+)?(dashboard|profile|services|bookings)/i.test(lower)) {
    return { type: "navigate", target: "/vendor-dashboard", label: "Vendor Dashboard" };
  }
  return { type: "unknown" };
}
