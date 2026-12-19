"use client";

import { useEffect, useRef } from "react";
import type { CoopWorker } from "@/lib/coopApi";

type WorkerMapProps = {
  workers: CoopWorker[];
  center: [number, number] | null;
};

export default function WorkerMap({ workers, center }: WorkerMapProps) {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let disposed = false;

    void import("leaflet").then((L) => {
      if (disposed || !elementRef.current) return;
      const mapCenter = center || [17.385, 78.4867];
      map = L.map(elementRef.current).setView(mapCenter, center ? 12 : 10);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      workers.forEach((worker) => {
        const distance = center ? haversineKm(center[0], center[1], worker.lat, worker.lng).toFixed(1) : null;
        L.marker([worker.lat, worker.lng]).addTo(map!)
          .bindPopup(`<strong>${escapeHtml(worker.name)}</strong><br>${escapeHtml(worker.skill)} · ₹${worker.rate}/hr${distance ? `<br>${distance} km away` : ""}`);
      });

      if (center) {
        L.circleMarker(center, { radius: 8, color: "#27346A", fillColor: "#F5A524", fillOpacity: 1 })
          .addTo(map)
          .bindPopup("Your approximate location");
      }
    });

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [workers, center]);

  return <div ref={elementRef} className="h-[320px] w-full overflow-hidden rounded-2xl" aria-label="Map of approximate worker locations" />;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] || character);
}
