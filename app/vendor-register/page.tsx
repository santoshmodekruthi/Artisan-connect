"use client";

import { ChangeEvent, FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ImagePlus, Store } from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";
import GoogleAuthButton from "@/components/cooperative/GoogleAuthButton";
import { useCoop } from "@/context/CoopContext";
import { MANUAL_AREAS } from "@/lib/cooperative/distance";
import { CATEGORY_LIST } from "@/lib/cooperative/mockData";
import { authService } from "@/lib/cooperative/services";
import { supabaseAuthService } from "@/lib/cooperative/supabaseServices";
import type { ServiceCategoryId } from "@/lib/cooperative/types";

const SKILL_SUGGESTIONS: Record<ServiceCategoryId, string[]> = {
  electrician: ["Fan Installation", "Switch Repair", "Wiring Repair", "Inverter Setup", "MCB Check"],
  plumber: ["Tap Repair", "Pipe Leakage", "Bathroom Fitting", "Drain Cleaning", "Tank Motor"],
  carpenter: ["Door Repair", "Furniture Repair", "Shelf Installation", "Lock Repair", "Wardrobe Hinges"],
  caregiver: ["Elder Care", "Post-Surgery Care", "Daily Assistance", "Medication Reminders"],
  painter: ["Interior Painting", "Exterior Painting", "Waterproofing", "Wall Putty"],
  appliance_repair: ["AC Service", "Washing Machine", "Refrigerator", "Geyser Repair"],
};

export default function VendorRegisterPage() {
  const router = useRouter();
  const { isSupabaseMode, refresh, showToast } = useCoop();

  const [fullName, setFullName] = useState("");
  const [shopName, setShopName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [category, setCategory] = useState<ServiceCategoryId>("electrician");
  const [skills, setSkills] = useState<string[]>(["Fan Installation"]);
  const [experienceYears, setExperienceYears] = useState("5");
  const [address, setAddress] = useState("");
  const [locationArea, setLocationArea] = useState("Kukatpally");
  const [city, setCity] = useState("Hyderabad");
  const [state, setState] = useState("Telangana");
  const [pinCode, setPinCode] = useState("500072");
  const [profileImage, setProfileImage] = useState("");
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const toggleSkill = (skill: string) => {
    setSkills((prev) => (prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]));
  };

  const handleImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Please select an image under 5 MB.");
      return;
    }
    setProfileImageFile(file);
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" && setProfileImage(reader.result);
    reader.readAsDataURL(file);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (isSupabaseMode) {
        const res = await supabaseAuthService.signUpVendor({
          fullName, shopName, phone, email, password, confirmPassword,
          primaryCategory: category, skills, experienceYears: Number(experienceYears) || 1,
          address, city, state, pinCode, locationArea, description, profileImageFile,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        if (res.needsEmailConfirmation) {
          setInfo(res.message);
          return;
        }
        await refresh();
        showToast(res.message);
        router.push("/vendor-dashboard");
      } else {
        const res = authService.registerVendor({
          fullName, shopName, phone, email, password, confirmPassword,
          primaryCategory: category, skills, experienceYears: Number(experienceYears) || 1,
          address, city, state, pinCode, locationArea, profileImage: profileImage || undefined, description,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        await refresh();
        showToast(`Shop "${shopName}" registered (preview mode)!`);
        router.push("/vendor-dashboard");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2]">
      <CoopNavbar />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-7 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EA580C] text-white">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#1F2937]">Register as Vendor</h1>
              <p className="text-xs text-[#4B5563]">Saved directly to Supabase vendor_profiles &amp; Auth.</p>
            </div>
          </div>

          {info ? (
            <div className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#059669]" />
              <p className="mt-3 text-sm font-bold text-[#14532D]">{info}</p>
              <Link href="/vendor-login" className="mt-4 inline-flex rounded-full bg-[#EA580C] px-6 py-2.5 text-xs font-bold text-white">
                Go to Vendor Login
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-6">
                <GoogleAuthButton role="vendor" onError={setError} />
              </div>

              <div className="my-5 flex items-center gap-3 text-xs font-semibold text-[#9CA3AF]">
                <span className="h-px flex-1 bg-[#E5E7EB]" />
                <span>or register with email</span>
                <span className="h-px flex-1 bg-[#E5E7EB]" />
              </div>

              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Owner Full Name *</span>
                  <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Business / Shop Name *</span>
                  <input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Phone Number *</span>
                  <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Email Address *</span>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Password *</span>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Confirm Password *</span>
                  <input type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Service Category *</span>
                  <select
                    value={category}
                    onChange={(e) => {
                      const next = e.target.value as ServiceCategoryId;
                      setCategory(next);
                      setSkills([SKILL_SUGGESTIONS[next][0]]);
                    }}
                    className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm"
                  >
                    {CATEGORY_LIST.map((c) => <option key={c.id} value={c.id}>{c.label.en}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Experience (Years)</span>
                  <input type="number" min="0" max="60" required value={experienceYears} onChange={(e) => setExperienceYears(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
                </label>
                <div className="sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-bold text-[#374151]">Select Skills</span>
                  <div className="flex flex-wrap gap-2">
                    {SKILL_SUGGESTIONS[category].map((skill) => {
                      const active = skills.includes(skill);
                      return (
                        <button key={skill} type="button" onClick={() => toggleSkill(skill)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${active ? "bg-[#14532D] text-white" : "border border-[#E5E7EB] bg-[#F8F7F2] text-[#374151]"}`}>
                          {active ? "✓ " : "+ "}{skill}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Shop Address *</span>
                  <input required value={address} onChange={(e) => setAddress(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Service Location Area *</span>
                  <select value={locationArea} onChange={(e) => setLocationArea(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm">
                    {MANUAL_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">City *</span>
                  <input required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">State *</span>
                  <input required value={state} onChange={(e) => setState(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">PIN Code *</span>
                  <input required value={pinCode} onChange={(e) => setPinCode(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Short Business Description</span>
                  <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
                </label>
                <div className="sm:col-span-2">
                  <div className="flex items-center gap-3">
                    {profileImage && <img src={profileImage} alt="Preview" className="h-14 w-14 rounded-2xl object-cover border" />}
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#14532D] bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#14532D]">
                      <ImagePlus className="h-4 w-4" /> Upload Shop Image
                      <input type="file" accept="image/*" onChange={handleImage} className="sr-only" />
                    </label>
                  </div>
                </div>

                {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 sm:col-span-2" role="alert">{error}</p>}

                <button disabled={busy} type="submit" className="rounded-full bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#C2410C] disabled:opacity-50 sm:col-span-2">
                  {busy ? "Creating Vendor Profile..." : "Register Vendor Shop"}
                </button>
              </form>
            </>
          )}

          <p className="mt-5 text-center text-xs text-[#4B5563]">
            Already registered? <Link href="/vendor-login" className="font-bold text-[#EA580C] underline">Vendor Login</Link>
          </p>
        </div>
      </main>
      <CoopFooter />
    </div>
  );
}
