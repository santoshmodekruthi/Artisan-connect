"use client";

// Modular Supabase-ready Service Layer for Cooperative Connect (CH-08).
// To migrate to Supabase later: replace the body of each method with Supabase Auth /
// PostgREST / Storage calls while keeping the exact same function signatures and types.

import { CATEGORY_MAP } from "./mockData";
import { AREA_COORDS } from "./distance";
import { mutateCoopState, readCoopSession, readCoopState, writeCoopSession } from "./storage";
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

const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function computeWelfareLedger(booking: CoopBooking): WelfareLedgerEntry {
  const gross = Math.max(0, Math.round(booking.price));
  // Transparent Cooperative Deduction Split (matches ₹500 -> ₹20 co-op, ₹10 welfare, ₹10 insurance, ₹460 net)
  const cooperativeFee = Math.round(gross * 0.04);
  const welfareContribution = Math.round(gross * 0.02);
  const insuranceContribution = Math.round(gross * 0.02);
  const netPayable = gross - cooperativeFee - welfareContribution - insuranceContribution;
  return {
    id: `TXN-DEMO-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    bookingId: booking.id,
    vendorId: booking.vendorId,
    vendorName: booking.vendorName,
    serviceTitle: booking.serviceTitle,
    grossAmount: gross,
    cooperativeFee,
    welfareContribution,
    insuranceContribution,
    netPayable,
    isDemo: true,
    createdAt: new Date().toISOString(),
  };
}

// ==================== AUTH SERVICE ====================
export const authService = {
  getCurrentUser(): CoopUserAccount | null {
    const session = readCoopSession();
    if (!session) return null;
    const state = readCoopState();
    return state.users.find((u) => u.id === session.userId) ?? null;
  },

  getCurrentVendor(): CoopVendor | null {
    const user = this.getCurrentUser();
    if (!user || !user.vendorId) return null;
    return readCoopState().vendors.find((v) => v.id === user.vendorId) ?? null;
  },

  login(identifier: string, password: string, expectedRole: CoopRole, rememberMe = true) {
    const state = readCoopState();
    const idClean = identifier.trim().toLowerCase();
    const digits = identifier.replace(/\D/g, "");
    const user = state.users.find(
      (u) => u.email.toLowerCase() === idClean || (digits.length >= 10 && u.phone.replace(/\D/g, "") === digits),
    );
    if (!user || user.password !== password) {
      return { ok: false as const, error: "Invalid email/phone or password." };
    }
    if (user.role !== expectedRole) {
      return {
        ok: false as const,
        error: `This account is registered as a ${user.role}. Please use the ${user.role.toUpperCase()} login page.`,
      };
    }
    writeCoopSession({ userId: user.id, role: user.role, rememberMe, loggedInAt: new Date().toISOString() });
    return { ok: true as const, user };
  },

  logout() {
    writeCoopSession(null);
  },

  registerUser(input: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
    confirmPassword: string;
    address: string;
    city: string;
    preferredLanguage: CoopLang;
  }) {
    if (input.fullName.trim().length < 2) return { ok: false as const, error: "Please enter your full name." };
    if (input.phone.replace(/\D/g, "").length < 10) return { ok: false as const, error: "Enter a valid 10-digit phone number." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return { ok: false as const, error: "Enter a valid email address." };
    if (input.password.length < 6) return { ok: false as const, error: "Password must be at least 6 characters." };
    if (input.password !== input.confirmPassword) return { ok: false as const, error: "Passwords do not match." };
    if (!input.address.trim() || !input.city.trim()) return { ok: false as const, error: "Please provide your address and city." };

    const result = mutateCoopState((draft) => {
      const email = input.email.trim().toLowerCase();
      const phoneDigits = input.phone.replace(/\D/g, "");
      if (draft.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false as const, error: "An account with this email already exists." };
      }
      if (draft.users.some((u) => u.phone.replace(/\D/g, "") === phoneDigits)) {
        return { ok: false as const, error: "An account with this phone number already exists." };
      }
      const user: CoopUserAccount = {
        id: uid("u"),
        role: "user",
        fullName: input.fullName.trim(),
        phone: phoneDigits.slice(-10),
        email,
        password: input.password,
        address: input.address.trim(),
        city: input.city.trim(),
        state: "Telangana",
        preferredLanguage: input.preferredLanguage,
        createdAt: new Date().toISOString(),
      };
      draft.users.push(user);
      return { ok: true as const, user };
    });

    if (result.ok) {
      writeCoopSession({ userId: result.user.id, role: "user", rememberMe: true, loggedInAt: new Date().toISOString() });
    }
    return result;
  },

  registerVendor(input: {
    fullName: string;
    shopName: string;
    phone: string;
    email: string;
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
    profileImage?: string;
    description?: string;
  }) {
    if (input.fullName.trim().length < 2) return { ok: false as const, error: "Please enter owner full name." };
    if (input.shopName.trim().length < 2) return { ok: false as const, error: "Please enter business/shop name." };
    if (input.phone.replace(/\D/g, "").length < 10) return { ok: false as const, error: "Enter a valid 10-digit phone number." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return { ok: false as const, error: "Enter a valid email address." };
    if (input.password.length < 6) return { ok: false as const, error: "Password must be at least 6 characters." };
    if (input.password !== input.confirmPassword) return { ok: false as const, error: "Passwords do not match." };
    if (!input.address.trim() || !input.city.trim()) return { ok: false as const, error: "Please enter shop address and city." };

    const result = mutateCoopState((draft) => {
      const email = input.email.trim().toLowerCase();
      const phoneDigits = input.phone.replace(/\D/g, "").slice(-10);
      if (draft.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false as const, error: "An account with this email already exists." };
      }
      if (draft.vendors.some((v) => v.phone.replace(/\D/g, "").slice(-10) === phoneDigits)) {
        return { ok: false as const, error: "A vendor with this phone number is already registered." };
      }

      const now = new Date().toISOString();
      const userId = uid("u");
      const vendorId = uid("v");
      const areaCoords = AREA_COORDS[input.locationArea] || [17.4483, 78.3915];
      const catMeta = CATEGORY_MAP[input.primaryCategory];

      const vendor: CoopVendor = {
        id: vendorId,
        ownerUserId: userId,
        ownerName: input.fullName.trim(),
        shopName: input.shopName.trim(),
        phone: phoneDigits,
        email,
        primaryCategory: input.primaryCategory,
        skills: input.skills.length ? input.skills : [catMeta.label.en],
        experienceYears: Math.max(0, Number(input.experienceYears) || 1),
        address: input.address.trim(),
        locationArea: input.locationArea || input.city.trim(),
        city: input.city.trim(),
        state: input.state.trim() || "Telangana",
        pinCode: input.pinCode.trim() || "500072",
        lat: areaCoords[0] + (Math.random() - 0.5) * 0.008,
        lng: areaCoords[1] + (Math.random() - 0.5) * 0.008,
        workingHours: "8:00 AM – 8:00 PM",
        startingPrice: catMeta.avgStartPrice,
        available: true,
        verificationStatus: "pending",
        profileImage: input.profileImage || catMeta.image,
        shopImages: [input.profileImage || catMeta.image],
        description: input.description?.trim() || `${input.shopName} offers trusted local ${catMeta.label.en.toLowerCase()} services in ${input.locationArea || input.city}.`,
        rating: 0,
        reviewCount: 0,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };

      const user: CoopUserAccount = {
        id: userId,
        role: "vendor",
        fullName: input.fullName.trim(),
        phone: phoneDigits,
        email,
        password: input.password,
        address: input.address.trim(),
        city: input.city.trim(),
        state: input.state.trim() || "Telangana",
        pinCode: input.pinCode.trim(),
        preferredLanguage: "en",
        vendorId,
        createdAt: now,
      };

      draft.vendors.push(vendor);
      draft.users.push(user);
      draft.services.push({
        id: uid("s"),
        vendorId,
        category: input.primaryCategory,
        title: `General ${catMeta.label.en} Visit`,
        price: catMeta.avgStartPrice,
        description: "Inspection and basic service estimate (Demo listing).",
        image: vendor.profileImage,
        available: true,
        updatedAt: now,
      });

      return { ok: true as const, user, vendor };
    });

    if (result.ok) {
      writeCoopSession({ userId: result.user.id, role: "vendor", rememberMe: true, loggedInAt: new Date().toISOString() });
    }
    return result;
  },

  updateUserProfile(userId: string, patch: Partial<Pick<CoopUserAccount, "fullName" | "phone" | "address" | "city" | "preferredLanguage">>) {
    return mutateCoopState((draft) => {
      const user = draft.users.find((u) => u.id === userId);
      if (!user) return null;
      Object.assign(user, patch);
      return user;
    });
  },
};

// ==================== VENDOR & SERVICE CRUD ====================
export const vendorService = {
  getAll(): CoopVendor[] {
    return readCoopState().vendors;
  },

  getById(id: string): CoopVendor | null {
    return readCoopState().vendors.find((v) => v.id === id) ?? null;
  },

  getServicesForVendor(vendorId: string): VendorServiceItem[] {
    return readCoopState().services.filter((s) => s.vendorId === vendorId);
  },

  getAllServices(): VendorServiceItem[] {
    return readCoopState().services;
  },

  updateVendorProfile(vendorId: string, patch: Partial<CoopVendor>) {
    return mutateCoopState((draft) => {
      const vendor = draft.vendors.find((v) => v.id === vendorId);
      if (!vendor) return null;
      Object.assign(vendor, patch, { updatedAt: new Date().toISOString() });
      // Also sync phone & name to owning user account
      const user = draft.users.find((u) => u.id === vendor.ownerUserId);
      if (user) {
        if (patch.phone) user.phone = patch.phone;
        if (patch.ownerName) user.fullName = patch.ownerName;
      }
      return vendor;
    });
  },

  updateVendorPhone(vendorId: string, newPhone: string) {
    const clean = newPhone.replace(/\D/g, "").slice(-10);
    if (clean.length < 10) return null;
    return this.updateVendorProfile(vendorId, { phone: clean });
  },

  setAvailability(vendorId: string, available: boolean) {
    return this.updateVendorProfile(vendorId, { available });
  },

  addServiceItem(input: Omit<VendorServiceItem, "id" | "updatedAt">) {
    return mutateCoopState((draft) => {
      const item: VendorServiceItem = {
        ...input,
        id: uid("s"),
        price: Math.max(1, Math.round(Number(input.price) || 199)),
        updatedAt: new Date().toISOString(),
      };
      draft.services.unshift(item);
      // Update vendor starting price automatically
      const vendor = draft.vendors.find((v) => v.id === input.vendorId);
      if (vendor) {
        const prices = draft.services.filter((s) => s.vendorId === vendor.id && s.available).map((s) => s.price);
        if (prices.length) vendor.startingPrice = Math.min(...prices);
        vendor.updatedAt = new Date().toISOString();
      }
      return item;
    });
  },

  updateServiceItem(serviceId: string, patch: Partial<VendorServiceItem>) {
    return mutateCoopState((draft) => {
      const item = draft.services.find((s) => s.id === serviceId);
      if (!item) return null;
      Object.assign(item, patch, { updatedAt: new Date().toISOString() });
      const vendor = draft.vendors.find((v) => v.id === item.vendorId);
      if (vendor) {
        const prices = draft.services.filter((s) => s.vendorId === vendor.id && s.available).map((s) => s.price);
        if (prices.length) vendor.startingPrice = Math.min(...prices);
        vendor.updatedAt = new Date().toISOString();
      }
      return item;
    });
  },

  deleteServiceItem(serviceId: string) {
    return mutateCoopState((draft) => {
      const idx = draft.services.findIndex((s) => s.id === serviceId);
      if (idx === -1) return false;
      const [removed] = draft.services.splice(idx, 1);
      const vendor = draft.vendors.find((v) => v.id === removed.vendorId);
      if (vendor) {
        const prices = draft.services.filter((s) => s.vendorId === vendor.id && s.available).map((s) => s.price);
        if (prices.length) vendor.startingPrice = Math.min(...prices);
        vendor.updatedAt = new Date().toISOString();
      }
      return true;
    });
  },

  setVerificationStatus(vendorId: string, status: CoopVendor["verificationStatus"]) {
    return this.updateVendorProfile(vendorId, { verificationStatus: status });
  },
};

// ==================== BOOKING & WELFARE LEDGER ====================
export const bookingService = {
  getForUser(userId: string): CoopBooking[] {
    return readCoopState()
      .bookings.filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getForVendor(vendorId: string): CoopBooking[] {
    return readCoopState()
      .bookings.filter((b) => b.vendorId === vendorId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getAll(): CoopBooking[] {
    return [...readCoopState().bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  create(input: {
    user: CoopUserAccount;
    vendor: CoopVendor;
    service?: VendorServiceItem;
    serviceTitle?: string;
    price?: number;
    address: string;
    preferredDate: string;
    preferredTime: string;
    instructions?: string;
    isEmergency?: boolean;
  }): CoopBooking {
    return mutateCoopState((draft) => {
      const now = new Date().toISOString();
      const basePrice = input.service?.price ?? input.price ?? input.vendor.startingPrice;
      const emergencySurcharge = input.isEmergency ? 50 : 0;
      const booking: CoopBooking = {
        id: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: input.user.id,
        userName: input.user.fullName,
        userPhone: input.user.phone,
        vendorId: input.vendor.id,
        vendorName: input.vendor.ownerName,
        shopName: input.vendor.shopName,
        serviceId: input.service?.id,
        serviceTitle: input.service?.title || input.serviceTitle || `${CATEGORY_MAP[input.vendor.primaryCategory].label.en} Service`,
        category: input.service?.category || input.vendor.primaryCategory,
        price: Math.round(basePrice + emergencySurcharge),
        address: input.address.trim() || input.user.address,
        preferredDate: input.preferredDate || now.slice(0, 10),
        preferredTime: input.preferredTime || "10:00",
        instructions: (input.instructions || "").trim(),
        isEmergency: Boolean(input.isEmergency),
        status: "pending",
        reviewed: false,
        history: [{ status: "pending", at: now, note: input.isEmergency ? "Simulated emergency request" : "Scheduled booking" }],
        createdAt: now,
        updatedAt: now,
      };
      draft.bookings.unshift(booking);
      return booking;
    });
  },

  updateStatus(bookingId: string, status: BookingStatus, note?: string) {
    return mutateCoopState((draft) => {
      const booking = draft.bookings.find((b) => b.id === bookingId);
      if (!booking) return null;
      const now = new Date().toISOString();
      booking.status = status;
      booking.updatedAt = now;
      booking.history.push({ status, at: now, ...(note ? { note } : {}) });

      // Automatically record transparent DEMO welfare ledger entry on completion!
      if (status === "completed" && !draft.ledger.some((l) => l.bookingId === booking.id)) {
        draft.ledger.unshift(computeWelfareLedger(booking));
      }
      return booking;
    });
  },

  getLedgerForVendor(vendorId: string): WelfareLedgerEntry[] {
    return readCoopState()
      .ledger.filter((l) => l.vendorId === vendorId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getAllLedger(): WelfareLedgerEntry[] {
    return [...readCoopState().ledger].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
};

// ==================== REVIEWS SERVICE ====================
export const reviewService = {
  getForVendor(vendorId: string): CoopReview[] {
    return readCoopState()
      .reviews.filter((r) => r.vendorId === vendorId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getForUser(userId: string): CoopReview[] {
    return readCoopState()
      .reviews.filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  submitReview(input: { bookingId: string; userId: string; userName: string; rating: number; comment: string }) {
    return mutateCoopState((draft) => {
      const booking = draft.bookings.find((b) => b.id === input.bookingId);
      if (!booking) return { ok: false as const, error: "Booking not found." };
      if (booking.userId !== input.userId) return { ok: false as const, error: "You can only review your own booking." };
      if (booking.status !== "completed") return { ok: false as const, error: "Reviews are only allowed for completed bookings." };
      if (booking.reviewed) return { ok: false as const, error: "You have already reviewed this booking." };

      const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
      const review: CoopReview = {
        id: uid("rev"),
        bookingId: booking.id,
        vendorId: booking.vendorId,
        userId: input.userId,
        userName: input.userName,
        rating,
        comment: input.comment.trim(),
        createdAt: new Date().toISOString(),
      };
      draft.reviews.unshift(review);
      booking.reviewed = true;

      const vendor = draft.vendors.find((v) => v.id === booking.vendorId);
      if (vendor) {
        const list = draft.reviews.filter((r) => r.vendorId === vendor.id);
        vendor.reviewCount = list.length;
        vendor.rating = Number((list.reduce((s, r) => s + r.rating, 0) / list.length).toFixed(1));
      }
      return { ok: true as const, review };
    });
  },
};

// ==================== ADMIN / FEDERATION ====================
export const adminService = {
  getOverview() {
    const state = readCoopState();
    const completed = state.bookings.filter((b) => b.status === "completed");
    const activeVendors = state.vendors.filter((v) => v.available && v.verificationStatus === "verified");
    return {
      totalUsers: state.users.filter((u) => u.role === "user").length,
      totalVendors: state.vendors.length,
      pendingVendors: state.vendors.filter((v) => v.verificationStatus === "pending").length,
      verifiedVendors: state.vendors.filter((v) => v.verificationStatus === "verified").length,
      totalBookings: state.bookings.length,
      completedBookings: completed.length,
      emergencyBookings: state.bookings.filter((b) => b.isEmergency).length,
      slaPercent: state.bookings.length ? Math.round(((completed.length + state.bookings.filter((b) => ["accepted", "on_the_way", "in_progress"].includes(b.status)).length) / state.bookings.length) * 100) : 100,
      utilizationPercent: state.vendors.length ? Math.round((activeVendors.length / state.vendors.length) * 100) : 0,
      totalWelfarePool: state.ledger.reduce((sum, e) => sum + e.welfareContribution + e.insuranceContribution, 0),
      totalGross: state.ledger.reduce((sum, e) => sum + e.grossAmount, 0),
      users: state.users.filter((u) => u.role === "user"),
      vendors: state.vendors,
      bookings: [...state.bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      ledger: [...state.ledger].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      announcements: [...state.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  },

  publishAnnouncement(input: Omit<CoopAnnouncement, "id" | "createdAt">) {
    return mutateCoopState((draft) => {
      const ann: CoopAnnouncement = { ...input, id: uid("ann"), createdAt: new Date().toISOString() };
      draft.announcements.unshift(ann);
      return ann;
    });
  },
};
