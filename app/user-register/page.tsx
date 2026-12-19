"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, UserPlus } from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";
import GoogleAuthButton from "@/components/cooperative/GoogleAuthButton";
import { useCoop } from "@/context/CoopContext";
import { authService } from "@/lib/cooperative/services";
import { supabaseAuthService } from "@/lib/cooperative/supabaseServices";
import type { CoopLang } from "@/lib/cooperative/types";

export default function UserRegisterPage() {
  const router = useRouter();
  const { isSupabaseMode, refresh, showToast, setLang } = useCoop();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [preferredLanguage, setPreferredLanguage] = useState<CoopLang>("en");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      if (isSupabaseMode) {
        const res = await supabaseAuthService.signUpUser({
          fullName, phone, email, password, confirmPassword, address, city, preferredLanguage,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setLang(preferredLanguage);
        if (res.needsEmailConfirmation) {
          setInfo(res.message);
          return;
        }
        await refresh();
        showToast(res.message);
        router.push("/user-dashboard");
      } else {
        const res = authService.registerUser({
          fullName, phone, email, password, confirmPassword, address, city, preferredLanguage,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setLang(preferredLanguage);
        await refresh();
        showToast(`Welcome, ${res.user.fullName}! Account created (preview mode).`);
        router.push("/user-dashboard");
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
      <main className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-7 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#14532D] text-white">
              <UserPlus className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#1F2937]">Register as User</h1>
              <p className="text-xs text-[#4B5563]">Powered by Supabase Authentication &amp; Postgres.</p>
            </div>
          </div>

          {info ? (
            <div className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#059669]" />
              <p className="mt-3 text-sm font-bold text-[#14532D]">{info}</p>
              <Link href="/user-login" className="mt-4 inline-flex rounded-full bg-[#14532D] px-6 py-2.5 text-xs font-bold text-white">
                Go to User Login
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-6">
                <GoogleAuthButton role="user" onError={setError} />
              </div>

              <div className="my-5 flex items-center gap-3 text-xs font-semibold text-[#9CA3AF]">
                <span className="h-px flex-1 bg-[#E5E7EB]" />
                <span>or register with email</span>
                <span className="h-px flex-1 bg-[#E5E7EB]" />
              </div>

              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Full Name *</span>
                  <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g., Ananya Rao" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#14532D]" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Phone Number *</span>
                  <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Email Address *</span>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Password *</span>
                  <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 characters" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Confirm Password *</span>
                  <input type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Address *</span>
                  <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat/House No, Street, Area" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">City *</span>
                  <input required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#374151]">Preferred Language *</span>
                  <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as CoopLang)} className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm outline-none">
                    <option value="en">English</option>
                    <option value="te">తెలుగు (Telugu)</option>
                    <option value="hi">हिंदी (Hindi)</option>
                  </select>
                </label>

                {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 sm:col-span-2" role="alert">{error}</p>}

                <button disabled={busy} type="submit" className="rounded-full bg-[#14532D] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#0F3F22] disabled:opacity-50 sm:col-span-2">
                  {busy ? "Creating Account..." : "Create User Account"}
                </button>
              </form>
            </>
          )}

          <p className="mt-5 text-center text-xs text-[#4B5563]">
            Already registered? <Link href="/user-login" className="font-bold text-[#14532D] underline">User Login</Link>
            {" · "}
            <Link href="/vendor-register" className="font-bold text-[#EA580C] underline">Register as Vendor</Link>
          </p>
        </div>
      </main>
      <CoopFooter />
    </div>
  );
}
