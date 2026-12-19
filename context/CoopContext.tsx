"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabaseClient";
import { supabaseAuthService, supabaseDataService } from "@/lib/cooperative/supabaseServices";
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
  const [supabaseTablesReady, setSupabaseTablesReady] = useState(false);

  const loadLocalFallback = useCallback(() => {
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
    setSupabaseTablesReady(false);
  }, []);

  const syncFromStore = useCallback(async () => {
    // If user signed in with a demo account (user@gmail.com / vendor@gmail.com),
    // keep shared demo workspace active so user & vendor share bookings, services, and AI images smoothly.
    const localUser = authService.getCurrentUser();
    if (localUser) {
      loadLocalFallback();
      return;
    }

    if (isSupabaseConfigured) {
      try {
        const [{ user: sbUser, vendor: sbVendor }, pubData] = await Promise.all([
          supabaseAuthService.getCurrentSessionProfile(),
          supabaseDataService.fetchMarketplaceSnapshot(),
        ]);
        const hasSbVendors = pubData.vendors.length > 0;
        if (!sbUser && !hasSbVendors) {
          // Ensure AI service images & bookable demo vendors always show when DB is empty.
          loadLocalFallback();
          return;
        }
        const privData = await supabaseDataService.fetchPrivateWorkspace(sbUser, sbVendor);
        const fallback = hasSbVendors ? null : readCoopState();
        setUser(sbUser);
        setVendor(sbVendor);
        setVendors(hasSbVendors ? pubData.vendors : fallback!.vendors);
        setServices(pubData.services.length > 0 ? pubData.services : fallback ? fallback.services : []);
        setReviews(pubData.reviews.length > 0 ? pubData.reviews : fallback ? fallback.reviews : []);
        setAnnouncements(pubData.announcements.length > 0 ? pubData.announcements : fallback ? fallback.announcements : []);
        setBookings(privData.bookings);
        setLedger(privData.ledger);
        setSupabaseTablesReady(hasSbVendors);
        return;
      } catch {
        // Gracefully fall back to seeded demo data if Supabase SQL tables aren't ready
        loadLocalFallback();
        return;
      }
    }

    loadLocalFallback();
  }, [loadLocalFallback]);

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_KEY) as CoopLang | null;
      if (savedLang === "en" || savedLang === "te" || savedLang === "hi") {
        setLangState(savedLang);
      }
    } catch {}

    void syncFromStore().finally(() => setReady(true));

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient();
      const { data: authSub } = sb.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
          void syncFromStore();
        }
      });
      return () => {
        authSub.subscription.unsubscribe();
      };
    }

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
    if (isSupabaseConfigured && supabaseTablesReady) {
      try {
        await supabaseAuthService.signOut();
      } catch {}
    }
    setUser(null);
    setVendor(null);
    setBookings([]);
    setLedger([]);
    await syncFromStore();
  }, [syncFromStore, supabaseTablesReady]);

  const t = useCallback((key: string) => ct(key, lang), [lang]);

  return (
    <CoopContext.Provider
      value={{
        ready,
        isSupabaseMode: isSupabaseConfigured && supabaseTablesReady,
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
