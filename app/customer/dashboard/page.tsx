"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Heart, MessageSquare, Package, User } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductTile from "@/components/ProductTile";
import ToastNotification from "@/components/ToastNotification";
import { useAuth } from "@/context/AuthContext";
import type { EnquiryRecord, OrderRecord, ProductWithVendor } from "@/lib/db/types";

function CustomerDashboardContent() {
  const params = useSearchParams();
  const { user, refreshAuth } = useAuth();
  const [tab, setTab] = useState<"orders" | "wishlist" | "enquiries" | "profile">(
    params.get("tab") === "wishlist" ? "wishlist" : "orders",
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [wishlist, setWishlist] = useState<ProductWithVendor[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [toast, setToast] = useState("");

  // Profile state
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const [ordRes, wlRes, enqRes] = await Promise.all([
      fetch("/api/orders", { cache: "no-store" }),
      fetch("/api/wishlist", { cache: "no-store" }),
      fetch("/api/enquiries", { cache: "no-store" }),
    ]);
    if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
    if (wlRes.ok) setWishlist((await wlRes.json()).items || []);
    if (enqRes.ok) setEnquiries((await enqRes.json()).enquiries || []);
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setMobile(user.mobile);
      setState(user.state);
      setDistrict(user.district);
      setCity(user.city);
    }
  }, [user]);

  const cancelOrder = async (id: string) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "cancelled" }),
    });
    if (res.ok) {
      setToast("Order cancelled.");
      void loadData();
    }
  };

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, mobile, state, district, city }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Could not update profile.");
        return;
      }
      await refreshAuth();
      setToast("Profile saved!");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E4D5C3] bg-white p-6 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#2F6B4F]">Customer Account</p>
          <h1 className="mt-1 font-display text-3xl font-bold">Welcome, {user?.fullName || "Customer"}</h1>
          <p className="text-sm text-[#6B5446]">{user?.city}, {user?.district}, {user?.state}</p>
        </div>
        <Link href="/marketplace" className="rounded-full bg-[#C2410C] px-5 py-2.5 text-sm font-bold text-white">
          Browse Products
        </Link>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {([
          ["orders", `Orders (${orders.length})`, Package],
          ["wishlist", `Wishlist (${wishlist.length})`, Heart],
          ["enquiries", `Enquiries (${enquiries.length})`, MessageSquare],
          ["profile", "My Profile", User],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition ${
              tab === key ? "bg-[#2A1A10] text-white" : "border border-[#E4D5C3] bg-white text-[#6F4E37]"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {/* Orders Tab */}
      {tab === "orders" && (
        <section className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-12 text-center">
              <p className="font-bold">You haven&apos;t placed any orders yet.</p>
              <Link href="/marketplace" className="mt-4 inline-flex rounded-full bg-[#C2410C] px-5 py-2.5 text-sm font-bold text-white">Explore Crafts</Link>
            </div>
          ) : (
            orders.map((order) => (
              <article key={order.id} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1E2D0] pb-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#2A1A10]">{order.id}</p>
                    <p className="text-xs text-[#8A7565]">{new Date(order.createdAt).toLocaleDateString("en-IN")} · {order.paymentMethod}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#FFF4E8] px-3 py-1 text-xs font-bold uppercase text-[#9A3F1F]">{order.status}</span>
                    {order.status === "placed" && (
                      <button type="button" onClick={() => void cancelOrder(order.id)} className="rounded-full border border-red-300 px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-50">
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  {order.items.map((item) => (
                    <div key={`${order.id}-${item.productId}`} className="flex items-center gap-3">
                      <img src={item.image} alt={item.title} className="h-12 w-12 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{item.title}</p>
                        <p className="text-xs text-[#6B5446]">Qty: {item.quantity} × ₹{item.price.toLocaleString("en-IN")}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 border-t border-[#F1E2D0] pt-3 text-right text-base font-extrabold text-[#C2410C]">
                  Total: ₹{order.totalAmount.toLocaleString("en-IN")}
                </p>
              </article>
            ))
          )}
        </section>
      )}

      {/* Wishlist Tab */}
      {tab === "wishlist" && (
        <section className="mt-6">
          {wishlist.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-12 text-center">
              <p className="font-bold">Your wishlist is empty.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {wishlist.map((product) => (
                <ProductTile
                  key={product.id}
                  product={product}
                  onNotify={(msg) => {
                    setToast(msg);
                    void loadData();
                  }}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Enquiries Tab */}
      {tab === "enquiries" && (
        <section className="mt-6 space-y-3">
          {enquiries.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-12 text-center">
              <p className="font-bold">No enquiries sent yet.</p>
            </div>
          ) : (
            enquiries.map((enq) => (
              <article key={enq.id} className="rounded-2xl border border-[#E4D5C3] bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold">{enq.productTitle || "General Artisan Enquiry"}</p>
                  <span className="rounded-full bg-[#FAF6F1] px-2.5 py-0.5 text-xs font-bold uppercase text-[#6F4E37]">{enq.status}</span>
                </div>
                <p className="mt-1 text-sm text-[#6B5446]">{enq.message}</p>
                {enq.reply && (
                  <p className="mt-2 rounded-xl bg-[#EAF7F0] p-3 text-sm text-[#2F6B4F]">
                    <strong>Artisan Reply:</strong> {enq.reply}
                  </p>
                )}
              </article>
            ))
          )}
        </section>
      )}

      {/* Profile Tab */}
      {tab === "profile" && (
        <form onSubmit={saveProfile} className="mt-6 grid max-w-2xl gap-4 rounded-3xl border border-[#E4D5C3] bg-white p-6 shadow-sm sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Full Name</span>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Mobile</span>
            <input required value={mobile} onChange={(e) => setMobile(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">State</span>
            <input required value={state} onChange={(e) => setState(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">District</span>
            <input required value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">City / Village</span>
            <input required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <button type="submit" disabled={saving} className="rounded-2xl bg-[#2F6B4F] py-3 text-sm font-bold text-white sm:col-span-2">
            {saving ? "Saving..." : "Save Profile Changes"}
          </button>
        </form>
      )}

      <ToastNotification message={toast} onClose={() => setToast("")} />
    </main>
  );
}

export default function CustomerDashboardPage() {
  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />
      <Suspense fallback={<div className="p-16 text-center text-sm">Loading dashboard...</div>}>
        <CustomerDashboardContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
