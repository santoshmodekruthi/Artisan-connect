"use client";

import { useEffect, useRef } from "react";
import { haversineKm } from "@/lib/cooperative/distance";
import { CATEGORY_MAP } from "@/lib/cooperative/mockData";
import type { CoopVendor } from "@/lib/cooperative/types";

interface ServiceMapProps {
  vendors: CoopVendor[];
  userLocation: [number, number] | null;
  onSelectVendor?: (vendor: CoopVendor) => void;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] || ch));
}

export default function ServiceMap({ vendors, userLocation, onSelectVendor }: ServiceMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let disposed = false;

    void import("leaflet").then((L) => {
      if (disposed || !containerRef.current) return;
      const center: [number, number] = userLocation || [17.465, 78.41];
      map = L.map(containerRef.current).setView(center, userLocation ? 12 : 11);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      vendors.forEach((vendor) => {
        const dist = userLocation ? haversineKm(userLocation[0], userLocation[1], vendor.lat, vendor.lng) : null;
        const catLabel = CATEGORY_MAP[vendor.primaryCategory]?.label.en || vendor.primaryCategory;
        const marker = L.circleMarker([vendor.lat, vendor.lng], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: vendor.available ? "#14532D" : "#9CA3AF",
          fillOpacity: 0.95,
        }).addTo(map!);

        marker.bindPopup(
          `<div style="font-family:sans-serif;min-width:160px">
            <strong style="color:#14532D">${escapeHtml(vendor.shopName)}</strong><br/>
            <span>${escapeHtml(vendor.ownerName)} · ${escapeHtml(catLabel)}</span><br/>
            <span style="color:#EA580C;font-weight:700">From ₹${vendor.startingPrice}</span>
            ${dist !== null ? `<br/><span style="color:#059669;font-size:12px">~${dist} km away (demo coords)</span>` : ""}
          </div>`,
        );

        if (onSelectVendor) {
          marker.on("click", () => onSelectVendor(vendor));
        }
      });

      if (userLocation) {
        L.circleMarker(userLocation, {
          radius: 9,
          color: "#ffffff",
          weight: 3,
          fillColor: "#EA580C",
          fillOpacity: 1,
        })
          .addTo(map)
          .bindPopup("<strong>Your Location</strong>");
      }
    });

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [vendors, userLocation, onSelectVendor]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F8F7F2] px-4 py-2 text-xs text-[#4B5563]">
        <span className="font-bold text-[#14532D]">Nearby Service Providers Map (Demo Locations)</span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#14532D]" /> Vendor</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" /> You</span>
        </span>
      </div>
      <div ref={containerRef} className="h-[340px] w-full" aria-label="OpenStreetMap showing demo vendor locations" />
    </div>
  );
}
