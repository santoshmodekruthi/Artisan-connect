"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authService } from "@/lib/cooperative/services";
import { readCoopState, subscribeCoopStore } from "@/lib/cooperative/storage";
import { ct } from "@/lib/cooperative/i18n";
import type {
  CoopAnnouncement,
  CoopBooking,
  CoopLang,
  CoopReview,
  CoopUserAccount,
  CoopVendor,
  VendorServiceItem,
  WelfareLedgerEntry,
} from "@/lib/cooperative/types";

interface CoopContextValue {
  ready: boolean;
  isSupabaseMode: boolean;
  lang: CoopLang;
  setLang: (lang: CoopLang) => void;
  t: (key: string) => string;
  user: CoopUserAccount | null;
  vendor: CoopVendor | null;
  vendors: CoopVendor[];
  services: VendorServiceItem[];
  bookings: CoopBooking[];
  reviews: CoopReview[];
  ledger: WelfareLedgerEntry[];
  announcements: CoopAnnouncement[];
  userCoords: [number, number] | null;
  setUserCoords: (coords: [number, number] | null) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  openVoice: (prompt?: string) => void;
  toast: string;
  showToast: (msg: string) => void;
}

const LANG_KEY = "coop_connect_lang_v1";
const CoopContext = createContext<CoopContextValue | undefined>(undefined);

export function CoopProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [lang, setLangState] = useState<CoopLang>("en");
  const [user, setUser] = useState<CoopUserAccount | null>(null);
  const [vendor, setVendor] = useState<CoopVendor | null>(null);
  const [vendors, setVendors] = useState<CoopVendor[]>([]);
  const [services, setServices] = useState<VendorServiceItem[]>([]);
  const [bookings, setBookings] = useState<CoopBooking[]>([]);
  const [reviews, setReviews] = useState<CoopReview[]>([]);
  const [ledger, setLedger] = useState<WelfareLedgerEntry[]>([]);
  const [announcements, setAnnouncements] = useState<CoopAnnouncement[]>([]);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [toast, setToast] = useState("");

  // Pure instant demo mode: loads all 12 vendors, 18 services, AI images, bookings, reviews,
  // and ledger from the shared browser store with zero external DB redirects or blocking requests.
  const syncFromStore = useCallback(async () => {
    const state = readCoopState();
    const curUser = authService.getCurrentUser();
    const curVendor = curUser?.vendorId
      ? state.vendors.find((v) => v.id === curUser.vendorId) ?? null
      : null;
    setUser(curUser);
    setVendor(curVendor);
    setVendors(state.vendors);
    setServices(state.services);
    setBookings(state.bookings);
    setReviews(state.reviews);
    setLedger(state.ledger);
    setAnnouncements(state.announcements);
  }, []);

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_KEY) as CoopLang | null;
      if (savedLang === "en" || savedLang === "te" || savedLang === "hi") {
        setLangState(savedLang);
      }
    } catch {}

    void syncFromStore().finally(() => setReady(true));
    return subscribeCoopStore(() => {
      void syncFromStore();
    });
  }, [syncFromStore]);

  const setLang = useCallback((next: CoopLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_KEY, next);
      document.documentElement.lang = next;
    } catch {}
  }, []);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openVoice = useCallback((prompt?: string) => {
    window.dispatchEvent(new CustomEvent("coop:voice-open", { detail: { prompt } }));
  }, []);

  const signOut = useCallback(async () => {
    authService.logout();
    setUser(null);
    setVendor(null);
    await syncFromStore();
  }, [syncFromStore]);

  const t = useCallback((key: string) => ct(key, lang), [lang]);

  return (
    <CoopContext.Provider
      value={{
        ready,
        isSupabaseMode: false,
        lang,
        setLang,
        t,
        user,
        vendor,
        vendors,
        services,
        bookings,
        reviews,
        ledger,
        announcements,
        userCoords,
        setUserCoords,
        refresh: syncFromStore,
        signOut,
        openVoice,
        toast,
        showToast,
      }}
    >
      {children}
      {toast ? (
        <div
          role="status"
          className="fixed left-1/2 top-5 z-[120] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[#059669]/30 bg-[#14532D] px-4 py-3 text-sm font-semibold text-white shadow-2xl"
        >
          <span>{toast}</span>
          <button type="button" onClick={() => setToast("")} className="text-lg leading-none text-white/80 hover:text-white">
            &times;
          </button>
        </div>
      ) : null}
    </CoopContext.Provider>
  );
}

export function useCoop() {
  const ctx = useContext(CoopContext);
  if (!ctx) throw new Error("useCoop must be used within CoopProvider");
  return ctx;
}
