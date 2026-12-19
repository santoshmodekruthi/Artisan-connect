import type { CoopLang } from "./types";

const DICT: Record<string, Record<CoopLang, string>> = {
  brandName: { en: "Artisan Connect", te: "ఆర్టిసన్ కనెక్ట్", hi: "आर्टिज़न कनेक्ट" },
  navHome: { en: "Home", te: "హోమ్", hi: "होम" },
  navServices: { en: "Services", te: "సేవలు", hi: "सेवाएँ" },
  navHowItWorks: { en: "How It Works", te: "ఎలా పనిచేస్తుంది", hi: "यह कैसे काम करता है" },
  navAbout: { en: "About", te: "గురించి", hi: "हमारे बारे में" },
  navLogin: { en: "Login", te: "లాగిన్", hi: "लॉगिन" },
  navVoice: { en: "AI Voice", te: "AI వాయిస్", hi: "AI वॉइस" },
  heroBadge: { en: "Worker-Owned Digital Public Infrastructure", te: "సహకార డిజిటల్ ప్రజా వేదిక", hi: "सहकारी डिजिटल सेवा प्लेटफ़ॉर्म" },
  heroHeading1: { en: "Trusted Local Services,", te: "నమ్మకమైన స్థానిక సేవలు,", hi: "भरोसेमंद स्थानीय सेवाएँ," },
  heroHeading2: { en: "Powered by Our Cooperative.", te: "మన సహకార శక్తితో.", hi: "हमारी सहकारी शक्ति से।" },
  heroSub: {
    en: "Find verified electricians, plumbers, carpenters and skilled professionals near you. Book trusted workers, pay transparently and support local communities.",
    te: "మీ దగ్గర ఉన్న ధృవీకరించబడిన ఎలక్ట్రీషియన్లు, ప్లంబర్లు, వడ్రంగులు మరియు నైపుణ్యం గల నిపుణులను కనుగొనండి.",
    hi: "अपने पास सत्यापित इलेक्ट्रीशियन, प्लंबर, बढ़ई और कुशल कारीगर खोजें। पारदर्शी कीमत पर बुक करें।",
  },
  regUserTitle: { en: "Register as User", te: "వినియోగదారుగా నమోదు", hi: "उपयोगकर्ता पंजीकरण" },
  regUserSub: { en: "Find and book trusted local services.", te: "నమ్మకమైన స్థానిక సేవలను బుక్ చేయండి.", hi: "भरोसेमंद स्थानीय सेवाएँ खोजें और बुक करें।" },
  regVendorTitle: { en: "Register as Vendor", te: "వెండర్‌గా నమోదు", hi: "विक्रेता / कारीगर पंजीकरण" },
  regVendorSub: { en: "List your skills and grow your business.", te: "మీ నైపుణ్యాలను నమోదు చేసి ఆదాయం పెంచుకోండి.", hi: "अपना कौशल सूचीबद्ध करें और व्यवसाय बढ़ाएँ।" },
  exploreServices: { en: "Explore Services", te: "సేవలను చూడండి", hi: "सेवाएँ देखें" },
  findWorkersNear: { en: "Find Workers Near Me", te: "నా దగ్గరి నిపుణులు", hi: "मेरे पास कारीगर खोजें" },
  emergencyBtn: { en: "Emergency Service", te: "అత్యవసర సేవ", hi: "आपातकालीन सेवा" },
  bookNow: { en: "Book Now", te: "బుక్ చేయండి", hi: "अभी बुक करें" },
  callVendor: { en: "Call Vendor", te: "కాల్ చేయండి", hi: "कॉल करें" },
  viewDetails: { en: "View Details", te: "వివరాలు చూడండి", hi: "विवरण देखें" },
  verified: { en: "Verified (Demo)", te: "ధృవీకరించబడింది", hi: "सत्यापित (डेमो)" },
  available: { en: "Available", te: "అందుబాటులో", hi: "उपलब्ध" },
  unavailable: { en: "Unavailable", te: "అందుబాటులో లేదు", hi: "उपलब्ध नहीं" },
  logout: { en: "Logout", te: "లాగౌట్", hi: "लॉगआउट" },
  confirmBooking: { en: "Confirm Booking", te: "బుకింగ్ నిర్ధారించండి", hi: "बुकिंग की पुष्टि करें" },
  cancel: { en: "Cancel", te: "రద్దు చేయి", hi: "रद्द करें" },
  save: { en: "Save Changes", te: "మార్పులు సేవ్ చేయి", hi: "बदलाव सहेजें" },
  pending: { en: "Pending", te: "పెండింగ్", hi: "लंबित" },
  accepted: { en: "Accepted", te: "అంగీకరించబడింది", hi: "स्वीकृत" },
  worker_assigned: { en: "Worker Assigned", te: "కార్మికుడు కేటాయించబడ్డారు", hi: "कारीगर नियुक्त" },
  on_the_way: { en: "On the Way", te: "దారిలో ఉన్నారు", hi: "रास्ते में" },
  in_progress: { en: "In Progress", te: "పని జరుగుతోంది", hi: "कार्य प्रगति पर" },
  completed: { en: "Completed", te: "పూర్తయింది", hi: "पूर्ण" },
  cancelled: { en: "Cancelled", te: "రద్దు చేయబడింది", hi: "रद्द" },
  rejected: { en: "Rejected", te: "తిరస్కరించబడింది", hi: "अस्वीकृत" },
};

export function ct(key: string, lang: CoopLang): string {
  const entry = DICT[key];
  if (!entry) return key;
  return entry[lang] || entry.en;
}
