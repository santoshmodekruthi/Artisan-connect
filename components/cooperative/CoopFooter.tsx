"use client";

import Link from "next/link";
import { Handshake } from "lucide-react";
import { useCoop } from "@/context/CoopContext";

export default function CoopFooter() {
  const { isSupabaseMode } = useCoop();
  return (
    <footer className="border-t border-[#E5E7EB] bg-[#14532D] text-[#F8F7F2]">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 md:grid-cols-4 md:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669] text-white">
              <Handshake className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold text-white">Artisan Connect</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/80">
            Smart Local Services Marketplace connecting households with verified local electricians, plumbers,
            carpenters, caregivers, and skilled workers through a transparent cooperative.
          </p>
          <p className="mt-3 inline-block rounded-full border border-[#EA580C]/50 bg-[#EA580C]/15 px-3 py-1 text-[11px] font-semibold text-orange-200">
            {isSupabaseMode
              ? "Connected to live Supabase Auth & Postgres database. Demo listings are labelled."
              : "Preview Mode: Run supabase/setup_all.sql in Supabase SQL Editor to activate live database."}
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">Services</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/80">
            <li><Link href="/user-dashboard?category=electrician" className="hover:text-white">Electricians</Link></li>
            <li><Link href="/user-dashboard?category=plumber" className="hover:text-white">Plumbers</Link></li>
            <li><Link href="/user-dashboard?category=carpenter" className="hover:text-white">Carpenters</Link></li>
            <li><Link href="/user-dashboard?category=caregiver" className="hover:text-white">Caregivers</Link></li>
            <li><Link href="/user-dashboard?category=appliance_repair" className="hover:text-white">Appliance Repair</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-300">Portals</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/80">
            <li><Link href="/user-register" className="hover:text-white">Register as User</Link></li>
            <li><Link href="/vendor-register" className="hover:text-white">Register as Vendor</Link></li>
            <li><Link href="/user-login" className="hover:text-white">User Login</Link></li>
            <li><Link href="/vendor-login" className="hover:text-white">Vendor Login</Link></li>
            <li><Link href="/admin-dashboard" className="hover:text-white">Cooperative Admin</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-white/65">
        © {new Date().getFullYear()} Artisan Connect. All rights reserved.
      </div>
    </footer>
  );
}
