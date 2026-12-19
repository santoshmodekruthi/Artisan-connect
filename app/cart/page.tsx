"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ToastNotification from "@/components/ToastNotification";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, total, updateQty, removeItem, clearCart } = useCart();

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "DEMO_UPI">("COD");
  const [busy, setBusy] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.fullName);
      setMobile(user.mobile);
      setAddress(`${user.city}, ${user.district}, ${user.state}`);
    }
  }, [user]);

  const placeOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login?role=customer");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: name,
          customerMobile: mobile,
          customerAddress: address,
          paymentMethod,
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Could not place order.");
        return;
      }
      clearCart();
      setPlacedOrderId(data.order.id);
      setToast("Order placed successfully!");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        <h1 className="font-display text-3xl font-bold text-[#2A1A10]">Shopping Cart & Checkout</h1>

        {placedOrderId ? (
          <div className="mt-8 rounded-3xl border border-[#2F6B4F] bg-[#EAF7F0] p-10 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-[#2F6B4F]" />
            <h2 className="mt-4 font-display text-2xl font-bold text-[#2A1A10]">Order Placed Successfully!</h2>
            <p className="mt-2 text-sm text-[#2F6B4F]">Order ID: <strong>{placedOrderId}</strong></p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/customer/dashboard" className="rounded-full bg-[#2F6B4F] px-6 py-3 text-sm font-bold text-white">
                View Order History
              </Link>
              <Link href="/marketplace" className="rounded-full border border-[#2F6B4F] bg-white px-6 py-3 text-sm font-bold text-[#2F6B4F]">
                Continue Shopping
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#E4D5C3] bg-white p-14 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-[#D4B896]" />
            <h2 className="mt-4 text-xl font-bold">Your cart is empty</h2>
            <p className="mt-1 text-sm text-[#6B5446]">Discover handmade treasures directly from traditional artisans.</p>
            <Link href="/marketplace" className="mt-5 inline-flex rounded-full bg-[#C2410C] px-6 py-3 text-sm font-bold text-white">
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="mt-7 grid gap-7 lg:grid-cols-[1fr_380px]">
            <section className="space-y-3">
              {items.map((item) => (
                <article key={item.productId} className="flex items-center gap-4 rounded-3xl border border-[#E4D5C3] bg-white p-4 shadow-sm">
                  <img src={item.image} alt={item.title} className="h-24 w-24 rounded-2xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${item.productId}`} className="font-bold text-[#2A1A10] hover:text-[#C2410C]">{item.title}</Link>
                    <p className="text-xs text-[#6B5446]">By {item.artisanName}</p>
                    <p className="mt-1 text-base font-extrabold text-[#C2410C]">₹{item.price.toLocaleString("en-IN")}</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-xl border border-[#E4D5C3]">
                    <button type="button" onClick={() => updateQty(item.productId, item.quantity - 1)} className="p-2" aria-label="Decrease"><Minus className="h-4 w-4" /></button>
                    <span className="min-w-[1.5rem] text-center text-sm font-bold">{item.quantity}</span>
                    <button type="button" onClick={() => updateQty(item.productId, item.quantity + 1)} className="p-2" aria-label="Increase"><Plus className="h-4 w-4" /></button>
                  </div>
                  <button type="button" onClick={() => removeItem(item.productId)} className="p-2 text-[#8A7565] hover:text-red-600" aria-label="Remove">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </article>
              ))}
            </section>

            <form onSubmit={placeOrder} className="h-fit space-y-4 rounded-3xl border border-[#E4D5C3] bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Delivery Details</h2>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Recipient Full Name" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
              <input required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="10-digit Mobile Number" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
              <textarea required rows={3} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full delivery address (Village/Street, District, State, PIN)" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6B5446]">Payment Option</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setPaymentMethod("COD")} className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${paymentMethod === "COD" ? "border-[#C2410C] bg-[#FFF4E8] text-[#9A3F1F]" : "border-[#E4D5C3]"}`}>
                    Cash on Delivery
                  </button>
                  <button type="button" onClick={() => setPaymentMethod("DEMO_UPI")} className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${paymentMethod === "DEMO_UPI" ? "border-[#2F6B4F] bg-[#EAF7F0] text-[#2F6B4F]" : "border-[#E4D5C3]"}`}>
                    Demo UPI (Simulated)
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-[#F1E2D0] pt-4 text-sm">
                <div className="flex justify-between"><span>Items Total</span><span className="font-bold">₹{total.toLocaleString("en-IN")}</span></div>
                <div className="flex justify-between text-[#2F6B4F]"><span>Direct Artisan Shipping</span><span className="font-bold">Free (Demo)</span></div>
                <div className="flex justify-between border-t border-[#F1E2D0] pt-2 text-lg font-extrabold"><span>Total</span><span className="text-[#C2410C]">₹{total.toLocaleString("en-IN")}</span></div>
              </div>

              <button type="submit" disabled={busy} className="w-full rounded-2xl bg-[#C2410C] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#9A3F1F] disabled:opacity-50">
                {busy ? "Placing Order..." : user ? "Confirm & Place Order" : "Login to Place Order"}
              </button>
              {!user && <p className="text-center text-xs text-[#6B5446]">Please log in as a customer to complete checkout.</p>}
            </form>
          </div>
        )}
      </main>

      <SiteFooter />
      <ToastNotification message={toast} onClose={() => setToast("")} />
    </div>
  );
}
