"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, KeyRound } from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabaseClient";

function ResetPasswordInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!isSupabaseConfigured) {
        if (active) {
          setError("Supabase is not configured in .env.local.");
          setReady(true);
        }
        return;
      }

      const urlError = params.get("error_description") || params.get("error");
      if (urlError) {
        if (active) {
          setError(urlError);
          setReady(true);
        }
        return;
      }

      const sb = getSupabaseClient();
      const code = params.get("code");
      if (code) {
        const { error: exchErr } = await sb.auth.exchangeCodeForSession(code);
        if (exchErr && active) {
          setError(exchErr.message);
        }
      }

      const { data } = await sb.auth.getSession();
      if (active) {
        setHasSession(Boolean(data.session));
        setReady(true);
      }

      const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === "PASSWORD_RECOVERY" || session) {
          setHasSession(true);
          setError("");
        }
      });
      return () => sub.subscription.unsubscribe();
    }

    let cleanup: (() => void) | undefined;
    void init().then((fn) => {
      cleanup = fn;
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [params]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const sb = getSupabaseClient();
      const { error: upErr } = await sb.auth.updateUser({ password });
      if (upErr) {
        setError(upErr.message);
        return;
      }
      setDone(true);
      window.setTimeout(() => router.push("/user-login"), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-3xl border border-[#E5E7EB] bg-white p-7 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#14532D] text-white">
            <KeyRound className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1F2937]">Reset Password</h1>
            <p className="text-xs text-[#4B5563]">Choose a new password for your Artisan Connect account.</p>
          </div>
        </div>

        {done ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#059669]" />
            <p className="mt-3 text-sm font-bold text-[#14532D]">Password updated successfully! Redirecting to login...</p>
            <Link href="/user-login" className="mt-4 inline-flex rounded-full bg-[#14532D] px-6 py-2.5 text-xs font-bold text-white">
              Go to Login
            </Link>
          </div>
        ) : !ready ? (
          <p className="mt-6 text-center text-sm text-[#4B5563]">Verifying reset link...</p>
        ) : !hasSession ? (
          <div className="mt-6 space-y-4">
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{error}</p>}
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
              This reset link is missing or expired. Please request a fresh password reset link from User Login or Vendor Login.
            </p>
            <div className="flex gap-2">
              <Link href="/user-login" className="flex-1 rounded-full bg-[#14532D] py-2.5 text-center text-xs font-bold text-white">
                User Login
              </Link>
              <Link href="/vendor-login" className="flex-1 rounded-full border border-[#E5E7EB] py-2.5 text-center text-xs font-bold text-[#1F2937]">
                Vendor Login
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#374151]">New Password *</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-3 text-sm outline-none focus:border-[#14532D]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#374151]">Confirm New Password *</span>
              <input
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-3 text-sm outline-none focus:border-[#14532D]"
              />
            </label>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-[#14532D] py-3.5 text-sm font-bold text-white shadow hover:bg-[#0F3F22] disabled:opacity-50"
            >
              {busy ? "Saving..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F8F7F2]">
      <CoopNavbar />
      <Suspense fallback={<div className="p-16 text-center text-sm">Loading reset page...</div>}>
        <ResetPasswordInner />
      </Suspense>
      <CoopFooter />
    </div>
  );
}
