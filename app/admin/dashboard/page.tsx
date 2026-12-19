"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Check,
  Database,
  Flag,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Users,
  X,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ToastNotification from "@/components/ToastNotification";
import type { ActivityRecord, OrderRecord, ProductWithVendor, PublicUser, ReportRecord, VendorRecord } from "@/lib/db/types";

interface AdminOverview {
  stats: {
    totalCustomers: number;
    totalVendors: number;
    pendingVendors: number;
    totalProducts: number;
    totalOrders: number;
    totalRevenue: number;
    openReports: number;
  };
  customers: PublicUser[];
  vendors: (VendorRecord & { productCount: number })[];
  products: ProductWithVendor[];
  orders: OrderRecord[];
  reports: ReportRecord[];
  activity: ActivityRecord[];
  dbMode: string;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<"vendors" | "products" | "customers" | "reports" | "activity">("vendors");
  const [locationQuery, setLocationQuery] = useState("");
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (action: string, id: string, label: string) => {
    const res = await fetch("/api/admin/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, id }),
    });
    if (res.ok) {
      setToast(label);
      void load();
    } else {
      const err = await res.json();
      setToast(err.error || "Action failed.");
    }
  };

  if (!data) {
    return (
      <div className="min-h-screen bg-[#FFFAF3]">
        <SiteHeader />
        <div className="mx-auto max-w-7xl px-5 py-16 text-center text-sm">Loading admin dashboard...</div>
      </div>
    );
  }

  const filteredVendors = data.vendors.filter((v) =>
    !locationQuery.trim()
      ? true
      : `${v.artisanName} ${v.shopName} ${v.city} ${v.district} ${v.state}`.toLowerCase().includes(locationQuery.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-[#2A1A10] to-[#4A3220] p-6 text-white shadow-lg">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#F5A524]">
              <ShieldCheck className="h-3.5 w-3.5" /> Protected Admin Console
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold">Marketplace Control Center</h1>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold">
            <Database className="h-4 w-4 text-[#F5A524]" /> Storage: {data.dbMode}
          </span>
        </div>

        {/* Totals KPI Grid */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
          {[
            { label: "Customers", value: data.stats.totalCustomers, icon: Users },
            { label: `Vendors (${data.stats.pendingVendors} pending)`, value: data.stats.totalVendors, icon: Store },
            { label: "Products", value: data.stats.totalProducts, icon: ShoppingBag },
            { label: "Orders", value: data.stats.totalOrders, icon: Package },
            { label: "Open Reports", value: data.stats.openReports, icon: Flag },
          ].map((item) => (
            <div key={item.label} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
              <item.icon className="h-5 w-5 text-[#C2410C]" />
              <p className="mt-2 text-2xl font-extrabold text-[#2A1A10]">{item.value}</p>
              <p className="text-xs font-semibold text-[#6B5446]">{item.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {([
            ["vendors", "Vendors & Approvals", Store],
            ["products", "Product Listings", ShoppingBag],
            ["customers", "Customers", Users],
            ["reports", `Reported (${data.stats.openReports})`, Flag],
            ["activity", "Activity Log", Activity],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition ${
                tab === key ? "bg-[#C2410C] text-white" : "border border-[#E4D5C3] bg-white text-[#6F4E37]"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        {/* VENDORS */}
        {tab === "vendors" && (
          <section className="mt-6 space-y-4">
            <label className="flex max-w-md items-center gap-2 rounded-2xl border border-[#E4D5C3] bg-white px-4">
              <MapPin className="h-4 w-4 text-[#9A3F1F]" />
              <input
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="Search vendors by city, district, state, or name..."
                className="w-full py-3 text-sm outline-none"
              />
            </label>
            <div className="grid gap-4 md:grid-cols-2">
              {filteredVendors.map((v) => (
                <article key={v.id} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex gap-3">
                      <img src={v.profilePhoto} alt={v.artisanName} className="h-14 w-14 rounded-2xl object-cover" />
                      <div>
                        <h3 className="font-bold">{v.artisanName} {v.isDemo ? <span className="text-[10px] text-[#9A3F1F]">(Demo)</span> : null}</h3>
                        <p className="text-xs font-semibold text-[#C2410C]">{v.shopName}</p>
                        <p className="text-xs text-[#6B5446]">{v.city}, {v.district}, {v.state}</p>
                      </div>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${v.status === "approved" ? "bg-[#EAF7F0] text-[#2F6B4F]" : v.status === "rejected" ? "bg-red-50 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                      {v.status}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {v.status !== "approved" && (
                      <button type="button" onClick={() => void act("approve_vendor", v.id, "Vendor approved!")} className="inline-flex items-center gap-1 rounded-xl bg-[#2F6B4F] px-3.5 py-2 text-xs font-bold text-white">
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {v.status !== "rejected" && (
                      <button type="button" onClick={() => void act("reject_vendor", v.id, "Vendor rejected.")} className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white">
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    )}
                    <Link href={`/shop/${v.id}`} className="rounded-xl border border-[#E4D5C3] px-3.5 py-2 text-xs font-bold text-[#6F4E37]">
                      View Shop ({v.productCount})
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* PRODUCTS */}
        {tab === "products" && (
          <section className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.products.map((p) => (
              <article key={p.id} className="flex gap-3 rounded-3xl border border-[#E4D5C3] bg-white p-4 shadow-sm">
                <img src={p.images[0]} alt={p.title} className="h-20 w-20 rounded-2xl object-cover" />
                <div className="min-w-0 flex-1">
                  <Link href={`/product/${p.id}`} className="line-clamp-1 text-sm font-bold hover:text-[#C2410C]">{p.title}</Link>
                  <p className="text-xs text-[#6B5446]">{p.vendor.artisanName} · ₹{p.price.toLocaleString("en-IN")}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void act("toggle_product_visibility", p.id, "Updated listing visibility.")}
                      className="rounded-lg border border-[#E4D5C3] px-2.5 py-1 text-[11px] font-bold"
                    >
                      {p.isPublished ? "Hide" : "Publish"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void act("remove_product", p.id, "Removed product listing.")}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700"
                    >
                      <Trash2 className="h-3 w-3" /> Remove
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}

        {/* CUSTOMERS */}
        {tab === "customers" && (
          <section className="mt-6 overflow-x-auto rounded-3xl border border-[#E4D5C3] bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E4D5C3] bg-[#FAF6F1] text-xs uppercase text-[#6F4E37]">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Mobile</th>
                  <th className="p-4">Location</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.customers.map((c) => (
                  <tr key={c.id} className="border-b border-[#F1E2D0]">
                    <td className="p-4 font-semibold">{c.fullName}</td>
                    <td className="p-4 text-[#6B5446]">{c.email}</td>
                    <td className="p-4">{c.mobile}</td>
                    <td className="p-4">{c.city}, {c.state}</td>
                    <td className="p-4 text-right">
                      <button type="button" onClick={() => void act("remove_customer", c.id, "Customer removed.")} className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700">
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* REPORTED PRODUCTS */}
        {tab === "reports" && (
          <section className="mt-6 space-y-3">
            {data.reports.length === 0 ? (
              <div className="rounded-3xl border border-[#E4D5C3] bg-white p-10 text-center text-sm">No reported products.</div>
            ) : (
              data.reports.map((rep) => (
                <article key={rep.id} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">{rep.productTitle}</p>
                      <p className="text-xs text-[#9A3F1F]">Reason: {rep.reason} · By {rep.reporterName}</p>
                    </div>
                    <span className="rounded-full bg-[#FAF6F1] px-3 py-1 text-xs font-bold uppercase">{rep.status}</span>
                  </div>
                  {rep.details && <p className="mt-2 text-sm text-[#6B5446]">{rep.details}</p>}
                  {rep.status === "open" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => void act("remove_product", rep.productId, "Reported product removed.")} className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white">Remove Product</button>
                      <button type="button" onClick={() => void act("resolve_report", rep.id, "Marked reviewed.")} className="rounded-xl bg-[#2F6B4F] px-3.5 py-2 text-xs font-bold text-white">Mark Reviewed</button>
                      <button type="button" onClick={() => void act("dismiss_report", rep.id, "Report dismissed.")} className="rounded-xl border border-[#E4D5C3] px-3.5 py-2 text-xs font-bold">Dismiss</button>
                    </div>
                  )}
                </article>
              ))
            )}
          </section>
        )}

        {/* ACTIVITY LOG */}
        {tab === "activity" && (
          <section className="mt-6 space-y-2.5">
            {data.activity.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 rounded-2xl border border-[#E4D5C3] bg-white px-4 py-3 text-sm">
                <p className="font-medium text-[#2A1A10]">{item.summary}</p>
                <span className="shrink-0 text-xs text-[#8A7565]">{new Date(item.createdAt).toLocaleString("en-IN")}</span>
              </div>
            ))}
          </section>
        )}
      </main>

      <SiteFooter />
      <ToastNotification message={toast} onClose={() => setToast("")} />
    </div>
  );
}
