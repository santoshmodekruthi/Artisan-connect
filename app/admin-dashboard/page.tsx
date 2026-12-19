"use client";

import { FormEvent, useState } from "react";
import {
  BadgeCheck,
  Check,
  HeartHandshake,
  Megaphone,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import CoopNavbar from "@/components/cooperative/CoopNavbar";
import CoopFooter from "@/components/cooperative/CoopFooter";
import GoogleAuthButton from "@/components/cooperative/GoogleAuthButton";
import { useCoop } from "@/context/CoopContext";
import { adminService, authService, vendorService } from "@/lib/cooperative/services";
import { supabaseAuthService, supabaseDataService } from "@/lib/cooperative/supabaseServices";
import { useEffect } from "react";
import type { CoopUserAccount } from "@/lib/cooperative/types";

export default function AdminDashboardPage() {
  const { isSupabaseMode, user, vendors, bookings, ledger, announcements, refresh, showToast } = useCoop();
  const [tab, setTab] = useState<"vendors" | "bookings" | "users" | "welfare" | "announcements">("vendors");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [sbUsers, setSbUsers] = useState<CoopUserAccount[]>([]);

  // Announcement form
  const [annTitle, setAnnTitle] = useState("");
  const [annMsg, setAnnMsg] = useState("");

  useEffect(() => {
    if (isSupabaseMode && user?.role === "admin") {
      void supabaseDataService.fetchAllUsersForAdmin().then(setSbUsers);
    }
  }, [isSupabaseMode, user?.role]);

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginErr("");
    try {
      const res = isSupabaseMode
        ? await supabaseAuthService.signIn(email, password, "admin")
        : authService.login(email, password, "admin");
      if (!res.ok) {
        setLoginErr(res.error);
        return;
      }
      await refresh();
      showToast("Signed in to Artisan Connect Admin.");
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : "Admin login failed.");
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#F8F7F2]">
        <CoopNavbar />
        <main className="mx-auto max-w-md px-4 py-14">
          <div className="rounded-3xl border border-[#E5E7EB] bg-white p-7 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#14532D] text-white">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold">Federation Admin Login</h1>
                <p className="text-xs text-[#4B5563]">Separate cooperative governance dashboard.</p>
              </div>
            </div>
            <div className="mt-6">
              <GoogleAuthButton role="admin" onError={setLoginErr} />
            </div>
            <div className="my-4 flex items-center gap-3 text-xs font-semibold text-[#9CA3AF]">
              <span className="h-px flex-1 bg-[#E5E7EB]" />
              <span>or sign in with email</span>
              <span className="h-px flex-1 bg-[#E5E7EB]" />
            </div>
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="santoshmodekruthi4@gmail.com" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              {loginErr && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{loginErr}</p>}
              <button type="submit" className="w-full rounded-full bg-[#14532D] py-3 text-sm font-bold text-white">Sign in as Admin</button>
            </form>
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-[11px] font-medium text-[#14532D]">
              Admin access is strictly verified against <strong>profiles.role = &apos;admin&apos;</strong> in Supabase.
            </p>
          </div>
        </main>
        <CoopFooter />
      </div>
    );
  }

  const localOverview = isSupabaseMode ? null : adminService.getOverview();
  const activeUsers = isSupabaseMode ? sbUsers : localOverview!.users;
  const activeVendors = isSupabaseMode ? vendors : localOverview!.vendors;
  const activeBookings = isSupabaseMode ? bookings : localOverview!.bookings;
  const activeLedger = isSupabaseMode ? ledger : localOverview!.ledger;
  const activeAnnouncements = isSupabaseMode ? announcements : localOverview!.announcements;

  const completed = activeBookings.filter((b) => b.status === "completed");
  const overview = {
    totalUsers: activeUsers.length,
    totalVendors: activeVendors.length,
    pendingVendors: activeVendors.filter((v) => v.verificationStatus === "pending").length,
    slaPercent: activeBookings.length
      ? Math.round(((completed.length + activeBookings.filter((b) => ["accepted", "on_the_way", "in_progress"].includes(b.status)).length) / activeBookings.length) * 100)
      : 100,
    utilizationPercent: activeVendors.length
      ? Math.round((activeVendors.filter((v) => v.available && v.verificationStatus === "verified").length / activeVendors.length) * 100)
      : 0,
    totalWelfarePool: activeLedger.reduce((s, l) => s + l.welfareContribution + l.insuranceContribution, 0),
    users: activeUsers,
    vendors: activeVendors,
    bookings: activeBookings,
    ledger: activeLedger,
    announcements: activeAnnouncements,
  };

  const publishAnn = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (isSupabaseMode) await supabaseDataService.publishAnnouncement({ title: annTitle, message: annMsg, audience: "all" });
      else adminService.publishAnnouncement({ title: annTitle, message: annMsg, audience: "all" });
      setAnnTitle("");
      setAnnMsg("");
      await refresh();
      showToast("Announcement published to Users & Vendors!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not publish announcement.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F2]">
      <CoopNavbar />
      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <div className="rounded-3xl bg-[#14532D] p-6 text-white shadow-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" /> Artisan Connect Governance
          </span>
          <h1 className="mt-2 text-3xl font-extrabold">Admin Operations Dashboard</h1>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[
            ["Registered Users", overview.totalUsers],
            [`Vendors (${overview.pendingVendors} pending)`, overview.totalVendors],
            ["SLA Adherence", `${overview.slaPercent}%`],
            ["Worker Utilization", `${overview.utilizationPercent}%`],
            ["Welfare Pool (Demo)", `₹${overview.totalWelfarePool}`],
          ].map(([k, v]) => (
            <div key={String(k)} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
              <p className="text-2xl font-extrabold text-[#14532D]">{v}</p>
              <p className="text-xs font-semibold text-[#4B5563]">{k}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {([
            ["vendors", "Vendors & Approvals", BadgeCheck],
            ["bookings", "Bookings Monitor", ShieldCheck],
            ["users", "Users", Users],
            ["welfare", "Welfare Ledger", HeartHandshake],
            ["announcements", "Announcements", Megaphone],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold ${tab === key ? "bg-[#14532D] text-white" : "border border-[#E5E7EB] bg-white text-[#374151]"}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        {tab === "vendors" && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {overview.vendors.map((v) => (
              <article key={v.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold">{v.shopName}</h3>
                    <p className="text-xs text-[#4B5563]">{v.ownerName} · {v.locationArea} · {v.phone}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${v.verificationStatus === "verified" ? "bg-emerald-50 text-[#059669]" : v.verificationStatus === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                    {v.verificationStatus}
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  {v.verificationStatus !== "verified" && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (isSupabaseMode) await supabaseDataService.updateVendorProfile(v.id, { verificationStatus: "verified" });
                          else vendorService.setVerificationStatus(v.id, "verified");
                          await refresh();
                          showToast(`Approved ${v.shopName}`);
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : "Could not approve vendor.");
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {v.verificationStatus !== "rejected" && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (isSupabaseMode) await supabaseDataService.updateVendorProfile(v.id, { verificationStatus: "rejected" });
                          else vendorService.setVerificationStatus(v.id, "rejected");
                          await refresh();
                          showToast(`Rejected ${v.shopName}`);
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : "Could not reject vendor.");
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {tab === "bookings" && (
          <div className="mt-6 space-y-2.5">
            {overview.bookings.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-4 text-sm">
                <span><strong>{b.id}</strong> · {b.serviceTitle} ({b.userName} → {b.shopName})</span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase text-[#14532D]">{b.status} · ₹{b.price}</span>
              </div>
            ))}
          </div>
        )}

        {tab === "users" && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {overview.users.map((u) => (
              <div key={u.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4 text-sm">
                <p className="font-bold">{u.fullName}</p>
                <p className="text-xs text-[#4B5563]">{u.email} · {u.phone}</p>
                <p className="text-xs text-[#6B7280]">{u.city}</p>
              </div>
            ))}
          </div>
        )}

        {tab === "welfare" && (
          <div className="mt-6 overflow-x-auto rounded-2xl border border-[#E5E7EB] bg-white">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#F8F7F2] text-xs uppercase text-[#4B5563]">
                <tr><th className="p-3">Txn</th><th className="p-3">Vendor</th><th className="p-3">Gross</th><th className="p-3">Welfare+Ins</th><th className="p-3">Net</th></tr>
              </thead>
              <tbody>
                {overview.ledger.map((l) => (
                  <tr key={l.id} className="border-t border-[#E5E7EB]">
                    <td className="p-3 font-bold">{l.id}</td>
                    <td className="p-3">{l.vendorName}</td>
                    <td className="p-3">₹{l.grossAmount}</td>
                    <td className="p-3 text-[#059669]">₹{l.welfareContribution + l.insuranceContribution}</td>
                    <td className="p-3 font-bold">₹{l.netPayable}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "announcements" && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <form onSubmit={publishAnn} className="space-y-3 rounded-3xl border border-[#E5E7EB] bg-white p-6">
              <h2 className="font-extrabold">Publish Cooperative Announcement</h2>
              <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Title" className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              <textarea required rows={3} value={annMsg} onChange={(e) => setAnnMsg(e.target.value)} placeholder="Message for workers & households..." className="w-full rounded-xl border border-[#E5E7EB] bg-[#F8F7F2] px-3.5 py-2.5 text-sm" />
              <button type="submit" className="rounded-full bg-[#14532D] px-6 py-2.5 text-sm font-bold text-white">Publish</button>
            </form>
            <div className="space-y-3">
              {overview.announcements.map((a) => (
                <article key={a.id} className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
                  <p className="font-bold text-[#14532D]">{a.title}</p>
                  <p className="mt-1 text-xs text-[#4B5563]">{a.message}</p>
                </article>
              ))}
            </div>
          </div>
        )}
      </main>
      <CoopFooter />
    </div>
  );
}
