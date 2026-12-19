"use client";

import { FormEvent, useState } from "react";
import { AlertTriangle, Calendar, CheckCircle2, Clock, MapPin, X } from "lucide-react";
import { useCoop } from "@/context/CoopContext";
import { bookingService } from "@/lib/cooperative/services";
import { supabaseDataService } from "@/lib/cooperative/supabaseServices";
import type { CoopVendor, VendorServiceItem } from "@/lib/cooperative/types";

interface BookingModalProps {
  vendor: CoopVendor;
  selectedService?: VendorServiceItem;
  isEmergency?: boolean;
  onClose: () => void;
  onBooked?: (bookingId: string) => void;
}

export default function BookingModal({
  vendor,
  selectedService,
  isEmergency = false,
  onClose,
  onBooked,
}: BookingModalProps) {
  const { user, isSupabaseMode, services, showToast, refresh, t } = useCoop();
  const vendorServices = services.filter((s) => s.vendorId === vendor.id && s.available);
  const [serviceId, setServiceId] = useState(selectedService?.id || vendorServices[0]?.id || "");
  const [address, setAddress] = useState(user?.address || "");
  const [preferredDate, setPreferredDate] = useState(new Date().toISOString().slice(0, 10));
  const [preferredTime, setPreferredTime] = useState(isEmergency ? "ASAP" : "10:00");
  const [instructions, setInstructions] = useState("");
  const [emergency, setEmergency] = useState(isEmergency);
  const [confirmedId, setConfirmedId] = useState("");
  const [busy, setBusy] = useState(false);

  const activeService = vendorServices.find((s) => s.id === serviceId);
  const basePrice = activeService?.price ?? vendor.startingPrice;
  const total = basePrice + (emergency ? 50 : 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please log in as a User to confirm a booking.");
      return;
    }
    setBusy(true);
    try {
      const created = isSupabaseMode
        ? await supabaseDataService.createBooking({
            user, vendor, service: activeService, address, preferredDate, preferredTime, instructions, isEmergency: emergency,
          })
        : bookingService.create({
            user, vendor, service: activeService, address, preferredDate, preferredTime, instructions, isEmergency: emergency,
          });
      await refresh();
      setConfirmedId(created.id);
      showToast(emergency ? `Emergency demo request ${created.id} sent!` : `Booking ${created.id} confirmed!`);
      onBooked?.(created.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not create booking.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            {emergency && (
              <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-[#EA580C]">
                <AlertTriangle className="h-3.5 w-3.5" /> Simulated Emergency Dispatch (+₹50)
              </span>
            )}
            <h2 className="text-xl font-extrabold text-[#1F2937]">
              {confirmedId ? "Booking Confirmed!" : "Confirm Service Booking"}
            </h2>
            <p className="text-sm font-semibold text-[#14532D]">{vendor.shopName} · {vendor.ownerName}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-[#6B7280] hover:bg-[#F3F4F6]" aria-label="Close modal">
            <X className="h-5 w-5" />
          </button>
        </div>

        {confirmedId ? (
          <div className="mt-6 rounded-2xl border border-[#059669]/30 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#059669]" />
            <p className="mt-3 text-lg font-extrabold text-[#14532D]">Booking ID: {confirmedId}</p>
            <p className="mt-1 text-sm text-[#374151]">
              {isSupabaseMode
                ? emergency
                  ? "Urgent request saved to Supabase database. No real emergency worker has been dispatched."
                  : "Your request is saved in Supabase as Pending. The vendor can accept and update status live."
                : emergency
                  ? "Urgent demo request created! Log in as Vendor (vendor@gmail.com / 123456) to accept and track it."
                  : "Booking saved! Log in as Vendor (vendor@gmail.com / 123456) to accept and update the status."}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-full bg-[#14532D] px-6 py-2.5 text-sm font-bold text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#374151]">Select Service</span>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-[#14532D]"
              >
                {vendorServices.length > 0 ? (
                  vendorServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} — ₹{s.price}
                    </option>
                  ))
                ) : (
                  <option value="">General Service Visit — ₹{vendor.startingPrice}</option>
                )}
              </select>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs font-bold text-[#EA580C]">
              <input
                type="checkbox"
                checked={emergency}
                onChange={(e) => setEmergency(e.target.checked)}
                className="h-4 w-4 accent-[#EA580C]"
              />
              Mark as Urgent / Emergency Request (+₹50 simulated surcharge)
            </label>

            <label className="block">
              <span className="mb-1 flex items-center gap-1 text-xs font-bold text-[#374151]">
                <MapPin className="h-3.5 w-3.5 text-[#14532D]" /> Customer Address *
              </span>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Flat/House No, Street, Area, Landmark"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#14532D]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 flex items-center gap-1 text-xs font-bold text-[#374151]">
                  <Calendar className="h-3.5 w-3.5 text-[#14532D]" /> Date *
                </span>
                <input
                  type="date"
                  required
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 flex items-center gap-1 text-xs font-bold text-[#374151]">
                  <Clock className="h-3.5 w-3.5 text-[#14532D]" /> Time *
                </span>
                <input
                  type={emergency ? "text" : "time"}
                  required
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm outline-none"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#374151]">Additional Instructions</span>
              <input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., Bring ladder, call on arrival"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <div className="rounded-2xl bg-[#F8F7F2] p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[#4B5563]">Base Service Charge</span>
                <span className="font-bold">₹{basePrice}</span>
              </div>
              {emergency && (
                <div className="mt-1 flex justify-between text-[#EA580C]">
                  <span>Emergency Priority (Demo)</span>
                  <span className="font-bold">+₹50</span>
                </div>
              )}
              <div className="mt-2 flex justify-between border-t border-[#E5E7EB] pt-2 text-base font-extrabold text-[#14532D]">
                <span>Estimated Total</span>
                <span>₹{total}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-full border border-[#E5E7EB] py-3 text-sm font-bold text-[#374151] hover:bg-[#F3F4F6]"
              >
                {t("cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`flex-1 rounded-full py-3 text-sm font-bold text-white shadow-md transition disabled:opacity-50 ${
                  emergency ? "bg-[#EA580C] hover:bg-[#C2410C]" : "bg-[#14532D] hover:bg-[#0F3F22]"
                }`}
              >
                {busy ? "Booking..." : t("confirmBooking")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
