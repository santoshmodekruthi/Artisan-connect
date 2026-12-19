"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ShieldCheck, Store, User } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { useAuth } from "@/context/AuthContext";

type LoginRole = "customer" | "vendor" | "admin";

const DEMO_CREDS: Record<LoginRole, { email: string; password: string; note: string }> = {
  customer: { email: "customer@demo.in", password: "Demo@123", note: "Ananya Rao (Visakhapatnam)" },
  vendor: { email: "vendor@demo.in", password: "Demo@123", note: "Lakshmi Devi — Coastal Clay & Loom (Demo)" },
  admin: { email: "admin@demo.in", password: "Admin@123", note: "Marketplace Admin" },
};

function LoginContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { refreshAuth, user, role: authRole } = useAuth();

  const initialRole = (params.get("role") as LoginRole) || "customer";
  const [role, setRole] = useState<LoginRole>(["customer", "vendor", "admin"].includes(initialRole) ? initialRole : "customer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user && authRole) {
      router.replace(authRole === "admin" ? "/admin/dashboard" : authRole === "vendor" ? "/vendor/dashboard" : "/customer/dashboard");
    }
  }, [user, authRole, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, expectedRole: role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        return;
      }
      await refreshAuth();
      const target =
        data.user.role === "admin" ? "/admin/dashboard" : data.user.role === "vendor" ? "/vendor/dashboard" : "/customer/dashboard";
      router.push(target);
    } catch {
      setError("Network error while logging in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-[32px] border border-[#E4D5C3] bg-white p-6 shadow-lg sm:p-8">
        <h1 className="text-center font-display text-3xl font-bold text-[#2A1A10]">Welcome Back</h1>
        <p className="mt-1 text-center text-sm text-[#6B5446]">Choose your role to sign in securely.</p>

        {/* Role Tabs */}
        <div className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-[#FAF6F1] p-1.5">
          {([
            ["customer", "Customer", User],
            ["vendor", "Vendor", Store],
            ["admin", "Admin", ShieldCheck],
          ] as [LoginRole, string, typeof User][]).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRole(key);
                setError("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                role === key ? "bg-[#C2410C] text-white shadow" : "text-[#6F4E37] hover:bg-white"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Email Address</span>
            <div className="flex items-center gap-2 rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5">
              <Mail className="h-4 w-4 text-[#9A3F1F]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Password</span>
            <div className="flex items-center gap-2 rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5">
              <Lock className="h-4 w-4 text-[#9A3F1F]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full bg-transparent py-3 text-sm outline-none"
              />
            </div>
          </label>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-2xl bg-[#C2410C] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#9A3F1F] disabled:opacity-50"
          >
            {busy ? "Signing in..." : `Sign in as ${role.charAt(0).toUpperCase() + role.slice(1)}`}
          </button>
        </form>

        {/* Demo Account Quick Fill */}
        <div className="mt-5 rounded-2xl border border-dashed border-[#D4B896] bg-[#FFF8F0] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[#6F4E37]">Demo {role} account</p>
              <p className="text-[#6B5446]">{DEMO_CREDS[role].email} · {DEMO_CREDS[role].note}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEmail(DEMO_CREDS[role].email);
                setPassword(DEMO_CREDS[role].password);
                setError("");
              }}
              className="shrink-0 rounded-full bg-[#6F4E37] px-3 py-1.5 font-bold text-white hover:bg-[#4A3220]"
            >
              Auto-fill
            </button>
          </div>
        </div>

        {role !== "admin" && (
          <p className="mt-5 text-center text-sm text-[#6B5446]">
            Don&apos;t have an account?{" "}
            <Link href={`/register?role=${role}`} className="font-bold text-[#C2410C] hover:underline">
              Register as {role === "vendor" ? "Artisan / Vendor" : "Customer"}
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />
      <Suspense fallback={<div className="p-16 text-center text-sm">Loading login...</div>}>
        <LoginContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
