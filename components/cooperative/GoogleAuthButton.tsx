"use client";

import { useState } from "react";
import { supabaseAuthService } from "@/lib/cooperative/supabaseServices";
import type { CoopRole } from "@/lib/cooperative/types";

interface GoogleAuthButtonProps {
  role: CoopRole;
  onError?: (msg: string) => void;
  label?: string;
}

export default function GoogleAuthButton({
  role,
  onError,
  label = "Continue with Google",
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    onError?.("");
    try {
      const res = await supabaseAuthService.signInWithGoogle(role);
      if (!res.ok) {
        onError?.(res.error);
        setLoading(false);
      }
      // On success, Supabase redirects the browser to Google OAuth automatically.
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={loading}
      className="flex w-full items-center justify-center gap-3 rounded-full border border-[#D1D5DB] bg-white px-5 py-3 text-sm font-bold text-[#1F2937] shadow-sm transition hover:border-[#9CA3AF] hover:bg-[#F9FAFB] disabled:opacity-60"
    >
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden>
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
      <span>{loading ? "Redirecting to Google..." : label}</span>
    </button>
  );
}
