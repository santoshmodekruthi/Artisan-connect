"use client";

import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabaseClient";
import { AREA_COORDS } from "./distance";
import { CATEGORY_MAP } from "./mockData";
import type {
  BookingStatus,
  CoopAnnouncement,
  CoopBooking,
  CoopLang,
  CoopReview,
  CoopRole,
  CoopUserAccount,
  CoopVendor,
  ServiceCategoryId,
  VendorServiceItem,
  WelfareLedgerEntry,
} from "./types";

// ---------- Row Mappers (Postgres snake_case -> App camelCase) ----------
function mapProfile(row: Record<string, unknown>, vendorId?: string): CoopUserAccount {
  return {
    id: String(row.id),
    role: (row.role as CoopRole) || "user",
    fullName: String(row.full_name || ""),
    phone: String(row.phone || ""),
    email: String(row.email || ""),
    password: "", // Never fetched or stored client-side with Supabase Auth
    address: String(row.address || ""),
    city: String(row.city || "Hyderabad"),
    state: String(row.state || "Telangana"),
    pinCode: String(row.pin_code || ""),
    preferredLanguage: (row.preferred_language as CoopLang) || "en",
    ...(vendorId ? { vendorId } : {}),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function mapVendor(row: Record<string, unknown>): CoopVendor {
  return {
    id: String(row.id),
    ownerUserId: String(row.owner_user_id || ""),
    ownerName: String(row.owner_name || ""),
    shopName: String(row.shop_name || ""),
    phone: String(row.phone || ""),
    altPhone: row.alt_phone ? String(row.alt_phone) : undefined,
    email: String(row.email || ""),
    primaryCategory: (row.primary_category as ServiceCategoryId) || "electrician",
    skills: Array.isArray(row.skills) ? (row.skills as string[]) : [],
    experienceYears: Number(row.experience_years || 0),
    address: String(row.address || ""),
    locationArea: String(row.location_area || "Kukatpally"),
    city: String(row.city || "Hyderabad"),
    state: String(row.state || "Telangana"),
    pinCode: String(row.pin_code || ""),
    lat: Number(row.lat ?? 17.4483),
    lng: Number(row.lng ?? 78.3915),
    workingHours: String(row.working_hours || "8:00 AM - 8:00 PM"),
    startingPrice: Number(row.starting_price ?? 199),
    available: Boolean(row.available),
    verificationStatus: (row.verification_status as CoopVendor["verificationStatus"]) || "pending",
    profileImage: String(row.profile_image || "/images/services/electrician.jpg"),
    shopImages: Array.isArray(row.shop_images) ? (row.shop_images as string[]) : [],
    description: String(row.description || ""),
    rating: Number(row.rating || 0),
    reviewCount: Number(row.review_count || 0),
    isDemo: Boolean(row.is_demo),
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

function mapService(row: Record<string, unknown>): VendorServiceItem {
  return {
    id: String(row.id),
    vendorId: String(row.vendor_id),
    category: (row.category as ServiceCategoryId) || "electrician",
    title: String(row.title || ""),
    price: Number(row.price || 0),
    description: String(row.description || ""),
    image: row.image_url ? String(row.image_url) : undefined,
    available: Boolean(row.available),
    updatedAt: String(row.updated_at || ""),
  };
}

function mapBooking(row: Record<string, unknown>): CoopBooking {
  const history = Array.isArray(row.status_history)
    ? (row.status_history as { status: BookingStatus; at: string; note?: string }[])
    : [];
  return {
    id: String(row.id),
    userId: String(row.user_id),
    userName: String(row.user_name || ""),
    userPhone: String(row.user_phone || ""),
    vendorId: String(row.vendor_id),
    vendorName: String(row.vendor_name || ""),
    shopName: String(row.shop_name || ""),
    serviceId: row.service_id ? String(row.service_id) : undefined,
    serviceTitle: String(row.service_title || ""),
    category: (row.category as ServiceCategoryId) || "electrician",
    price: Number(row.price || 0),
    address: String(row.address || ""),
    preferredDate: String(row.preferred_date || ""),
    preferredTime: String(row.preferred_time || ""),
    instructions: String(row.instructions || ""),
    isEmergency: Boolean(row.is_emergency),
    status: (row.status as BookingStatus) || "pending",
    reviewed: Boolean(row.reviewed),
    history,
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

function mapReview(row: Record<string, unknown>): CoopReview {
  return {
    id: String(row.id),
    bookingId: String(row.booking_id),
    vendorId: String(row.vendor_id),
    userId: String(row.user_id),
    userName: String(row.user_name || ""),
    rating: Number(row.rating || 5),
    comment: String(row.comment || ""),
    createdAt: String(row.created_at || ""),
  };
}

function mapLedger(row: Record<string, unknown>): WelfareLedgerEntry {
  return {
    id: String(row.txn_code || row.id),
    bookingId: String(row.booking_id),
    vendorId: String(row.vendor_id),
    vendorName: String(row.vendor_name || ""),
    serviceTitle: String(row.service_title || ""),
    grossAmount: Number(row.gross_amount || 0),
    cooperativeFee: Number(row.cooperative_fee || 0),
    welfareContribution: Number(row.welfare_contribution || 0),
    insuranceContribution: Number(row.insurance_contribution || 0),
    netPayable: Number(row.net_payable || 0),
    isDemo: Boolean(row.is_demo),
    createdAt: String(row.created_at || ""),
  };
}

function mapAnnouncement(row: Record<string, unknown>): CoopAnnouncement {
  return {
    id: String(row.id),
    title: String(row.title || ""),
    message: String(row.message || ""),
    audience: (row.audience as CoopAnnouncement["audience"]) || "all",
    createdAt: String(row.created_at || ""),
  };
}

// ==================== STORAGE SERVICE ====================
export const supabaseStorageService = {
  async uploadImage(bucket: "vendor-images" | "service-images", file: File): Promise<string> {
    const sb = getSupabaseClient();
    const { data: userData, error: authErr } = await sb.auth.getUser();
    if (authErr || !userData.user) {
      throw new Error("Please log in before uploading images.");
    }
    if (!file.type.startsWith("image/")) {
      throw new Error("Only image files (JPG, PNG, WebP) are allowed.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Image must be smaller than 5 MB.");
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${userData.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error: uploadErr } = await sb.storage.from(bucket).upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
    if (uploadErr) throw new Error(uploadErr.message);

    const { data } = sb.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  },
};

// ==================== AUTH SERVICE (SUPABASE AUTH) ====================
async function ensureProfileRow(
  authUser: { id: string; email?: string | null; user_metadata?: Record<string, unknown> },
  fallbackRole: CoopRole = "user",
): Promise<Record<string, unknown> | null> {
  const sb = getSupabaseClient();
  const { data: existing, error: selErr } = await sb
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (existing) return existing as Record<string, unknown>;
  if (selErr) {
    throw new Error(selErr.message);
  }

  // Safely create missing own profile row (never self-assign 'admin'!)
  const meta = authUser.user_metadata || {};
  const rawRole = String(meta.role || fallbackRole);
  const safeRole: CoopRole = rawRole === "vendor" ? "vendor" : "user";
  const fullName =
    String(meta.full_name || meta.name || "").trim() ||
    String(authUser.email || "user").split("@")[0];
  const langRaw = String(meta.preferred_language || "en");
  const preferredLanguage: CoopLang = langRaw === "te" || langRaw === "hi" ? langRaw : "en";

  const { data: created, error: insErr } = await sb
    .from("profiles")
    .upsert(
      {
        id: authUser.id,
        role: safeRole,
        full_name: fullName,
        email: authUser.email || "",
        phone: String(meta.phone || ""),
        address: String(meta.address || ""),
        city: String(meta.city || "Hyderabad"),
        state: String(meta.state || "Telangana"),
        pin_code: String(meta.pin_code || ""),
        preferred_language: preferredLanguage,
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (insErr) {
    console.warn("[supabase] ensureProfileRow failed:", insErr.message);
    return null;
  }
  return created as Record<string, unknown>;
}

export const supabaseAuthService = {
  async getCurrentSessionProfile(): Promise<{ user: CoopUserAccount | null; vendor: CoopVendor | null }> {
    if (!isSupabaseConfigured) return { user: null, vendor: null };
    const sb = getSupabaseClient();
    const { data: sessionData } = await sb.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) return { user: null, vendor: null };

    let profileRow: Record<string, unknown> | null = null;
    try {
      profileRow = await ensureProfileRow(authUser, "user");
    } catch {
      return { user: null, vendor: null };
    }
    if (!profileRow) return { user: null, vendor: null };

    let vendor: CoopVendor | null = null;
    if (profileRow.role === "vendor") {
      const { data: vRow } = await sb
        .from("vendor_profiles")
        .select("*")
        .eq("owner_user_id", authUser.id)
        .maybeSingle();
      if (vRow) vendor = mapVendor(vRow);
    }

    return { user: mapProfile(profileRow, vendor?.id), vendor };
  },

  async signUpUser(input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    address: string;
    city: string;
    preferredLanguage: CoopLang;
  }) {
    if (input.password !== input.confirmPassword) return { ok: false as const, error: "Passwords do not match." };
    if (input.password.length < 6) return { ok: false as const, error: "Password must be at least 6 characters." };

    const sb = getSupabaseClient();
    const emailRedirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;
    const { data, error } = await sb.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        emailRedirectTo,
        data: {
          role: "user",
          full_name: input.fullName.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          city: input.city.trim(),
          preferred_language: input.preferredLanguage,
        },
      },
    });
    if (error) return { ok: false as const, error: error.message };

    const needsEmailConfirmation = Boolean(data.user && !data.session);
    return {
      ok: true as const,
      needsEmailConfirmation,
      message: needsEmailConfirmation
        ? "Account created! Please check your email and click the verification link before logging in."
        : "Account created successfully!",
    };
  },

  async signUpVendor(input: {
    fullName: string;
    shopName: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    primaryCategory: ServiceCategoryId;
    skills: string[];
    experienceYears: number;
    address: string;
    city: string;
    state: string;
    pinCode: string;
    locationArea: string;
    description?: string;
    profileImageFile?: File | null;
  }) {
    if (input.password !== input.confirmPassword) return { ok: false as const, error: "Passwords do not match." };
    if (input.password.length < 6) return { ok: false as const, error: "Password must be at least 6 characters." };

    const sb = getSupabaseClient();
    const coords = AREA_COORDS[input.locationArea] || [17.4483, 78.3915];
    const emailRedirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;

    const { data, error } = await sb.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: {
        emailRedirectTo,
        data: {
          role: "vendor",
          full_name: input.fullName.trim(),
          shop_name: input.shopName.trim(),
          phone: input.phone.trim(),
          primary_category: input.primaryCategory,
          skills: input.skills,
          experience_years: String(input.experienceYears || 1),
          address: input.address.trim(),
          location_area: input.locationArea,
          city: input.city.trim(),
          state: input.state.trim(),
          pin_code: input.pinCode.trim(),
          lat: String(coords[0]),
          lng: String(coords[1]),
          description: input.description?.trim() || "",
        },
      },
    });
    if (error) return { ok: false as const, error: error.message };

    // If session is immediately active (email confirmation disabled), upload optional shop image
    if (data.session && input.profileImageFile) {
      try {
        const publicUrl = await supabaseStorageService.uploadImage("vendor-images", input.profileImageFile);
        await sb
          .from("vendor_profiles")
          .update({ profile_image: publicUrl, shop_images: [publicUrl] })
          .eq("owner_user_id", data.session.user.id);
      } catch (uploadErr) {
        console.warn("[supabase] Shop image upload skipped:", uploadErr);
      }
    }

    const needsEmailConfirmation = Boolean(data.user && !data.session);
    return {
      ok: true as const,
      needsEmailConfirmation,
      message: needsEmailConfirmation
        ? "Vendor account created! Please verify your email, then log in to manage your shop."
        : "Vendor account created! Your shop profile is saved in Supabase.",
    };
  },

  async signIn(email: string, password: string, expectedRole: CoopRole) {
    const sb = getSupabaseClient();
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      const raw = error?.message || "Invalid email or password.";
      if (/email not confirmed/i.test(raw)) {
        return {
          ok: false as const,
          needsConfirmation: true,
          error: "Your email is not verified yet. Please check your inbox (or spam) and click the verification link, or tap 'Resend Verification Email' below.",
        };
      }
      if (/invalid login credentials/i.test(raw)) {
        return {
          ok: false as const,
          error: "Wrong email or password. If you haven't registered in Supabase yet, please Register or use Continue with Google.",
        };
      }
      return { ok: false as const, error: raw };
    }

    // ALWAYS verify role from public.profiles in Postgres — never trust frontend role!
    let profileRow: Record<string, unknown> | null = null;
    try {
      profileRow = await ensureProfileRow(data.user, expectedRole === "admin" ? "user" : expectedRole);
    } catch (profErr) {
      await sb.auth.signOut();
      const raw = profErr instanceof Error ? profErr.message : "";
      const msg = raw.toLowerCase().includes("permission denied")
        ? "Database permissions are not enabled yet. Please run roots-hands/supabase/setup_all.sql in your Supabase SQL Editor."
        : `Could not load your profile: ${raw}`;
      return { ok: false as const, error: msg };
    }

    if (!profileRow) {
      await sb.auth.signOut();
      return {
        ok: false as const,
        error: "Profile record could not be created. Please run roots-hands/supabase/setup_all.sql in your Supabase SQL Editor.",
      };
    }

    if (profileRow.role !== expectedRole) {
      await sb.auth.signOut();
      return {
        ok: false as const,
        error: `This account is registered as "${profileRow.role}". Please use the ${String(profileRow.role).toUpperCase()} login page.`,
      };
    }

    return { ok: true as const, user: mapProfile(profileRow) };
  },

  async resendVerification(email: string) {
    const sb = getSupabaseClient();
    const emailRedirectTo = typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;
    const { error } = await sb.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo },
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  },

  async signOut() {
    if (!isSupabaseConfigured) return;
    await getSupabaseClient().auth.signOut();
  },

  async resetPassword(email: string) {
    const sb = getSupabaseClient();
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/reset-password` : undefined;
    const { error } = await sb.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  },

  async signInWithGoogle(intendedRole: CoopRole = "user") {
    if (!isSupabaseConfigured) {
      return {
        ok: false as const,
        error: "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
      };
    }

    const sb = getSupabaseClient();
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("ac_oauth_intent", intendedRole);
    }
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback?intent=${encodeURIComponent(intendedRole)}`
        : undefined;
    // Redirect straight to Google OAuth with no extra blocking pre-check request.
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
        },
      },
    });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  },

  async updateProfile(userId: string, patch: { fullName?: string; phone?: string; address?: string; city?: string; preferredLanguage?: CoopLang }) {
    const sb = getSupabaseClient();
    const payload: Record<string, unknown> = {};
    if (patch.fullName !== undefined) payload.full_name = patch.fullName;
    if (patch.phone !== undefined) payload.phone = patch.phone;
    if (patch.address !== undefined) payload.address = patch.address;
    if (patch.city !== undefined) payload.city = patch.city;
    if (patch.preferredLanguage !== undefined) payload.preferred_language = patch.preferredLanguage;
    const { error } = await sb.from("profiles").update(payload).eq("id", userId);
    if (error) throw new Error(error.message);
  },
};

// ==================== DATA FETCHING & CRUD (SUPABASE) ====================
export const supabaseDataService = {
  async fetchMarketplaceSnapshot() {
    if (!isSupabaseConfigured) {
      return {
        vendors: [] as CoopVendor[],
        services: [] as VendorServiceItem[],
        reviews: [] as CoopReview[],
        announcements: [] as CoopAnnouncement[],
      };
    }
    const sb = getSupabaseClient();
    const [vRes, sRes, rRes, aRes] = await Promise.all([
      sb.from("vendor_profiles").select("*").order("created_at", { ascending: false }),
      sb.from("services").select("*").order("created_at", { ascending: false }),
      sb.from("reviews").select("*").order("created_at", { ascending: false }),
      sb.from("announcements").select("*").order("created_at", { ascending: false }),
    ]);

    // announcements is optional (user's core 6 tables are profiles, vendor_profiles, services, bookings, reviews, welfare_ledger)
    const coreError = vRes.error || sRes.error || rRes.error;
    if (coreError) {
      throw new Error(coreError.message);
    }

    return {
      vendors: (vRes.data || []).map(mapVendor),
      services: (sRes.data || []).map(mapService),
      reviews: (rRes.data || []).map(mapReview),
      announcements: aRes.error ? [] : (aRes.data || []).map(mapAnnouncement),
    };
  },

  async fetchPrivateWorkspace(user: CoopUserAccount | null, vendor: CoopVendor | null) {
    if (!isSupabaseConfigured || !user) {
      return { bookings: [] as CoopBooking[], ledger: [] as WelfareLedgerEntry[] };
    }
    const sb = getSupabaseClient();
    let bookingRows: Record<string, unknown>[] = [];
    let ledgerRows: Record<string, unknown>[] = [];

    if (user.role === "admin") {
      const [bRes, lRes] = await Promise.all([
        sb.from("bookings").select("*").order("created_at", { ascending: false }),
        sb.from("welfare_ledger").select("*").order("created_at", { ascending: false }),
      ]);
      if (bRes.error) console.warn("[supabase] admin bookings read:", bRes.error.message);
      if (lRes.error) console.warn("[supabase] admin ledger read:", lRes.error.message);
      bookingRows = bRes.data || [];
      ledgerRows = lRes.data || [];
    } else if (user.role === "vendor" && vendor) {
      const [bRes, lRes] = await Promise.all([
        sb.from("bookings").select("*").eq("vendor_id", vendor.id).order("created_at", { ascending: false }),
        sb.from("welfare_ledger").select("*").eq("vendor_id", vendor.id).order("created_at", { ascending: false }),
      ]);
      if (bRes.error) console.warn("[supabase] vendor bookings read:", bRes.error.message);
      if (lRes.error) console.warn("[supabase] vendor ledger read:", lRes.error.message);
      bookingRows = bRes.data || [];
      ledgerRows = lRes.data || [];
    } else {
      const bRes = await sb.from("bookings").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
      if (bRes.error) console.warn("[supabase] user bookings read:", bRes.error.message);
      bookingRows = bRes.data || [];
    }

    return {
      bookings: bookingRows.map(mapBooking),
      ledger: ledgerRows.map(mapLedger),
    };
  },

  async updateVendorProfile(vendorId: string, patch: Partial<CoopVendor>) {
    const sb = getSupabaseClient();
    const payload: Record<string, unknown> = {};
    if (patch.shopName !== undefined) payload.shop_name = patch.shopName;
    if (patch.ownerName !== undefined) payload.owner_name = patch.ownerName;
    if (patch.phone !== undefined) payload.phone = patch.phone;
    if (patch.altPhone !== undefined) payload.alt_phone = patch.altPhone;
    if (patch.locationArea !== undefined) payload.location_area = patch.locationArea;
    if (patch.address !== undefined) payload.address = patch.address;
    if (patch.workingHours !== undefined) payload.working_hours = patch.workingHours;
    if (patch.experienceYears !== undefined) payload.experience_years = patch.experienceYears;
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.profileImage !== undefined) payload.profile_image = patch.profileImage;
    if (patch.available !== undefined) payload.available = patch.available;
    if (patch.verificationStatus !== undefined) payload.verification_status = patch.verificationStatus;

    const { data, error } = await sb.from("vendor_profiles").update(payload).eq("id", vendorId).select("*").single();
    if (error) throw new Error(error.message);
    return mapVendor(data);
  },

  async addService(input: {
    vendorId: string;
    category: ServiceCategoryId;
    title: string;
    price: number;
    description: string;
    image?: string;
    available: boolean;
  }) {
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from("services")
      .insert({
        vendor_id: input.vendorId,
        category: input.category,
        title: input.title,
        price: Math.round(input.price),
        description: input.description,
        image_url: input.image || CATEGORY_MAP[input.category].image,
        available: input.available,
        is_demo: false,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapService(data);
  },

  async updateService(serviceId: string, patch: Partial<VendorServiceItem>) {
    const sb = getSupabaseClient();
    const payload: Record<string, unknown> = {};
    if (patch.title !== undefined) payload.title = patch.title;
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.price !== undefined) payload.price = Math.round(patch.price);
    if (patch.description !== undefined) payload.description = patch.description;
    if (patch.image !== undefined) payload.image_url = patch.image;
    if (patch.available !== undefined) payload.available = patch.available;
    const { data, error } = await sb.from("services").update(payload).eq("id", serviceId).select("*").single();
    if (error) throw new Error(error.message);
    return mapService(data);
  },

  async deleteService(serviceId: string) {
    const sb = getSupabaseClient();
    const { error } = await sb.from("services").delete().eq("id", serviceId);
    if (error) throw new Error(error.message);
  },

  async createBooking(input: {
    user: CoopUserAccount;
    vendor: CoopVendor;
    service?: VendorServiceItem;
    address: string;
    preferredDate: string;
    preferredTime: string;
    instructions?: string;
    isEmergency?: boolean;
  }) {
    const sb = getSupabaseClient();
    const { data: authData } = await sb.auth.getUser();
    if (!authData.user) throw new Error("Please log in to create a booking.");

    const price = (input.service?.price ?? input.vendor.startingPrice) + (input.isEmergency ? 50 : 0);
    const { data, error } = await sb
      .from("bookings")
      .insert({
        user_id: authData.user.id, // Always derive from authenticated session!
        vendor_id: input.vendor.id,
        service_id: input.service?.id || null,
        user_name: input.user.fullName,
        user_phone: input.user.phone,
        vendor_name: input.vendor.ownerName,
        shop_name: input.vendor.shopName,
        service_title: input.service?.title || `${CATEGORY_MAP[input.vendor.primaryCategory].label.en} Service`,
        category: input.service?.category || input.vendor.primaryCategory,
        price: Math.round(price),
        address: input.address,
        preferred_date: input.preferredDate || new Date().toISOString().slice(0, 10),
        preferred_time: input.preferredTime || "10:00",
        instructions: input.instructions || "",
        is_emergency: Boolean(input.isEmergency),
        status: "pending",
        status_history: [{ status: "pending", at: new Date().toISOString() }],
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapBooking(data);
  },

  async updateBookingStatus(bookingId: string, status: BookingStatus) {
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from("bookings")
      .update({ status })
      .eq("id", bookingId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapBooking(data);
  },

  async submitReview(input: { bookingId: string; vendorId: string; userName: string; rating: number; comment: string }) {
    const sb = getSupabaseClient();
    const { data: authData } = await sb.auth.getUser();
    if (!authData.user) throw new Error("Please log in to submit a review.");
    const { data, error } = await sb
      .from("reviews")
      .insert({
        booking_id: input.bookingId,
        vendor_id: input.vendorId,
        user_id: authData.user.id,
        user_name: input.userName,
        rating: Math.max(1, Math.min(5, Math.round(input.rating))),
        comment: input.comment.trim(),
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapReview(data);
  },

  async publishAnnouncement(input: { title: string; message: string; audience: "all" | "users" | "vendors" }) {
    const sb = getSupabaseClient();
    const { data: authData } = await sb.auth.getUser();
    const { data, error } = await sb
      .from("announcements")
      .insert({
        title: input.title,
        message: input.message,
        audience: input.audience,
        created_by: authData.user?.id || null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapAnnouncement(data);
  },

  async fetchAllUsersForAdmin(): Promise<CoopUserAccount[]> {
    const sb = getSupabaseClient();
    const { data, error } = await sb.from("profiles").select("*").eq("role", "user").order("created_at", { ascending: false });
    if (error) return [];
    return (data || []).map((row) => mapProfile(row));
  },
};
