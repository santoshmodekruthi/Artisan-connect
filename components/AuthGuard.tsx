"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const spinner = (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#FFFAF3]/80 backdrop-blur-sm">
    <div className="h-11 w-11 animate-spin rounded-full border-4 border-[#E4D5C3] border-t-[#C2410C]" />
  </div>
);

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, loading } = useAuth();

  const isVendorRoute = pathname === "/vendor" || pathname.startsWith("/vendor/");
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");
  const isCustomerRoute = pathname === "/customer" || pathname.startsWith("/customer/");

  let target: string | null = null;
  if (!loading) {
    if (isAdminRoute) {
      if (!user) target = "/login?role=admin";
      else if (role !== "admin") target = role === "vendor" ? "/vendor/dashboard" : "/customer/dashboard";
    } else if (isVendorRoute) {
      if (!user) target = "/login?role=vendor";
      else if (role !== "vendor" && role !== "admin") target = "/customer/dashboard";
    } else if (isCustomerRoute) {
      if (!user) target = "/login?role=customer";
    }
  }

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if ((isVendorRoute || isAdminRoute || isCustomerRoute) && (loading || target)) {
    return spinner;
  }

  return <>{children}</>;
}
