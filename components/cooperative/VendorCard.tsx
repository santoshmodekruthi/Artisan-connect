"use client";

import Link from "next/link";
import { BadgeCheck, MapPin, Phone, Star } from "lucide-react";
import { useCoop } from "@/context/CoopContext";
import { haversineKm } from "@/lib/cooperative/distance";
import { CATEGORY_MAP } from "@/lib/cooperative/mockData";
import type { CoopVendor } from "@/lib/cooperative/types";

interface VendorCardProps {
  vendor: CoopVendor;
  onBook: (vendor: CoopVendor) => void;
  onDetails?: (vendor: CoopVendor) => void;
}

export default function VendorCard({ vendor, onBook, onDetails }: VendorCardProps) {
  const { lang, t, userCoords, services } = useCoop();
  const distanceKm = userCoords
    ? haversineKm(userCoords[0], userCoords[1], vendor.lat, vendor.lng)
    : null;
  const catLabel = CATEGORY_MAP[vendor.primaryCategory]?.label[lang] || vendor.primaryCategory;
  const vendorServiceCount = services.filter((s) => s.vendorId === vendor.id && s.available).length;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm transition hover:-translate-y-1 hover:border-[#059669]/50 hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#F3F4F6]">
        <img
          src={vendor.profileImage}
          alt={`${vendor.shopName} - ${vendor.ownerName}`}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-[#14532D]/90 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
            {catLabel}
          </span>
          {vendor.verificationStatus === "verified" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#059669] shadow-sm">
              <BadgeCheck className="h-3.5 w-3.5" /> {t("verified")}
            </span>
          )}
        </div>
        <span
          className={`absolute bottom-3 right-3 rounded-full px-3 py-1 text-[11px] font-bold shadow ${
            vendor.available ? "bg-emerald-600 text-white" : "bg-gray-700 text-white"
          }`}
        >
          {vendor.available ? t("available") : t("unavailable")}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-extrabold text-[#1F2937]">{vendor.shopName}</h3>
            <p className="text-xs font-semibold text-[#4B5563]">
              Owner: {vendor.ownerName} · {vendor.experienceYears} yrs exp
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {vendor.rating > 0 ? vendor.rating.toFixed(1) : "New"}
          </span>
        </div>

        <div className="mt-3 space-y-1.5 text-xs text-[#4B5563]">
          <p className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
            <span>{vendor.locationArea}, {vendor.city}</span>
            {distanceKm !== null && (
              <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-[#059669]">
                ~{distanceKm} km
              </span>
            )}
          </p>
          <p className="flex items-center gap-1.5 font-semibold text-[#1F2937]">
            <Phone className="h-3.5 w-3.5 shrink-0 text-[#14532D]" />
            {vendor.phone}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">Starting from</span>
            <span className="text-xl font-extrabold text-[#14532D]">₹{vendor.startingPrice}</span>
          </div>
          <span className="text-xs font-semibold text-[#6B7280]">{vendorServiceCount} services</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {onDetails ? (
            <button
              type="button"
              onClick={() => onDetails(vendor)}
              className="rounded-xl border border-[#14532D] px-3 py-2.5 text-xs font-bold text-[#14532D] transition hover:bg-[#14532D]/5"
            >
              {t("viewDetails")}
            </button>
          ) : (
            <Link
              href={`/user-dashboard?vendor=${vendor.id}`}
              className="rounded-xl border border-[#14532D] px-3 py-2.5 text-center text-xs font-bold text-[#14532D] transition hover:bg-[#14532D]/5"
            >
              {t("viewDetails")}
            </Link>
          )}
          <button
            type="button"
            disabled={!vendor.available}
            onClick={() => onBook(vendor)}
            className="rounded-xl bg-[#EA580C] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#C2410C] disabled:opacity-45"
          >
            {t("bookNow")}
          </button>
        </div>

        <a
          href={`tel:${vendor.phone}`}
          className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2 text-xs font-bold text-[#14532D] transition hover:bg-emerald-100"
        >
          <Phone className="h-3.5 w-3.5" /> {t("callVendor")} ({vendor.phone})
        </a>
      </div>
    </article>
  );
}
