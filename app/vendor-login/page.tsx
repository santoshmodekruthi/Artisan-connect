"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, MapPin, Phone, Store } from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";
import GoogleAuthButton from "@/components/cooperative/GoogleAuthButton";
import { useCoop } from "@/context/CoopContext";
import { authService } from "@/lib/cooperative/services";
import { supabaseAuthService } from "@/lib/cooperative/supabaseServices";

export default function VendorLoginPage() {
  const router = useRouter();
  const { isSupabaseMode, refresh, showToast } = useCoop();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [forgotMsg, setForgotMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setForgotMsg("");
    setNeedsConfirm(false);
    setBusy(true);
    try {
      const res = isSupabaseMode
        ? await supabaseAuthService.signIn(email, password, "vendor")
        : authService.login(email, password, "vendor");
      if (!res.ok) {
        setError(res.error);
        if ("needsConfirmation" in res && res.needsConfirmation) setNeedsConfirm(true);
        return;
      }
      await refresh();
      showToast(`Welcome back, ${res.user.fullName}!`);
      router.push("/vendor-dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setForgotMsg("");
    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    const res = await supabaseAuthService.resendVerification(email);
    if (res.ok) {
      setForgotMsg("Verification email sent! Please check your inbox and spam folder.");
      setNeedsConfirm(false);
    } else {
      setError(res.error);
    }
  };

  const handleForgot = async () => {
    setError("");
    setForgotMsg("");
    setNeedsConfirm(false);
    if (!email.trim()) {
      setError("Enter your email address first to receive a password reset link.");
      return;
    }
    if (!isSupabaseMode) {
      setForgotMsg("Preview mode active: use 123456 for vendor@gmail.com.");
      return;
    }
    try {
      const res = await supabaseAuthService.resetPassword(email);
      if (res.ok) setForgotMsg("Password reset email sent! Check your inbox and open the link on this PC.");
      else setError(res.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2]">
      <CoopNavbar />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl border border-[#E5E7EB] bg-white p-7 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EA580C] text-white">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-[#1F2937]">Vendor Login</h1>
              <p className="text-xs text-[#4B5563]">
                {isSupabaseMode ? "Connected to live Supabase Auth." : "Preview Mode (local browser storage)."}
              </p>
            </div>
          </div>

          <div className="mt-6">
            <GoogleAuthButton role="vendor" onError={setError} />
          </div>

          <div className="my-5 flex items-center gap-3 text-xs font-semibold text-[#9CA3AF]">
            <span className="h-px flex-1 bg-[#E5E7EB]" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-[#E5E7EB]" />
          </div>

          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#374151]">Email Address</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="shop@example.com"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-3 text-sm outline-none transition focus:border-[#EA580C]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#374151]">Password</span>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-3 pr-11 text-sm outline-none transition focus:border-[#EA580C]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#EA580C]"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <div className="text-right text-xs">
              <button type="button" onClick={() => void handleForgot()} className="font-bold text-[#EA580C] hover:underline">
                Forgot password?
              </button>
            </div>
            {forgotMsg && <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs font-medium text-[#EA580C]">{forgotMsg}</p>}
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700" role="alert">{error}</p>}
            {needsConfirm && isSupabaseMode && (
              <button
                type="button"
                onClick={() => void handleResend()}
                className="w-full rounded-full border border-[#EA580C] bg-orange-50 py-2 text-xs font-bold text-[#EA580C] hover:bg-orange-100"
              >
                Resend Verification Email
              </button>
            )}

            <button
              disabled={busy}
              type="submit"
              className="w-full rounded-full bg-[#EA580C] py-3.5 text-sm font-bold text-white shadow transition hover:bg-[#C2410C] disabled:opacity-50"
            >
              {busy ? "Signing in..." : "Login as Vendor"}
            </button>
          </form>

          <div className="mt-5 rounded-2xl border border-[#EA580C]/25 bg-orange-50/70 p-4 text-xs text-[#1F2937]">
            <div className="flex items-center justify-between gap-2">
              <p className="font-extrabold uppercase tracking-wider text-[#EA580C]">Demo Vendor Login</p>
              <button
                type="button"
                onClick={() => {
                  setEmail("vendor@gmail.com");
                  setPassword("123456");
                  setError("");
                }}
                className="rounded-full bg-[#EA580C] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#C2410C]"
              >
                Fill Demo
              </button>
            </div>
            <p className="mt-2 font-bold text-[#14532D]">Sri Sai Electrical Works (Ramesh Kumar)</p>
            <p>Email: <span className="font-mono font-bold">vendor@gmail.com</span> · Password: <span className="font-mono font-bold">123456</span></p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#374151]">
              <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3 text-[#EA580C]" /> Kukatpally, Hyderabad</span>
              <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3 text-[#EA580C]" /> 9876543210</span>
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-[#4B5563]">
            New vendor? <Link href="/vendor-register" className="font-bold text-[#EA580C] underline">Register as Vendor</Link>
            {" · "}
            <Link href="/user-login" className="font-bold text-[#14532D] underline">User Login</Link>
          </p>
        </div>
      </main>
      <CoopFooter />
    </div>
  );
}
