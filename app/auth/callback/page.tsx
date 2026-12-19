"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabaseClient";
import { supabaseAuthService } from "@/lib/cooperative/supabaseServices";
import { useCoop } from "@/context/CoopContext";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";

function CallbackContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useCoop();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Completing Google sign-in with Supabase...");

  useEffect(() => {
    let active = true;

    async function finalize() {
      if (!isSupabaseConfigured) {
        if (active) setError("Supabase credentials are missing in .env.local.");
        return;
      }

      const oauthError = params.get("error_description") || params.get("error");
      if (oauthError) {
        if (active) setError(oauthError);
        return;
      }

      // Route password-recovery links straight to the Set New Password screen.
      if (params.get("type") === "recovery") {
        const code = params.get("code");
        router.replace(code ? `/reset-password?code=${encodeURIComponent(code)}` : "/reset-password");
        return;
      }

      try {
        const sb = getSupabaseClient();
        const code = params.get("code");
        if (code) {
          const { error: exchErr } = await sb.auth.exchangeCodeForSession(code);
          if (exchErr) {
            if (active) setError(exchErr.message);
            return;
          }
        }

        const { data: sessionData, error: sessErr } = await sb.auth.getSession();
        if (sessErr || !sessionData.session?.user) {
          if (active) setError("Could not verify your Google session. Please try signing in again.");
          return;
        }

        const authUser = sessionData.session.user;
        const intent =
          params.get("intent") ||
          (typeof window !== "undefined" ? window.sessionStorage.getItem("ac_oauth_intent") : null) ||
          "user";
        if (typeof window !== "undefined") window.sessionStorage.removeItem("ac_oauth_intent");

        setStatus("Checking your account role...");

        // Auto-create own profile if missing (e.g. Google signup before trigger) & read role from DB.
        const { user: dbUser, vendor: dbVendor } = await supabaseAuthService.getCurrentSessionProfile();
        if (!dbUser) {
          if (active) {
            setError(
              `Signed in as ${authUser.email}, but could not read/create your profile in Supabase. Please run supabase/setup_all.sql in Supabase SQL Editor.`,
            );
          }
          return;
        }

        const dbRole = dbUser.role;
        void refresh();

        if (dbRole === "admin") {
          router.replace("/admin-dashboard");
        } else if (intent === "admin") {
          await sb.auth.signOut();
          if (active) {
            setError(`The account ${authUser.email} is not registered as an Admin.`);
          }
        } else if (dbRole === "vendor" || intent === "vendor") {
          router.replace(dbVendor ? "/vendor-dashboard" : "/vendor-register");
        } else {
          router.replace("/user-dashboard");
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "OAuth sign-in failed.");
      }
    }

    void finalize();
    return () => {
      active = false;
    };
  }, [params, refresh, router]);

  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-3xl border border-[#E5E7EB] bg-white p-8 text-center shadow-lg">
        {error ? (
          <>
            <h1 className="text-xl font-extrabold text-red-700">Sign-in Issue</h1>
            <p className="mt-3 text-sm text-[#4B5563]">{error}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/user-login" className="rounded-full bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white">
                Back to User Login
              </Link>
              <Link href="/vendor-login" className="rounded-full border border-[#E5E7EB] px-5 py-2.5 text-xs font-bold text-[#1F2937]">
                Vendor Login
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#E5E7EB] border-t-[#14532D]" />
            <h1 className="mt-4 text-lg font-extrabold text-[#1F2937]">Artisan Connect</h1>
            <p className="mt-1 text-sm text-[#4B5563]">{status}</p>
          </>
        )}
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <div className="min-h-screen bg-[#F8F7F2]">
      <CoopNavbar />
      <Suspense fallback={<div className="p-16 text-center text-sm">Signing you in...</div>}>
        <CallbackContent />
      </Suspense>
      <CoopFooter />
    </div>
  );
}
