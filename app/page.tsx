"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  HeartHandshake,
  MapPin,
  Mic,
  Phone,
  Search,
  ShieldCheck,
  Star,
  Store,
  User,
  Wallet,
  Wrench,
} from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";
import { useCoop } from "@/context/CoopContext";
import { CATEGORY_LIST } from "@/lib/cooperative/mockData";

export default function CooperativeHomePage() {
  const { lang, t, vendors, openVoice, isSupabaseMode } = useCoop();
  const featuredVendors = vendors.filter((v) => v.verificationStatus === "verified").slice(0, 6);

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#1F2937]">
      <CoopNavbar />

      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 md:px-8 lg:grid-cols-[1.12fr_0.88fr] lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#059669]/30 bg-emerald-50 px-4 py-1.5 text-xs font-bold text-[#14532D]">
              <ShieldCheck className="h-4 w-4 text-[#059669]" />
              {t("heroBadge")}
            </span>

            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-[#1F2937] sm:text-5xl lg:text-6xl">
              {t("heroHeading1")}
              <span className="block text-[#14532D]">{t("heroHeading2")}</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-[#4B5563] md:text-lg">
              {t("heroSub")}
            </p>

            {/* TWO VERY PROMINENT REGISTRATION CARDS */}
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <Link
                href="/user-register"
                className="group flex flex-col justify-between rounded-2xl border-2 border-[#14532D] bg-[#14532D] p-5 text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#0F3F22]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#059669]">
                    <User className="h-6 w-6" />
                  </div>
                  <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
                </div>
                <div className="mt-4">
                  <p className="text-base font-extrabold uppercase tracking-wide">{t("regUserTitle")}</p>
                  <p className="mt-1 text-xs text-emerald-100">{t("regUserSub")}</p>
                </div>
              </Link>

              <Link
                href="/vendor-register"
                className="group flex flex-col justify-between rounded-2xl border-2 border-[#EA580C] bg-white p-5 text-[#1F2937] shadow-md transition hover:-translate-y-0.5 hover:bg-orange-50"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EA580C] text-white">
                    <Store className="h-6 w-6" />
                  </div>
                  <ArrowRight className="h-5 w-5 text-[#EA580C] transition group-hover:translate-x-1" />
                </div>
                <div className="mt-4">
                  <p className="text-base font-extrabold uppercase tracking-wide text-[#EA580C]">{t("regVendorTitle")}</p>
                  <p className="mt-1 text-xs text-[#4B5563]">{t("regVendorSub")}</p>
                </div>
              </Link>
            </div>

            {/* Secondary Action Row */}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/user-dashboard"
                className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F7F2] px-5 py-2.5 text-sm font-bold text-[#1F2937] transition hover:border-[#14532D]"
              >
                <Search className="h-4 w-4 text-[#14532D]" /> {t("exploreServices")}
              </Link>
              <Link
                href="/user-dashboard?tab=nearby"
                className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8F7F2] px-5 py-2.5 text-sm font-bold text-[#1F2937] transition hover:border-[#14532D]"
              >
                <MapPin className="h-4 w-4 text-[#059669]" /> {t("findWorkersNear")}
              </Link>
              <Link
                href="/user-dashboard?emergency=1"
                className="inline-flex items-center gap-2 rounded-full bg-[#EA580C] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C2410C]"
              >
                <AlertTriangle className="h-4 w-4" /> {t("emergencyBtn")}
              </Link>
            </div>
          </div>

          {/* Right Photography Collage */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-4">
              <div className="overflow-hidden rounded-3xl border border-[#E5E7EB] shadow-md">
                <img src="/images/services/electrician.jpg" alt="Cooperative Electrician" className="aspect-[4/3] w-full object-cover" />
              </div>
              <div className="overflow-hidden rounded-3xl border border-[#E5E7EB] shadow-md">
                <img src="/images/services/carpenter.jpg" alt="Cooperative Carpenter" className="aspect-square w-full object-cover" />
              </div>
            </div>
            <div className="space-y-4 pt-8">
              <div className="overflow-hidden rounded-3xl border border-[#E5E7EB] shadow-md">
                <img src="/images/services/plumber.jpg" alt="Cooperative Plumber" className="aspect-square w-full object-cover" />
              </div>
              <div className="rounded-3xl bg-[#14532D] p-5 text-white shadow-lg">
                <p className="text-3xl font-extrabold text-emerald-300">92%</p>
                <p className="mt-1 text-xs font-semibold text-white/85">Fair net earnings go directly to the worker (demo ledger)</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SERVICE CATEGORIES */}
      <section id="services" className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#059669]">Local Household Services</p>
            <h2 className="mt-1 text-3xl font-extrabold text-[#1F2937] md:text-4xl">Explore Service Categories</h2>
          </div>
          <button
            type="button"
            onClick={() => openVoice()}
            className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2 text-xs font-bold text-[#EA580C] border border-orange-200 hover:bg-orange-100"
          >
            <Mic className="h-4 w-4" /> Ask Voice AI to Find a Worker
          </button>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_LIST.map((cat) => (
            <Link
              key={cat.id}
              href={`/user-dashboard?category=${cat.id}`}
              className="group overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm transition hover:-translate-y-1 hover:border-[#059669] hover:shadow-lg"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#F3F4F6]">
                <img
                  src={cat.image}
                  alt={cat.label.en}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-extrabold text-[#1F2937]">{cat.label[lang]}</h3>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-[#14532D]">
                    From ₹{cat.avgStartPrice}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-[#4B5563]">{cat.description[lang]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. WHY ARTISAN CONNECT */}
      <section id="about" className="border-y border-[#E5E7EB] bg-white py-16">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#059669]">Digital Public Infrastructure</p>
            <h2 className="mt-1 text-3xl font-extrabold text-[#1F2937] md:text-4xl">Why Artisan Connect?</h2>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: BadgeCheck, title: "Verified Workers", desc: "Admin-reviewed demo profiles and cooperative membership badges." },
              { icon: Wallet, title: "Transparent Pricing", desc: "Upfront service rates with zero hidden platform surprises." },
              { icon: ShieldCheck, title: "Secure Payment Flow", desc: "Clear demo ledger tracking gross earnings and net payouts." },
              { icon: HeartHandshake, title: "Worker Welfare", desc: "Automatic welfare & insurance contribution split on every job." },
              { icon: MapPin, title: "Local Availability", desc: "Nearby-first discovery using geolocation and interactive map." },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-[#E5E7EB] bg-[#F8F7F2] p-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14532D] text-white">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-extrabold text-[#1F2937]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-[#4B5563]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED DEMO VENDORS */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#059669]">Demo Directory</p>
            <h2 className="mt-1 text-3xl font-extrabold text-[#1F2937]">Featured Local Professionals</h2>
            <p className="mt-1 text-xs text-[#6B7280]">
              {isSupabaseMode
                ? "Verified local service providers loaded live from Supabase."
                : "Representative sample profiles shown until live database tables are configured."}
            </p>
          </div>
          <Link href="/user-dashboard" className="text-sm font-bold text-[#14532D] hover:underline">
            View All Nearby Workers →
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featuredVendors.map((v) => (
            <Link
              key={v.id}
              href={`/user-dashboard?vendor=${v.id}`}
              className="group flex gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#059669] hover:shadow-md"
            >
              <img src={v.profileImage} alt={v.shopName} className="h-24 w-24 shrink-0 rounded-2xl object-cover transition group-hover:scale-105" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-sm font-extrabold text-[#1F2937]">{v.shopName}</h3>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {v.rating > 0 ? v.rating.toFixed(1) : "New"}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#059669]">{v.ownerName}</p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-[#4B5563]">
                  <MapPin className="h-3 w-3 shrink-0 text-[#EA580C]" />
                  <span className="truncate">{v.locationArea}, {v.city}</span>
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#1F2937]">
                  <Phone className="h-3 w-3 shrink-0 text-[#14532D]" />
                  <span>{v.phone}</span>
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-sm font-extrabold text-[#14532D]">From ₹{v.startingPrice}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${v.available ? "bg-emerald-50 text-[#059669]" : "bg-gray-100 text-gray-600"}`}>
                    {v.isDemo ? "Demo · " : ""}{v.available ? "Available" : "Busy"}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. HOW IT WORKS + VOICE SPOTLIGHT */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-5 pb-16 md:px-8">
        <div className="grid gap-6 overflow-hidden rounded-[32px] bg-[#14532D] p-8 text-white shadow-xl md:p-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold text-emerald-200">
              <Wrench className="h-4 w-4" /> Simple 3-Step Workflow
            </span>
            <h2 className="mt-4 text-3xl font-extrabold md:text-4xl">Speak in Telugu, Hindi, or English — We Handle the Rest.</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-emerald-100">
              Our Voice Action Agent connects straight to live booking and vendor management functions. Ask for a nearby
              plumber below ₹500, or as a vendor say &ldquo;Add a new fan installation service for 300 rupees.&rdquo;
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {[
                "Find an electrician near me",
                "నాకు దగ్గరలో ప్లంబర్ కావాలి",
                "मुझे पास में एक बढ़ई चाहिए",
              ].map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => openVoice(phrase)}
                  className="rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-[#EA580C] hover:border-[#EA580C]"
                >
                  &ldquo;{phrase}&rdquo;
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/15 bg-white/10 p-8 text-center backdrop-blur">
            <button
              type="button"
              onClick={() => openVoice()}
              className="flex h-24 w-24 items-center justify-center rounded-full bg-[#EA580C] text-white shadow-xl transition hover:scale-105"
              aria-label="Launch AI Voice Assistant"
            >
              <Mic className="h-11 w-11" />
            </button>
            <p className="mt-4 text-lg font-extrabold">Tap to Speak</p>
            <p className="mt-1 text-xs text-emerald-100">Separate action handlers for User & Vendor roles</p>
          </div>
        </div>
      </section>

      <CoopFooter />
    </div>
  );
}
