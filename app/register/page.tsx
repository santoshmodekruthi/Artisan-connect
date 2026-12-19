"use client";

import { ChangeEvent, FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ImagePlus, Mic, Store, User } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "@/context/AuthContext";
import type { CategoryRecord } from "@/lib/db/types";

function RegisterContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { refreshAuth } = useAuth();

  const initialRole = params.get("role") === "vendor" ? "vendor" : "customer";
  const [role, setRole] = useState<"customer" | "vendor">(initialRole);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);

  // Shared fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState("Andhra Pradesh");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "te" | "hi">("en");

  // Vendor-only fields
  const [shopName, setShopName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [category, setCategory] = useState("Handmade Pottery");
  const [description, setDescription] = useState("");
  const [yearsOfExperience, setYearsOfExperience] = useState("5");
  const [profilePhoto, setProfilePhoto] = useState("");
  const [consentPublicPhone, setConsentPublicPhone] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
  }, []);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload?purpose=avatar", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setProfilePhoto(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = {
        role,
        fullName,
        email,
        mobile,
        password,
        state,
        district,
        city,
        preferredLanguage,
        ...(role === "vendor"
          ? {
              shopName,
              fullAddress,
              category,
              description,
              yearsOfExperience: Number(yearsOfExperience) || 0,
              profilePhoto,
              consentPublicPhone,
            }
          : {}),
      };
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        return;
      }
      await refreshAuth();
      router.push(role === "vendor" ? "/vendor/dashboard" : "/customer/dashboard");
    } catch {
      setError("Network error while creating your account.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div className="rounded-[32px] border border-[#E4D5C3] bg-white p-6 shadow-lg sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#2A1A10]">
              {role === "vendor" ? "Artisan / Vendor Registration" : "Customer Registration"}
            </h1>
            <p className="mt-1 text-sm text-[#6B5446]">Join Artisan Connect and support traditional Indian crafts.</p>
          </div>
          {role === "vendor" && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("arti:open", { detail: { prompt: "I want to sell my handmade products" } }))}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4E8] px-4 py-2 text-xs font-bold text-[#C2410C] hover:bg-[#F5E0CA]"
            >
              <Mic className="h-4 w-4" /> Register by Voice
            </button>
          )}
        </div>

        {/* Account Type Switch */}
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-[#FAF6F1] p-1.5">
          <button
            type="button"
            onClick={() => setRole("customer")}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
              role === "customer" ? "bg-[#2F6B4F] text-white shadow" : "text-[#6F4E37]"
            }`}
          >
            <User className="h-4 w-4" /> Customer Account
          </button>
          <button
            type="button"
            onClick={() => setRole("vendor")}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
              role === "vendor" ? "bg-[#C2410C] text-white shadow" : "text-[#6F4E37]"
            }`}
          >
            <Store className="h-4 w-4" /> Artisan / Vendor
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">{role === "vendor" ? "Artisan Full Name *" : "Full Name *"}</span>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g., Lakshmi Devi" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          {role === "vendor" && (
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#6B5446]">Business / Shop Name *</span>
              <input required value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="e.g., Coastal Clay Studio" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Email Address *</span>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Mobile Number (10 digits) *</span>
            <input type="tel" required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="9848012345" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Password (min 6 chars) *</span>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a strong password" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Preferred Language *</span>
            <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as "en" | "te" | "hi")} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none">
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">State *</span>
            <input required value={state} onChange={(e) => setState(e.target.value)} placeholder="Andhra Pradesh" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">District *</span>
            <input required value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Visakhapatnam" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">City / Village *</span>
            <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g., Bheemunipatnam / Kondapalli" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
          </label>

          {role === "vendor" && (
            <>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-bold text-[#6B5446]">Full Workshop / Shop Address *</span>
                <input required value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} placeholder="House/Street, Landmark, Village/City, PIN" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none focus:border-[#C2410C]" />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#6B5446]">Artisan Category *</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none">
                  {(categories.length
                    ? categories.map((c) => c.name)
                    : [
                        "Handmade Pottery",
                        "Wooden Handicrafts",
                        "Handmade Jewellery",
                        "Handloom and Textiles",
                        "Traditional Paintings",
                        "Bamboo Crafts",
                        "Handmade Bags",
                        "Home Decor",
                        "Traditional Toys",
                        "Eco-friendly Products",
                      ]
                  ).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#6B5446]">Years of Experience *</span>
                <input type="number" min="0" max="80" required value={yearsOfExperience} onChange={(e) => setYearsOfExperience(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-bold text-[#6B5446]">Short Business Description</span>
                <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your craft tradition and handmade products..." className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
              </label>

              <div className="sm:col-span-2">
                <span className="mb-1 block text-xs font-bold text-[#6B5446]">Profile Photo (Optional)</span>
                <div className="flex items-center gap-3">
                  {profilePhoto && <img src={profilePhoto} alt="Preview" className="h-14 w-14 rounded-2xl object-cover border border-[#E4D5C3]" />}
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#C2410C] bg-[#FFF4E8] px-4 py-2.5 text-xs font-bold text-[#9A3F1F]">
                    <ImagePlus className="h-4 w-4" />
                    {uploadingPhoto ? "Uploading..." : "Upload Profile Photo"}
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
                  </label>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-[#EAF7F0] px-4 py-3 text-xs font-semibold text-[#2F6B4F] sm:col-span-2">
                <input
                  type="checkbox"
                  checked={consentPublicPhone}
                  onChange={(e) => setConsentPublicPhone(e.target.checked)}
                  className="h-4 w-4 accent-[#2F6B4F]"
                />
                I consent to showing my mobile number & WhatsApp contact publicly to customers.
              </label>
            </>
          )}

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 sm:col-span-2" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || uploadingPhoto}
            className="rounded-2xl bg-[#C2410C] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#9A3F1F] disabled:opacity-50 sm:col-span-2"
          >
            {busy ? "Creating Account..." : role === "vendor" ? "Create Artisan Account" : "Create Customer Account"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#6B5446]">
          Already registered?{" "}
          <Link href={`/login?role=${role}`} className="font-bold text-[#C2410C] hover:underline">Login here</Link>
        </p>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />
      <Suspense fallback={<div className="p-16 text-center text-sm">Loading registration...</div>}>
        <RegisterContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
