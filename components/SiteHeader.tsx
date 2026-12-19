"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Heart,
  LogOut,
  Menu,
  Mic,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  X,
} from "lucide-react";
import CraftLogo from "@/components/CraftLogo";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useT } from "@/context/LanguageContext";
import type { SupportedLang } from "@/lib/db/types";

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, wishlistIds, signOut } = useAuth();
  const { count } = useCart();
  const { lang, setLang } = useT();
  const [menuOpen, setMenuOpen] = useState(false);

  const openArti = () => {
    window.dispatchEvent(new CustomEvent("arti:open", { detail: { autoListen: true } }));
  };

  const dashboardHref =
    role === "admin" ? "/admin/dashboard" : role === "vendor" ? "/vendor/dashboard" : "/customer/dashboard";

  const handleSignOut = async () => {
    await signOut();
    setMenuOpen(false);
    router.push("/");
  };

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/marketplace", label: "Marketplace" },
    { href: "/artisans", label: "Artisans" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4D5C3] bg-[#FFFAF3]/95 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:h-20 md:px-8" aria-label="Main navigation">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <CraftLogo size="sm" showText={false} />
          <div className="leading-tight">
            <span className="block font-display text-lg font-bold text-[#2A1A10] md:text-xl">Artisan Connect</span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9A3F1F] sm:block">
              AI Voice Marketplace
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <ul className="hidden items-center gap-1 lg:flex">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active ? "bg-[#F1E2D0] text-[#9A3F1F]" : "text-[#2A1A10] hover:bg-[#F1E2D0]/60"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <div className="hidden items-center rounded-full border border-[#E4D5C3] bg-white p-0.5 sm:flex" role="group" aria-label="Language switcher">
            {([
              ["en", "EN"],
              ["te", "తె"],
              ["hi", "हि"],
            ] as [SupportedLang, string][]).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
                  lang === code ? "bg-[#C2410C] text-white" : "text-[#6B5446] hover:text-[#2A1A10]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Voice Assistant Button */}
          <button
            type="button"
            onClick={openArti}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#C2410C] to-[#EA6A1F] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
            aria-label="Speak with ARTI"
          >
            <Mic className="h-4 w-4" />
            <span className="hidden md:inline">Voice</span>
          </button>

          {/* Wishlist & Cart */}
          {role !== "admin" && (
            <>
              <Link
                href="/customer/dashboard?tab=wishlist"
                className="relative hidden h-10 w-10 items-center justify-center rounded-full border border-[#E4D5C3] bg-white text-[#2A1A10] transition hover:border-[#C2410C] sm:flex"
                aria-label="Wishlist"
              >
                <Heart className="h-4 w-4" />
                {wishlistIds.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#C2410C] px-1 text-[10px] font-bold text-white">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>
              <Link
                href="/cart"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E4D5C3] bg-white text-[#2A1A10] transition hover:border-[#C2410C]"
                aria-label="Shopping Cart"
              >
                <ShoppingBag className="h-4 w-4" />
                {count > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#2F6B4F] px-1 text-[10px] font-bold text-white">
                    {count}
                  </span>
                )}
              </Link>
            </>
          )}

          {/* Auth Buttons */}
          {user ? (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                href={dashboardHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#6F4E37] bg-white px-4 py-2 text-xs font-bold text-[#6F4E37] transition hover:bg-[#6F4E37] hover:text-white"
              >
                {role === "admin" ? <ShieldCheck className="h-3.5 w-3.5" /> : role === "vendor" ? <Store className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                {role === "admin" ? "Admin" : role === "vendor" ? "Vendor Hub" : user.fullName.split(" ")[0]}
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-[#6B5446] hover:bg-[#F1E2D0]/70 hover:text-[#2A1A10]"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                href="/login"
                className="rounded-full px-4 py-2 text-sm font-semibold text-[#2A1A10] hover:bg-[#F1E2D0]/70"
              >
                Login
              </Link>
              <Link
                href="/register?role=vendor"
                className="rounded-full bg-[#6F4E37] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#4A3220]"
              >
                Become an Artisan
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E4D5C3] bg-white text-[#2A1A10] lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      {menuOpen && (
        <div className="border-t border-[#E4D5C3] bg-white px-4 pb-5 pt-3 lg:hidden">
          <div className="mb-3 flex gap-2 sm:hidden">
            {([
              ["en", "English"],
              ["te", "తెలుగు"],
              ["hi", "हिंदी"],
            ] as [SupportedLang, string][]).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`flex-1 rounded-full py-1.5 text-xs font-bold ${
                  lang === code ? "bg-[#C2410C] text-white" : "bg-[#FAF6F1] text-[#6B5446]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#2A1A10] hover:bg-[#FAF6F1]"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/cart"
              onClick={() => setMenuOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#2A1A10] hover:bg-[#FAF6F1]"
            >
              Cart ({count})
            </Link>
            {user ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => setMenuOpen(false)}
                  className="mt-2 rounded-xl bg-[#6F4E37] px-4 py-2.5 text-center text-sm font-bold text-white"
                >
                  Open {role === "admin" ? "Admin" : role === "vendor" ? "Vendor" : "Customer"} Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-xl border border-[#E4D5C3] px-4 py-2.5 text-sm font-semibold text-[#9A3F1F]"
                >
                  Logout
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full border border-[#6F4E37] py-2.5 text-center text-sm font-bold text-[#6F4E37]"
                >
                  Login
                </Link>
                <Link
                  href="/register?role=vendor"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-[#C2410C] py-2.5 text-center text-sm font-bold text-white"
                >
                  Sell Crafts
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
