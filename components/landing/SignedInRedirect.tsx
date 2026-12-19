"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

/** Same behaviour as the previous landing page: signed-in users go straight to their home screen. */
export default function SignedInRedirect() {
  const router = useRouter();
  const { user, role, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) router.replace(role === "admin" ? "/admin" : role === "artisan" || role === "worker" ? "/worker" : "/customer");
  }, [router, user, role, loading]);

  return null;
}
