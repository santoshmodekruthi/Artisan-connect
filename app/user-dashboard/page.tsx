"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarCheck,
  History,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  MapPin,
  Mic,
  Phone,
  Search,
  Star,
  User,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import VendorCard from "@/components/cooperative/VendorCard";
import BookingModal from "@/components/cooperative/BookingModal";
import ServiceMap from "@/components/cooperative/ServiceMap";
import { useCoop } from "@/context/CoopContext";
import { AREA_COORDS, MANUAL_AREAS, getBrowserLocation, haversineKm } from "@/lib/cooperative/distance";
import { CATEGORY_LIST, CATEGORY_MAP } from "@/lib/cooperative/mockData";
import { authService, bookingService, reviewService } from "@/lib/cooperative/services";
import { supabaseAuthService, supabaseDataService } from "@/lib/cooperative/supabaseServices";
import type { CoopVendor, VendorServiceItem } from "@/lib/cooperative/types";

type UserTab = "dashboard" | "find" | "nearby" | "bookings" | "history" | "payments" | "reviews" | "profile";

function UserDashboardInner() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    ready,
    isSupabaseMode,
    user,
    vendors,
    services,
    bookings,
    reviews,
    announcements,
    userCoords,
    setUserCoords,
    lang,
    t,
    refresh,
    signOut,
    openVoice,
    showToast,
  } = useCoop();

  const [tab, setTab] = useState<UserTab>(() => {
    const p = params.get("tab");
    if (p === "nearby") return "nearby";
    if (params.get("category") || params.get("vendor")) return "find";
    return "dashboard";
  });

  // Search & filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(params.get("category") || "all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("0");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [geoMsg, setGeoMsg] = useState("");

  // Modals / Drawers
  const [bookingTarget, setBookingTarget] = useState<{ vendor: CoopVendor; service?: VendorServiceItem; emergency?: boolean } | null>(null);
  const [detailVendor, setDetailVendor] = useState<CoopVendor | null>(null);
  const emergencyOpenedRef = useRef(false);

  // Review state
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Profile form
  const [pName, setPName] = useState("");
  const [pPhone, setPPhone] = useState("");
  const [pAddress, setPAddress] = useState("");
  const [pCity, setPCity] = useState("");

  // Protect route: prevent vendors from entering User Dashboard
  useEffect(() => {
    if (!ready) return;
    if (!user) {
      // Allow browsing services politely? Prompt says protect dashboard routes, so redirect cleanly if not logged in
      router.replace("/user-login");
      return;
    }
    if (user.role === "vendor") {
      showToast("Vendors cannot access the User Dashboard.");
      router.replace("/vendor-dashboard");
      return;
    }
    if (user.role === "admin") {
      router.replace("/admin-dashboard");
    }
  }, [ready, user, router, showToast]);

  useEffect(() => {
    if (user) {
      setPName(user.fullName);
      setPPhone(user.phone);
      setPAddress(user.address);
      setPCity(user.city);
    }
  }, [user]);

  useEffect(() => {
    if (params.get("emergency") === "1" && !emergencyOpenedRef.current) {
      const first = vendors.find((v) => v.available && v.verificationStatus === "verified");
      if (first) {
        emergencyOpenedRef.current = true;
        setBookingTarget({ vendor: first, emergency: true });
      }
    }
    const vid = params.get("vendor");
    if (vid) {
      const found = vendors.find((v) => v.id === vid);
      if (found) setDetailVendor(found);
    }
  }, [params, vendors]);

  const detectLocation = async () => {
    setGeoMsg("Detecting your location...");
    try {
      const loc = await getBrowserLocation();
      setUserCoords([loc.lat, loc.lng]);
      setGeoMsg("Location detected! Vendors sorted nearest-first.");
      showToast("Location detected!");
    } catch (err) {
      setGeoMsg(err instanceof Error ? err.message : "Could not get location.");
    }
  };

  const filteredVendors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = vendors.filter((v) => {
      if (v.verificationStatus === "rejected") return false;
      if (categoryFilter !== "all" && v.primaryCategory !== categoryFilter) return false;
      if (locationFilter !== "all" && v.locationArea !== locationFilter) return false;
      if (maxPrice && v.startingPrice > Number(maxPrice)) return false;
      if (v.rating < Number(minRating)) return false;
      if (availableOnly && !v.available) return false;
      if (q) {
        const vServices = services.filter((s) => s.vendorId === v.id).map((s) => s.title).join(" ");
        const hay = `${v.shopName} ${v.ownerName} ${v.primaryCategory} ${v.locationArea} ${v.skills.join(" ")} ${vServices}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (userCoords) {
      return [...list].sort(
        (a, b) =>
          haversineKm(userCoords[0], userCoords[1], a.lat, a.lng) -
          haversineKm(userCoords[0], userCoords[1], b.lat, b.lng),
      );
    }
    return list;
  }, [vendors, services, search, categoryFilter, locationFilter, maxPrice, minRating, availableOnly, userCoords]);

  const myBookings = useMemo(() => bookings.filter((b) => b.userId === user?.id), [bookings, user?.id]);
  const activeBookings = myBookings.filter((b) => !["completed", "cancelled", "rejected"].includes(b.status));
  const completedBookings = myBookings.filter((b) => b.status === "completed");

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !reviewBookingId) return;
    try {
      if (isSupabaseMode) {
        const booking = bookings.find((b) => b.id === reviewBookingId);
        if (!booking) return;
        await supabaseDataService.submitReview({
          bookingId: reviewBookingId,
          vendorId: booking.vendorId,
          userName: user.fullName,
          rating: reviewRating,
          comment: reviewComment,
        });
      } else {
        const res = reviewService.submitReview({
          bookingId: reviewBookingId,
          userId: user.id,
          userName: user.fullName,
          rating: reviewRating,
          comment: reviewComment,
        });
        if (!res.ok) {
          showToast(res.error);
          return;
        }
      }
      setReviewBookingId(null);
      setReviewComment("");
      await refresh();
      showToast("Thank you! Your review is now visible on the vendor's profile.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not submit review.");
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      if (isSupabaseMode) {
        await supabaseAuthService.updateProfile(user.id, { fullName: pName, phone: pPhone, address: pAddress, city: pCity });
      } else {
        authService.updateUserProfile(user.id, { fullName: pName, phone: pPhone, address: pAddress, city: pCity });
      }
      await refresh();
      showToast("Profile updated!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update profile.");
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.push("/");
  };

  if (!ready || !user || user.role !== "user") {
    return (
      <div className="min-h-screen bg-[#F8F7F2]">
        <CoopNavbar />
        <div className="p-16 text-center text-sm font-semibold text-[#4B5563]">Loading your dashboard...</div>
      </div>
    );
  }

  const sidebarItems: { id: UserTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "find", label: "Find Services", icon: Wrench },
    { id: "nearby", label: "Nearby Vendors", icon: MapPin },
    { id: "bookings", label: `My Bookings (${activeBookings.length})`, icon: CalendarCheck },
    { id: "history", label: "Booking History", icon: History },
    { id: "payments", label: "Payments", icon: Wallet },
    { id: "reviews", label: "Reviews", icon: Star },
    { id: "profile", label: "Profile", icon: User },
  ];

  const activeVendorDetail = detailVendor ? vendors.find((v) => v.id === detailVendor.id) || detailVendor : null;

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#1F2937]">
      <CoopNavbar />

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 md:px-8 lg:grid-cols-[240px_1fr]">
        {/* Sidebar */}
        <aside className="h-fit rounded-3xl border border-[#E5E7EB] bg-white p-4 shadow-sm lg:sticky lg:top-24">
          <div className="mb-4 rounded-2xl bg-[#14532D] p-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">User Portal</p>
            <p className="mt-1 truncate text-base font-extrabold">{user.fullName}</p>
            <p className="truncate text-xs text-emerald-100">{user.city}</p>
          </div>

          <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  tab === item.id ? "bg-emerald-50 text-[#14532D]" : "text-[#4B5563] hover:bg-[#F8F7F2]"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => openVoice()}
              className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-[#EA580C] hover:bg-orange-50"
            >
              <Mic className="h-4 w-4" /> AI Voice Assistant
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 space-y-6">
          {/* Welcome Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <div>
              <h1 className="text-2xl font-extrabold text-[#1F2937] md:text-3xl">
                Welcome back, {user.fullName}!
              </h1>
              <p className="mt-1 text-sm text-[#4B5563]">
                Book verified local workers with upfront pricing and live status tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const first = vendors.find((v) => v.available);
                if (first) setBookingTarget({ vendor: first, emergency: true });
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#EA580C] px-5 py-3 text-xs font-bold text-white shadow hover:bg-[#C2410C]"
            >
              <AlertTriangle className="h-4 w-4" /> Emergency Service (Demo)
            </button>
          </div>

          {announcements[0] && tab === "dashboard" && (
            <div className="rounded-2xl border border-[#059669]/30 bg-emerald-50 px-5 py-3 text-xs text-[#14532D]">
              <strong>Artisan Connect Update:</strong> {announcements[0].title} — {announcements[0].message}
            </div>
          )}

          {/* DASHBOARD OVERVIEW */}
          {tab === "dashboard" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {[
                  { label: "Available Workers", value: vendors.filter((v) => v.available).length, color: "text-[#14532D]" },
                  { label: "Current Bookings", value: activeBookings.length, color: "text-[#EA580C]" },
                  { label: "Completed Jobs", value: completedBookings.length, color: "text-[#059669]" },
                  { label: "Categories", value: CATEGORY_LIST.length, color: "text-[#1F2937]" },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                    <p className={`text-3xl font-extrabold ${stat.color}`}>{stat.value}</p>
                    <p className="mt-1 text-xs font-semibold text-[#4B5563]">{stat.label}</p>
                  </div>
                ))}
              </div>

              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#1F2937]">Available Service Categories</h2>
                  <button type="button" onClick={() => setTab("find")} className="text-xs font-bold text-[#14532D] hover:underline">
                    View All →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {CATEGORY_LIST.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(cat.id);
                        setTab("find");
                      }}
                      className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white text-center shadow-sm transition hover:border-[#059669]"
                    >
                      <img src={cat.image} alt={cat.label.en} className="aspect-[4/3] w-full object-cover" />
                      <p className="p-2 text-xs font-bold text-[#1F2937]">{cat.label[lang]}</p>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#1F2937]">Nearby Available Workers</h2>
                  <button type="button" onClick={() => setTab("nearby")} className="text-xs font-bold text-[#059669] hover:underline">
                    Open Map View →
                  </button>
                </div>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredVendors.slice(0, 6).map((v) => (
                    <VendorCard
                      key={v.id}
                      vendor={v}
                      onBook={(vendor) => setBookingTarget({ vendor })}
                      onDetails={(vendor) => setDetailVendor(vendor)}
                    />
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* FIND SERVICES & NEARBY VENDORS (with Map & Geolocation) */}
          {(tab === "find" || tab === "nearby") && (
            <div className="space-y-5">
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-[#F8F7F2] px-4">
                    <Search className="h-4 w-4 text-[#14532D]" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search electrician, plumber, fan, shop name..."
                      className="w-full bg-transparent py-2.5 text-sm outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void detectLocation()}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white"
                  >
                    <LocateFixed className="h-4 w-4" /> Use My Location
                  </button>
                  <select
                    value=""
                    onChange={(e) => {
                      const area = e.target.value;
                      if (area && AREA_COORDS[area]) {
                        setUserCoords(AREA_COORDS[area]);
                        setLocationFilter("all");
                        setGeoMsg(`Showing approximate distances from ${area} (demo coordinates).`);
                      }
                    }}
                    className="rounded-2xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-xs font-bold"
                  >
                    <option value="">Manual Area...</option>
                    {MANUAL_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                  </select>
                </div>

                {geoMsg && <p className="mt-2 text-xs font-semibold text-[#059669]">{geoMsg}</p>}

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2 text-xs font-semibold">
                    <option value="all">All Categories</option>
                    {CATEGORY_LIST.map((c) => <option key={c.id} value={c.id}>{c.label[lang]}</option>)}
                  </select>
                  <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)} className="rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2 text-xs font-semibold">
                    <option value="all">All Locations</option>
                    {MANUAL_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                  <input type="number" min="0" placeholder="Max Price (₹)" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2 text-xs" />
                  <select value={minRating} onChange={(e) => setMinRating(e.target.value)} className="rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2 text-xs font-semibold">
                    <option value="0">Any Rating</option>
                    <option value="4">4.0★ & above</option>
                    <option value="4.5">4.5★ & above</option>
                  </select>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-[#14532D]">
                    <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="accent-[#14532D]" />
                    Available Only
                  </label>
                </div>
              </div>

              {tab === "nearby" && (
                <ServiceMap
                  vendors={filteredVendors}
                  userLocation={userCoords}
                  onSelectVendor={(v) => setDetailVendor(v)}
                />
              )}

              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredVendors.map((v) => (
                  <VendorCard
                    key={v.id}
                    vendor={v}
                    onBook={(vendor) => setBookingTarget({ vendor })}
                    onDetails={(vendor) => setDetailVendor(vendor)}
                  />
                ))}
              </div>
              {filteredVendors.length === 0 && (
                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-10 text-center text-sm text-[#4B5563]">
                  No vendors match your filters. Try clearing location or price limits.
                </div>
              )}
            </div>
          )}

          {/* MY BOOKINGS & HISTORY */}
          {(tab === "bookings" || tab === "history") && (
            <section className="space-y-4">
              {(tab === "bookings" ? activeBookings : myBookings).length === 0 ? (
                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-12 text-center text-sm text-[#4B5563]">
                  No bookings in this view yet.
                </div>
              ) : (
                (tab === "bookings" ? activeBookings : myBookings).map((b) => (
                  <article key={b.id} className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-[#1F2937]">{b.id}</span>
                          {b.isEmergency && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-[#EA580C]">EMERGENCY</span>}
                        </div>
                        <p className="text-xs text-[#4B5563]">{b.shopName} · {b.vendorName}</p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase text-[#14532D]">
                        {t(b.status)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-bold text-[#1F2937]">{b.serviceTitle}</p>
                        <p className="text-xs text-[#4B5563]">{b.preferredDate} at {b.preferredTime} · {b.address}</p>
                      </div>
                      <p className="text-lg font-extrabold text-[#14532D]">₹{b.price}</p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {["pending", "accepted"].includes(b.status) && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              if (isSupabaseMode) await supabaseDataService.updateBookingStatus(b.id, "cancelled");
                              else bookingService.updateStatus(b.id, "cancelled", "Cancelled by customer");
                              await refresh();
                              showToast(`Booking ${b.id} cancelled.`);
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : "Could not cancel booking.");
                            }
                          }}
                          className="rounded-full border border-red-200 bg-red-50 px-4 py-1.5 text-xs font-bold text-red-700"
                        >
                          Cancel Booking
                        </button>
                      )}
                      {b.status === "completed" && !b.reviewed && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewBookingId(b.id);
                            setReviewRating(5);
                            setReviewComment("");
                          }}
                          className="rounded-full bg-[#EA580C] px-4 py-1.5 text-xs font-bold text-white"
                        >
                          Write Review
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )}
            </section>
          )}

          {/* PAYMENTS */}
          {tab === "payments" && (
            <section className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold">Demo Payment Summary</h2>
              <p className="text-xs text-[#6B7280]">No real funds are processed — all records are prototype demonstrations.</p>
              <div className="mt-4 space-y-2">
                {myBookings.filter((b) => b.status === "completed").map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-4 py-3 text-sm">
                    <span><strong>{b.id}</strong> · {b.serviceTitle} ({b.shopName})</span>
                    <span className="font-extrabold text-[#14532D]">₹{b.price} (DEMO)</span>
                  </div>
                ))}
                {myBookings.filter((b) => b.status === "completed").length === 0 && (
                  <p className="text-sm text-[#4B5563]">Completed booking receipts will appear here.</p>
                )}
              </div>
            </section>
          )}

          {/* REVIEWS */}
          {tab === "reviews" && (
            <section className="space-y-4">
              {completedBookings.filter((b) => !b.reviewed).length > 0 && (
                <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5">
                  <h3 className="text-sm font-extrabold text-[#EA580C]">Completed Bookings Ready for Review</h3>
                  <div className="mt-3 space-y-2">
                    {completedBookings.filter((b) => !b.reviewed).map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-xl bg-white p-3 text-xs">
                        <span><strong>{b.serviceTitle}</strong> by {b.shopName} ({b.id})</span>
                        <button type="button" onClick={() => setReviewBookingId(b.id)} className="rounded-full bg-[#EA580C] px-3 py-1.5 font-bold text-white">
                          Rate Now
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {reviews.filter((r) => r.userId === user.id).map((r) => (
                  <article key={r.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{r.bookingId}</span>
                      <span className="text-xs font-bold text-amber-600">{r.rating} ★</span>
                    </div>
                    <p className="mt-1 text-sm text-[#4B5563]">{r.comment}</p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* PROFILE */}
          {tab === "profile" && (
            <form onSubmit={handleSaveProfile} className="grid max-w-xl gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:grid-cols-2">
              <h2 className="text-lg font-extrabold sm:col-span-2">My Profile</h2>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-bold text-[#374151]">Full Name</span>
                <input required value={pName} onChange={(e) => setPName(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#374151]">Phone</span>
                <input required value={pPhone} onChange={(e) => setPPhone(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#374151]">City</span>
                <input required value={pCity} onChange={(e) => setPCity(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-bold text-[#374151]">Address</span>
                <input required value={pAddress} onChange={(e) => setPAddress(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <button type="submit" className="rounded-full bg-[#14532D] py-3 text-sm font-bold text-white sm:col-span-2">
                {t("save")}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Vendor Detail Modal (always reflects live Vendor Dashboard changes!) */}
      {activeVendorDetail && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-4">
                <img src={activeVendorDetail.profileImage} alt={activeVendorDetail.shopName} className="h-20 w-20 rounded-2xl object-cover" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold text-[#1F2937]">{activeVendorDetail.shopName}</h2>
                    {activeVendorDetail.verificationStatus === "verified" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                        <BadgeCheck className="h-3.5 w-3.5" /> {t("verified")}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#14532D]">{activeVendorDetail.ownerName} · {CATEGORY_MAP[activeVendorDetail.primaryCategory]?.label[lang]}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-[#4B5563]">
                    <Phone className="h-3.5 w-3.5" /> {activeVendorDetail.phone} · <MapPin className="h-3.5 w-3.5" /> {activeVendorDetail.locationArea}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setDetailVendor(null)} className="rounded-full p-2 hover:bg-[#F3F4F6]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-4 text-sm text-[#4B5563]">{activeVendorDetail.description}</p>

            <h3 className="mt-6 text-sm font-extrabold uppercase tracking-wider text-[#14532D]">Live Services & Pricing</h3>
            <div className="mt-3 space-y-2">
              {services
                .filter((s) => s.vendorId === activeVendorDetail.id)
                .map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E7EB] bg-[#F8F7F2] p-3.5">
                    <div>
                      <p className="text-sm font-bold text-[#1F2937]">{s.title}</p>
                      <p className="text-xs text-[#4B5563]">{s.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-base font-extrabold text-[#14532D]">₹{s.price}</span>
                      <button
                        type="button"
                        disabled={!s.available || !activeVendorDetail.available}
                        onClick={() => {
                          setDetailVendor(null);
                          setBookingTarget({ vendor: activeVendorDetail, service: s });
                        }}
                        className="rounded-full bg-[#EA580C] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                      >
                        Book
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            <h3 className="mt-6 text-sm font-extrabold uppercase tracking-wider text-[#14532D]">Customer Reviews</h3>
            <div className="mt-3 space-y-2">
              {reviews.filter((r) => r.vendorId === activeVendorDetail.id).map((r) => (
                <div key={r.id} className="rounded-xl border border-[#E5E7EB] p-3 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>{r.userName}</span>
                    <span className="text-amber-600">{r.rating} ★</span>
                  </div>
                  <p className="mt-1 text-[#4B5563]">{r.comment}</p>
                </div>
              ))}
              {reviews.filter((r) => r.vendorId === activeVendorDetail.id).length === 0 && (
                <p className="text-xs text-[#6B7280]">No reviews yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingTarget && (
        <BookingModal
          vendor={bookingTarget.vendor}
          selectedService={bookingTarget.service}
          isEmergency={bookingTarget.emergency}
          onClose={() => setBookingTarget(null)}
        />
      )}

      {/* Review Modal */}
      {reviewBookingId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleSubmitReview} className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-extrabold text-[#1F2937]">Rate Completed Service</h2>
            <p className="text-xs text-[#4B5563]">Booking ID: {reviewBookingId}</p>
            <div className="mt-4 flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setReviewRating(n)} aria-label={`Rate ${n} stars`}>
                  <Star className={`h-8 w-8 ${n <= reviewRating ? "fill-amber-400 text-amber-400" : "text-gray-300"}`} />
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your feedback about punctuality, pricing, and quality..."
              className="mt-4 w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none"
            />
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setReviewBookingId(null)} className="flex-1 rounded-full border border-[#E5E7EB] py-2.5 text-sm font-bold">Cancel</button>
              <button type="submit" className="flex-1 rounded-full bg-[#14532D] py-2.5 text-sm font-bold text-white">Submit Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function UserDashboardPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading User Dashboard...</div>}>
      <UserDashboardInner />
    </Suspense>
  );
}
