"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Handshake,
  LogOut,
  Menu,
  Mic,
  ShieldCheck,
  Store,
  User,
  X,
} from "lucide-react";
import { useCoop } from "@/context/CoopContext";
import type { CoopLang } from "@/lib/cooperative/types";

export default function CoopNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, lang, setLang, t, openVoice, signOut, showToast } = useCoop();
  const [menuOpen, setMenuOpen] = useState(false);

  const dashboardHref =
    user?.role === "admin"
      ? "/admin-dashboard"
      : user?.role === "vendor"
        ? "/vendor-dashboard"
        : "/user-dashboard";

  const handleLogout = async () => {
    await signOut();
    setMenuOpen(false);
    showToast("Logged out successfully.");
    router.push("/");
  };

  const links = [
    { href: "/", label: t("navHome") },
    { href: "/#services", label: t("navServices") },
    { href: "/#how-it-works", label: t("navHowItWorks") },
    { href: "/#about", label: t("navAbout") },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-[#F8F7F2]/95 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:h-[74px] md:px-8" aria-label="Main Navigation">
        {/* Brand Logo */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14532D] text-white shadow-sm">
            <Handshake className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-[#14532D] md:text-lg">
              {t("brandName")}
            </span>
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.14em] text-[#059669] sm:block">
              Smart Local Services
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  pathname === item.href
                    ? "bg-[#14532D]/10 text-[#14532D]"
                    : "text-[#1F2937] hover:bg-white hover:text-[#14532D]"
                }`}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <div
            className="hidden items-center rounded-full border border-[#E5E7EB] bg-white p-0.5 sm:flex"
            role="group"
            aria-label="Language selector"
          >
            {([
              ["en", "EN"],
              ["te", "తె"],
              ["hi", "हि"],
            ] as [CoopLang, string][]).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                  lang === code ? "bg-[#14532D] text-white" : "text-[#4B5563] hover:text-[#14532D]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* AI Voice Assistant Button */}
          <button
            type="button"
            onClick={() => openVoice()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EA580C] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#C2410C]"
          >
            <Mic className="h-4 w-4" />
            <span className="hidden md:inline">{t("navVoice")}</span>
          </button>

          {/* Auth / Dashboard */}
          {user ? (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0F3F22]"
              >
                {user.role === "admin" ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : user.role === "vendor" ? (
                  <Store className="h-3.5 w-3.5" />
                ) : (
                  <User className="h-3.5 w-3.5" />
                )}
                {user.fullName.split(" ")[0]}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title={t("logout")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#4B5563] hover:border-red-300 hover:text-red-600"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                href="/user-login"
                className="rounded-full border border-[#14532D] bg-white px-4 py-2 text-xs font-bold text-[#14532D] transition hover:bg-[#14532D] hover:text-white"
              >
                {t("navLogin")}
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#1F2937] lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <div className="border-t border-[#E5E7EB] bg-white px-4 pb-5 pt-3 lg:hidden">
          <div className="mb-3 flex gap-2 sm:hidden">
            {([
              ["en", "English"],
              ["te", "తెలుగు"],
              ["hi", "हिंदी"],
            ] as [CoopLang, string][]).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`flex-1 rounded-full py-1.5 text-xs font-bold ${
                  lang === code ? "bg-[#14532D] text-white" : "bg-[#F3F4F6] text-[#374151]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#1F2937] hover:bg-[#F8F7F2]"
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => setMenuOpen(false)}
                  className="mt-2 rounded-xl bg-[#14532D] px-4 py-3 text-center text-sm font-bold text-white"
                >
                  Open Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-[#E5E7EB] px-4 py-2.5 text-sm font-semibold text-red-600"
                >
                  {t("logout")}
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link href="/user-login" onClick={() => setMenuOpen(false)} className="rounded-full border border-[#14532D] py-2.5 text-center text-xs font-bold text-[#14532D]">
                  User Login
                </Link>
                <Link href="/vendor-login" onClick={() => setMenuOpen(false)} className="rounded-full bg-[#14532D] py-2.5 text-center text-xs font-bold text-white">
                  Vendor Login
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
