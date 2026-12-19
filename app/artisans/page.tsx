"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Award, MapPin, Mic, Search, Star } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

interface VendorListItem {
  id: string;
  artisanName: string;
  shopName: string;
  state: string;
  district: string;
  city: string;
  category: string;
  description: string;
  profilePhoto: string;
  yearsOfExperience: number;
  isDemo: boolean;
  rating: number;
  reviewCount: number;
  productCount: number;
}

function ArtisansContent() {
  const params = useSearchParams();
  const [location, setLocation] = useState(params.get("location") || "");
  const [q, setQ] = useState(params.get("q") || "");
  const [vendors, setVendors] = useState<VendorListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const sp = new URLSearchParams();
    if (location.trim()) sp.set("location", location.trim());
    if (q.trim()) sp.set("q", q.trim());
    fetch(`/api/vendors?${sp.toString()}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setVendors(data.vendors || []))
      .finally(() => setLoading(false));
  }, [location, q]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <div className="rounded-3xl border border-[#E4D5C3] bg-white p-6 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2410C]">Location-Based Discovery</p>
        <h1 className="mt-1 font-display text-3xl font-bold">Find Artisans Near You</h1>
        <p className="mt-1 text-sm text-[#6B5446]">Search by city, district, state, or craft type — or ask ARTI aloud.</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="flex items-center gap-2 rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4">
            <Search className="h-4 w-4 text-[#9A3F1F]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Artisan name or craft (e.g., Pottery)" className="w-full bg-transparent py-3 text-sm outline-none" />
          </label>
          <label className="flex items-center gap-2 rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4">
            <MapPin className="h-4 w-4 text-[#9A3F1F]" />
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, district, or state (e.g., Visakhapatnam)" className="w-full bg-transparent py-3 text-sm outline-none" />
          </label>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("arti:open", { detail: { autoListen: true } }))}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-5 py-3 text-sm font-bold text-white"
          >
            <Mic className="h-4 w-4" /> Voice Search
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {["Visakhapatnam", "Kondapalli", "Jaipur", "Varanasi", "Madhubani", "Gangtok", "Bhuj"].map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setLocation(location === city ? "" : city)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                location === city ? "bg-[#2A1A10] text-white" : "bg-[#FAF6F1] text-[#6F4E37] hover:bg-[#F1E2D0]"
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <div key={i} className="h-52 animate-pulse rounded-3xl bg-[#F1E2D0]/70" />)}
        </div>
      ) : vendors.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-[#E4D5C3] bg-white p-12 text-center">
          <h2 className="text-xl font-bold">No artisans found for this location</h2>
          <button type="button" onClick={() => { setLocation(""); setQ(""); }} className="mt-4 rounded-full bg-[#C2410C] px-5 py-2 text-sm font-bold text-white">
            Show All Artisans
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {vendors.map((v) => (
            <Link key={v.id} href={`/shop/${v.id}`} className="group flex flex-col rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#C2410C]">
              <div className="flex items-start gap-4">
                <img src={v.profilePhoto} alt={v.artisanName} className="h-20 w-20 rounded-2xl object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-lg font-bold text-[#2A1A10]">{v.artisanName}</h2>
                    {v.isDemo && <span className="rounded-full bg-[#FFF4E8] px-2 py-0.5 text-[10px] font-bold text-[#9A3F1F]">Demo</span>}
                  </div>
                  <p className="truncate text-xs font-bold text-[#C2410C]">{v.shopName}</p>
                  <p className="mt-1 inline-block rounded-full bg-[#FAF6F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#6F4E37]">{v.category}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-[#6B5446]">{v.description}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1E2D0] pt-3 text-xs font-semibold text-[#6F4E37]">
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#9A3F1F]" /> {v.city}, {v.state}</span>
                <span className="flex items-center gap-2">
                  <span className="flex items-center gap-0.5"><Award className="h-3.5 w-3.5" /> {v.yearsOfExperience}y</span>
                  <span className="flex items-center gap-0.5"><Star className="h-3.5 w-3.5 fill-[#F5A524] text-[#F5A524]" /> {v.rating > 0 ? v.rating.toFixed(1) : "New"}</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

export default function ArtisansPage() {
  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading artisans...</div>}>
        <ArtisansContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
