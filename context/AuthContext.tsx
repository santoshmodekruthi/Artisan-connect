"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { PublicUser, SupportedLang, VendorRecord } from "@/lib/db/types";

type AppRole = "customer" | "vendor" | "admin" | "consumer" | "artisan" | "worker";
type CompatUser = PublicUser & { uid: string; metadata?: { creationTime?: string } };
type CompatProfile = { name: string; email: string; language: SupportedLang | null };

interface AuthContextValue {
  user: CompatUser | null;
  profile: CompatProfile | null;
  profileStatus: "loading" | "ready" | "missing" | "error";
  vendor: VendorRecord | null;
  role: AppRole | null;
  myArtisanId: string | null;
  loading: boolean;
  wishlistIds: string[];
  refreshAuth: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<{ ok: boolean; saved?: boolean; error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [vendor, setVendor] = useState<VendorRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { productIds?: string[] };
        setWishlistIds(Array.isArray(data.productIds) ? data.productIds : []);
      } else {
        setWishlistIds([]);
      }
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { user: PublicUser | null; vendor: VendorRecord | null };
        setUser(data.user);
        setVendor(data.vendor);
        if (data.user) {
          void refreshWishlist();
        } else {
          setWishlistIds([]);
        }
      } else {
        setUser(null);
        setVendor(null);
        setWishlistIds([]);
      }
    } catch {
      setUser(null);
      setVendor(null);
    } finally {
      setLoading(false);
    }
  }, [refreshWishlist]);

  useEffect(() => {
    // Skip legacy /api/auth/me probe on Cooperative Connect routes (which use Supabase Auth via CoopContext)
    if (typeof window !== "undefined") {
      const p = window.location.pathname;
      const isCoopRoute =
        p === "/" ||
        p.startsWith("/user-") ||
        p.startsWith("/vendor-") ||
        p.startsWith("/admin-dashboard");
      if (isCoopRoute) {
        setLoading(false);
        return;
      }
    }
    void refreshAuth();
  }, [refreshAuth]);

  const toggleWishlist = useCallback(async (productId: string) => {
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = (await res.json()) as { saved?: boolean; productIds?: string[]; error?: string };
      if (!res.ok) return { ok: false, error: data.error || "Please log in to save favorites." };
      setWishlistIds(Array.isArray(data.productIds) ? data.productIds : []);
      return { ok: true, saved: data.saved };
    } catch {
      return { ok: false, error: "Network error." };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setVendor(null);
      setWishlistIds([]);
    }
  }, []);

  const compatUser: CompatUser | null = user
    ? { ...user, uid: user.id, metadata: { creationTime: user.createdAt } }
    : null;
  const compatProfile: CompatProfile | null = user
    ? { name: user.fullName, email: user.email, language: user.preferredLanguage }
    : null;
  const profileStatus: "loading" | "ready" | "missing" | "error" = loading ? "loading" : user ? "ready" : "missing";

  return (
    <AuthContext.Provider
      value={{
        user: compatUser,
        profile: compatProfile,
        profileStatus,
        vendor,
        role: user?.role ?? null,
        myArtisanId: vendor?.id ?? user?.vendorId ?? null,
        loading,
        wishlistIds,
        refreshAuth,
        refreshWishlist,
        toggleWishlist,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
