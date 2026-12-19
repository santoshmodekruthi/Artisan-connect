"use client";

import { ChangeEvent, FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  CalendarCheck,
  Edit3,
  HeartHandshake,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Mic,
  Plus,
  ShieldCheck,
  Star,
  Store,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Wallet,
  Wrench,
} from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import { useCoop } from "@/context/CoopContext";
import { MANUAL_AREAS } from "@/lib/cooperative/distance";
import { CATEGORY_LIST, CATEGORY_MAP } from "@/lib/cooperative/mockData";
import { authService, bookingService, vendorService } from "@/lib/cooperative/services";
import { supabaseDataService, supabaseStorageService } from "@/lib/cooperative/supabaseServices";
import type { BookingStatus, ServiceCategoryId, VendorServiceItem } from "@/lib/cooperative/types";

type VendorTab =
  | "overview"
  | "profile"
  | "services"
  | "add"
  | "bookings"
  | "earnings"
  | "welfare"
  | "reviews"
  | "availability";

function VendorDashboardInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { ready, isSupabaseMode, user, vendor, services, bookings, reviews, ledger, lang, t, refresh, signOut, openVoice, showToast } = useCoop();

  const [tab, setTab] = useState<VendorTab>(() => (params.get("tab") === "welfare" ? "welfare" : "overview"));

  // Service Form
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [sTitle, setSTitle] = useState("");
  const [sCategory, setSCategory] = useState<ServiceCategoryId>("electrician");
  const [sPrice, setSPrice] = useState("");
  const [sDesc, setSDesc] = useState("");
  const [sImage, setSImage] = useState("");
  const [sAvail, setSAvail] = useState(true);

  // Shop Profile Form
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [altPhone, setAltPhone] = useState("");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [hours, setHours] = useState("");
  const [exp, setExp] = useState("5");
  const [desc, setDesc] = useState("");
  const [profileImg, setProfileImg] = useState("");

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace("/vendor-login");
      return;
    }
    if (user.role === "user") {
      showToast("Users cannot access the Vendor Dashboard.");
      router.replace("/user-dashboard");
      return;
    }
    if (user.role === "admin") {
      router.replace("/admin-dashboard");
    }
  }, [ready, user, router, showToast]);

  useEffect(() => {
    if (vendor) {
      setSCategory(vendor.primaryCategory);
      setShopName(vendor.shopName);
      setOwnerName(vendor.ownerName);
      setPhone(vendor.phone);
      setAltPhone(vendor.altPhone || "");
      setArea(vendor.locationArea);
      setAddress(vendor.address);
      setHours(vendor.workingHours);
      setExp(String(vendor.experienceYears));
      setDesc(vendor.description);
      setProfileImg(vendor.profileImage);
    }
  }, [vendor]);

  const myServices = useMemo(() => services.filter((s) => s.vendorId === vendor?.id), [services, vendor?.id]);
  const myBookings = useMemo(() => bookings.filter((b) => b.vendorId === vendor?.id), [bookings, vendor?.id]);
  const myLedger = useMemo(() => ledger.filter((l) => l.vendorId === vendor?.id), [ledger, vendor?.id]);
  const myReviews = useMemo(() => reviews.filter((r) => r.vendorId === vendor?.id), [reviews, vendor?.id]);

  const totalGross = myLedger.reduce((s, l) => s + l.grossAmount, 0);
  const totalCoop = myLedger.reduce((s, l) => s + l.cooperativeFee, 0);
  const totalWelfare = myLedger.reduce((s, l) => s + l.welfareContribution, 0);
  const totalInsurance = myLedger.reduce((s, l) => s + l.insuranceContribution, 0);
  const totalNet = myLedger.reduce((s, l) => s + l.netPayable, 0);

  const pendingCount = myBookings.filter((b) => b.status === "pending").length;
  const completedCount = myBookings.filter((b) => b.status === "completed").length;

  const uploadOrReadImage = async (file: File, bucket: "vendor-images" | "service-images", onLoad: (url: string) => void) => {
    if (isSupabaseMode) {
      try {
        showToast("Uploading image to Supabase Storage...");
        const url = await supabaseStorageService.uploadImage(bucket, file);
        onLoad(url);
        showToast("Image uploaded to Supabase Storage!");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Upload failed.");
      }
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      showToast("Please pick an image under 1.5 MB for local preview storage.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" && onLoad(reader.result);
    reader.readAsDataURL(file);
  };

  const saveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    try {
      if (isSupabaseMode) {
        if (editingServiceId) {
          await supabaseDataService.updateService(editingServiceId, {
            title: sTitle, category: sCategory, price: Number(sPrice), description: sDesc, image: sImage || CATEGORY_MAP[sCategory].image, available: sAvail,
          });
        } else {
          await supabaseDataService.addService({
            vendorId: vendor.id, category: sCategory, title: sTitle, price: Number(sPrice),
            description: sDesc || `${sTitle} service by ${vendor.shopName}.`, image: sImage || CATEGORY_MAP[sCategory].image, available: sAvail,
          });
        }
      } else if (editingServiceId) {
        vendorService.updateServiceItem(editingServiceId, {
          title: sTitle, category: sCategory, price: Number(sPrice), description: sDesc, image: sImage || CATEGORY_MAP[sCategory].image, available: sAvail,
        });
      } else {
        vendorService.addServiceItem({
          vendorId: vendor.id, category: sCategory, title: sTitle, price: Number(sPrice),
          description: sDesc || `${sTitle} service by ${vendor.shopName}.`, image: sImage || CATEGORY_MAP[sCategory].image, available: sAvail,
        });
      }
      showToast(editingServiceId ? `Updated "${sTitle}" (₹${sPrice})!` : `Published "${sTitle}" (₹${sPrice})!`);
      setEditingServiceId(null);
      setSTitle("");
      setSPrice("");
      setSDesc("");
      setSImage("");
      await refresh();
      setTab("services");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save service.");
    }
  };

  const startEdit = (item: VendorServiceItem) => {
    setEditingServiceId(item.id);
    setSTitle(item.title);
    setSCategory(item.category);
    setSPrice(String(item.price));
    setSDesc(item.description);
    setSImage(item.image || "");
    setSAvail(item.available);
    setTab("add");
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    try {
      const patch = {
        shopName, ownerName, phone, altPhone, locationArea: area, address, workingHours: hours,
        experienceYears: Number(exp) || 0, description: desc, profileImage: profileImg || vendor.profileImage,
      };
      if (isSupabaseMode) await supabaseDataService.updateVendorProfile(vendor.id, patch);
      else vendorService.updateVendorProfile(vendor.id, patch);
      await refresh();
      showToast("Shop profile & phone updated! Live for Users.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update shop profile.");
    }
  };

  const changeBookingStatus = async (bookingId: string, status: BookingStatus) => {
    try {
      if (isSupabaseMode) await supabaseDataService.updateBookingStatus(bookingId, status);
      else bookingService.updateStatus(bookingId, status);
      await refresh();
      showToast(status === "completed" ? `Booking ${bookingId} completed & recorded in Welfare Ledger!` : `Booking ${bookingId} updated to ${t(status)}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update booking status.");
    }
  };

  if (!ready || !user || user.role !== "vendor" || !vendor) {
    return (
      <div className="min-h-screen bg-[#F8F7F2]">
        <CoopNavbar />
        <div className="p-16 text-center text-sm font-semibold text-[#4B5563]">Loading Vendor Dashboard...</div>
      </div>
    );
  }

  const sidebarItems: { id: VendorTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "profile", label: "My Shop Profile", icon: Store },
    { id: "services", label: `Manage Services (${myServices.length})`, icon: Wrench },
    { id: "add", label: editingServiceId ? "Edit Service" : "Add New Service", icon: Plus },
    { id: "bookings", label: `Bookings (${pendingCount} new)`, icon: CalendarCheck },
    { id: "earnings", label: "Earnings", icon: Wallet },
    { id: "welfare", label: "Welfare & Insurance", icon: HeartHandshake },
    { id: "reviews", label: `Ratings (${myReviews.length})`, icon: Star },
    { id: "availability", label: "Availability", icon: vendor.available ? ToggleRight : ToggleLeft },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#1F2937]">
      <CoopNavbar />

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 md:px-8 lg:grid-cols-[240px_1fr]">
        {/* Sidebar */}
        <aside className="h-fit rounded-3xl border border-[#E5E7EB] bg-white p-4 shadow-sm lg:sticky lg:top-24">
          <div className="mb-4 rounded-2xl bg-[#EA580C] p-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-orange-100">Vendor Hub</p>
            <p className="mt-1 truncate text-base font-extrabold">{vendor.shopName}</p>
            <p className="truncate text-xs text-orange-100">{vendor.ownerName}</p>
          </div>
          <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition ${
                  tab === item.id ? "bg-orange-50 text-[#EA580C]" : "text-[#4B5563] hover:bg-[#F8F7F2]"
                }`}
              >
                <item.icon className="h-4 w-4" /> {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => openVoice()}
              className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-[#14532D] hover:bg-emerald-50"
            >
              <Mic className="h-4 w-4" /> AI Voice Assistant
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                router.push("/");
              }}
              className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-[#1F2937]">{vendor.shopName}</h1>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${vendor.verificationStatus === "verified" ? "bg-emerald-50 text-[#059669]" : "bg-amber-50 text-amber-700"}`}>
                  <BadgeCheck className="h-3.5 w-3.5" /> {vendor.verificationStatus.toUpperCase()}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#4B5563]">{CATEGORY_MAP[vendor.primaryCategory]?.label[lang]} · {vendor.locationArea} · Phone: {vendor.phone}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingServiceId(null);
                  setSTitle("");
                  setSPrice("");
                  setSDesc("");
                  setTab("add");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" /> Add Service
              </button>
              <button
                type="button"
                onClick={() => openVoice()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EA580C] px-5 py-2.5 text-xs font-bold text-white"
              >
                <Mic className="h-4 w-4" /> Speak Command
              </button>
            </div>
          </div>

          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: "Active Services", value: myServices.filter((s) => s.available).length, color: "text-[#14532D]" },
                  { label: "Pending Bookings", value: pendingCount, color: "text-[#EA580C]" },
                  { label: "Completed Jobs", value: completedCount, color: "text-[#059669]" },
                  { label: "Net Earnings (Demo)", value: `₹${totalNet}`, color: "text-[#1F2937]" },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                    <p className={`text-3xl font-extrabold ${kpi.color}`}>{kpi.value}</p>
                    <p className="mt-1 text-xs font-semibold text-[#4B5563]">{kpi.label}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6">
                  <h2 className="text-base font-extrabold">Profile Completion & Status</h2>
                  <p className="mt-2 text-sm text-[#4B5563]">Rating: <strong>{vendor.rating > 0 ? `${vendor.rating.toFixed(1)} ★` : "New"}</strong> ({myReviews.length} reviews)</p>
                  <p className="mt-1 text-sm text-[#4B5563]">Availability: <strong className={vendor.available ? "text-[#059669]" : "text-red-600"}>{vendor.available ? "Online / Available" : "Offline / Unavailable"}</strong></p>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if (isSupabaseMode) await supabaseDataService.updateVendorProfile(vendor.id, { available: !vendor.available });
                        else vendorService.setAvailability(vendor.id, !vendor.available);
                        await refresh();
                        showToast(`Availability set to ${!vendor.available ? "Available" : "Unavailable"}.`);
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : "Could not update availability.");
                      }
                    }}
                    className="mt-4 rounded-full bg-[#14532D] px-5 py-2 text-xs font-bold text-white"
                  >
                    Switch to {vendor.available ? "Unavailable" : "Available"}
                  </button>
                </div>

                <div className="rounded-3xl border border-[#059669]/30 bg-emerald-50 p-6">
                  <ShieldCheck className="h-7 w-7 text-[#059669]" />
                  <h2 className="mt-2 text-base font-extrabold text-[#14532D]">Cooperative Fair Wage Protection</h2>
                  <p className="mt-1 text-xs text-[#374151]">Every completed job automatically records your Welfare & Insurance contributions in a transparent demo ledger.</p>
                  <button type="button" onClick={() => setTab("welfare")} className="mt-4 rounded-full bg-[#059669] px-5 py-2 text-xs font-bold text-white">
                    Open Welfare Ledger
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MANAGE SERVICES */}
          {tab === "services" && (
            <section className="grid gap-4 md:grid-cols-2">
              {myServices.map((item) => (
                <article key={item.id} className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
                  <div className="flex gap-4 p-4">
                    <img src={item.image || CATEGORY_MAP[item.category].image} alt={item.title} className="h-20 w-20 rounded-2xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-extrabold text-[#1F2937]">{item.title}</h3>
                        <span className="text-base font-extrabold text-[#14532D]">₹{item.price}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#4B5563]">{item.description}</p>
                      <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${item.available ? "bg-emerald-50 text-[#059669]" : "bg-gray-100 text-gray-600"}`}>
                        {item.available ? "Live on User Side" : "Paused"}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 border-t border-[#E5E7EB] bg-[#F8F7F2] p-3">
                    <button type="button" onClick={() => startEdit(item)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#14532D] bg-white py-2 text-xs font-bold text-[#14532D]">
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (isSupabaseMode) await supabaseDataService.updateService(item.id, { available: !item.available });
                          else vendorService.updateServiceItem(item.id, { available: !item.available });
                          await refresh();
                          showToast(item.available ? "Service paused." : "Service is now live.");
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : "Could not update service.");
                        }
                      }}
                      className="rounded-xl border border-[#E5E7EB] bg-white py-2 text-xs font-bold"
                    >
                      {item.available ? "Pause" : "Resume"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (isSupabaseMode) await supabaseDataService.deleteService(item.id);
                          else vendorService.deleteServiceItem(item.id);
                          await refresh();
                          showToast("Service deleted.");
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : "Could not delete service.");
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-50 py-2 text-xs font-bold text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )}

          {/* ADD / EDIT SERVICE */}
          {tab === "add" && (
            <form onSubmit={saveService} className="grid max-w-2xl gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:grid-cols-2">
              <h2 className="text-xl font-extrabold sm:col-span-2">{editingServiceId ? "Edit Service / Item" : "Add New Service / Item"}</h2>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-bold">Service / Item Name *</span>
                <input required value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="e.g., Fan Installation" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold">Category *</span>
                <select value={sCategory} onChange={(e) => setSCategory(e.target.value as ServiceCategoryId)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm">
                  {CATEGORY_LIST.map((c) => <option key={c.id} value={c.id}>{c.label.en}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold">Price (₹ INR) *</span>
                <input type="number" min="1" required value={sPrice} onChange={(e) => setSPrice(e.target.value)} placeholder="299" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-bold">Description</span>
                <textarea rows={3} value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="Describe what is included in this service..." className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              </label>
              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#14532D] bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#14532D]">
                  <ImagePlus className="h-4 w-4" /> Upload Service Photo (Optional)
                  <input type="file" accept="image/*" onChange={(e: ChangeEvent<HTMLInputElement>) => e.target.files?.[0] && void uploadOrReadImage(e.target.files[0], "service-images", setSImage)} className="sr-only" />
                </label>
                {sImage && <img src={sImage} alt="Preview" className="mt-2 h-20 w-20 rounded-xl object-cover" />}
              </div>
              <label className="flex items-center gap-2 text-xs font-bold sm:col-span-2">
                <input type="checkbox" checked={sAvail} onChange={(e) => setSAvail(e.target.checked)} className="accent-[#14532D]" />
                Available immediately on User Dashboard
              </label>
              <button type="submit" className="rounded-full bg-[#14532D] py-3.5 text-sm font-bold text-white sm:col-span-2">
                {editingServiceId ? "Save Changes" : "Publish Service"}
              </button>
            </form>
          )}

          {/* BOOKINGS */}
          {tab === "bookings" && (
            <section className="space-y-4">
              {myBookings.length === 0 ? (
                <div className="rounded-3xl border border-[#E5E7EB] bg-white p-12 text-center text-sm">No booking requests yet.</div>
              ) : (
                myBookings.map((b) => (
                  <article key={b.id} className="rounded-3xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                      <div>
                        <span className="font-extrabold">{b.id} · {b.serviceTitle}</span>
                        {b.isEmergency && <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-[#EA580C]">EMERGENCY</span>}
                        <p className="text-xs text-[#4B5563]">{b.userName} ({b.userPhone}) · {b.address}</p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase text-[#14532D]">{t(b.status)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-lg font-extrabold text-[#14532D]">₹{b.price}</p>
                      <div className="flex flex-wrap gap-2">
                        {b.status === "pending" && (
                          <>
                            <button type="button" onClick={() => changeBookingStatus(b.id, "accepted")} className="rounded-full bg-[#14532D] px-4 py-1.5 text-xs font-bold text-white">Accept</button>
                            <button type="button" onClick={() => changeBookingStatus(b.id, "rejected")} className="rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white">Reject</button>
                          </>
                        )}
                        {b.status === "accepted" && (
                          <button type="button" onClick={() => changeBookingStatus(b.id, "on_the_way")} className="rounded-full bg-[#059669] px-4 py-1.5 text-xs font-bold text-white">Mark On the Way</button>
                        )}
                        {["accepted", "worker_assigned", "on_the_way"].includes(b.status) && (
                          <button type="button" onClick={() => changeBookingStatus(b.id, "in_progress")} className="rounded-full bg-amber-600 px-4 py-1.5 text-xs font-bold text-white">Mark In Progress</button>
                        )}
                        {["accepted", "on_the_way", "in_progress"].includes(b.status) && (
                          <button type="button" onClick={() => changeBookingStatus(b.id, "completed")} className="rounded-full bg-[#EA580C] px-4 py-1.5 text-xs font-bold text-white">Mark Completed</button>
                        )}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </section>
          )}

          {/* WELFARE & FAIR WAGE LEDGER */}
          {(tab === "welfare" || tab === "earnings") && (
            <section className="space-y-5">
              <div className="rounded-3xl bg-[#14532D] p-6 text-white">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">Transparent Demo Ledger · Artisan Connect</p>
                <h2 className="mt-1 text-2xl font-extrabold">Fair Wage, Welfare & Insurance Breakdown</h2>
                <p className="mt-1 text-xs text-emerald-100">No real money transfers or live insurance policies are active in this prototype.</p>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    ["Gross Earned", `₹${totalGross}`],
                    ["Co-op Fee (4%)", `₹${totalCoop}`],
                    ["Welfare (2%)", `₹${totalWelfare}`],
                    ["Insurance (2%)", `₹${totalInsurance}`],
                    ["Net Payable", `₹${totalNet}`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl bg-white/10 p-3.5">
                      <p className="text-[10px] font-bold uppercase text-emerald-200">{k}</p>
                      <p className="mt-1 text-xl font-extrabold">{v}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-[#E5E7EB] bg-[#F8F7F2] text-xs uppercase text-[#4B5563]">
                    <tr>
                      <th className="p-4">Txn ID</th>
                      <th className="p-4">Service</th>
                      <th className="p-4">Gross</th>
                      <th className="p-4">Co-op</th>
                      <th className="p-4">Welfare</th>
                      <th className="p-4">Insurance</th>
                      <th className="p-4 text-right">Net Payable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myLedger.map((entry) => (
                      <tr key={entry.id} className="border-b border-[#E5E7EB]">
                        <td className="p-4 font-bold">{entry.id} <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[9px] text-[#EA580C]">DEMO</span></td>
                        <td className="p-4">{entry.serviceTitle} ({entry.bookingId})</td>
                        <td className="p-4 font-semibold">₹{entry.grossAmount}</td>
                        <td className="p-4 text-[#6B7280]">-₹{entry.cooperativeFee}</td>
                        <td className="p-4 text-[#059669]">-₹{entry.welfareContribution}</td>
                        <td className="p-4 text-[#059669]">-₹{entry.insuranceContribution}</td>
                        <td className="p-4 text-right font-extrabold text-[#14532D]">₹{entry.netPayable}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* REVIEWS */}
          {tab === "reviews" && (
            <section className="space-y-3">
              <div className="rounded-3xl border border-[#E5E7EB] bg-white p-5">
                <p className="text-sm font-bold">Average Rating: <span className="text-xl text-amber-600">{vendor.rating > 0 ? `${vendor.rating.toFixed(1)} ★` : "New"}</span> ({myReviews.length} reviews)</p>
              </div>
              {myReviews.map((r) => (
                <article key={r.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                  <div className="flex items-center justify-between font-bold text-sm">
                    <span>{r.userName}</span>
                    <span className="text-amber-600">{r.rating} ★</span>
                  </div>
                  <p className="mt-1 text-sm text-[#4B5563]">{r.comment}</p>
                </article>
              ))}
            </section>
          )}

          {/* AVAILABILITY */}
          {tab === "availability" && (
            <section className="max-w-lg rounded-3xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
              <h2 className="text-xl font-extrabold">Shop Availability Status</h2>
              <p className="mt-2 text-sm text-[#4B5563]">Currently: <strong className={vendor.available ? "text-[#059669]" : "text-red-600"}>{vendor.available ? "Available for Bookings" : "Unavailable / Busy"}</strong></p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    if (isSupabaseMode) await supabaseDataService.updateVendorProfile(vendor.id, { available: !vendor.available });
                    else vendorService.setAvailability(vendor.id, !vendor.available);
                    await refresh();
                    showToast(`Availability set to ${!vendor.available ? "Available" : "Unavailable"}.`);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : "Could not update availability.");
                  }
                }}
                className={`mt-5 rounded-full px-8 py-3.5 text-sm font-bold text-white ${vendor.available ? "bg-gray-700" : "bg-[#059669]"}`}
              >
                Mark as {vendor.available ? "Unavailable" : "Available"}
              </button>
            </section>
          )}

          {/* MY SHOP PROFILE */}
          {tab === "profile" && (
            <form onSubmit={saveProfile} className="grid max-w-2xl gap-4 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:grid-cols-2">
              <h2 className="text-xl font-extrabold sm:col-span-2">Edit Shop Profile</h2>
              <label className="block"><span className="mb-1 block text-xs font-bold">Shop Name</span><input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold">Owner Name</span><input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold">Primary Phone (updates live on User side)</span><input required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold">Alternate Phone</span><input value={altPhone} onChange={(e) => setAltPhone(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <label className="block">
                <span className="mb-1 block text-xs font-bold">Location Area</span>
                <select value={area} onChange={(e) => setArea(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm">
                  {MANUAL_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </label>
              <label className="block"><span className="mb-1 block text-xs font-bold">Working Hours</span><input value={hours} onChange={(e) => setHours(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-bold">Address</span><input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <label className="block"><span className="mb-1 block text-xs font-bold">Experience (years)</span><input type="number" min="0" value={exp} onChange={(e) => setExp(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <div className="flex items-end gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#14532D] bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#14532D]">
                  <ImagePlus className="h-4 w-4" /> Change Image
                  <input type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && void uploadOrReadImage(e.target.files[0], "vendor-images", setProfileImg)} className="sr-only" />
                </label>
                {profileImg && <img src={profileImg} alt="Shop preview" className="h-12 w-12 rounded-xl border border-[#E5E7EB] object-cover" />}
              </div>
              <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-bold">Description</span><textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3 py-2.5 text-sm" /></label>
              <button type="submit" className="rounded-full bg-[#14532D] py-3.5 text-sm font-bold text-white sm:col-span-2">Save Shop Profile</button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}

export default function VendorDashboardPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm">Loading Vendor Dashboard...</div>}>
      <VendorDashboardInner />
    </Suspense>
  );
}
