"use client";

import { ChangeEvent, FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  IndianRupee,
  MessageSquare,
  Mic,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  X,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ToastNotification from "@/components/ToastNotification";
import { useAuth } from "@/context/AuthContext";
import type { CategoryRecord, EnquiryRecord, OrderRecord, ProductWithVendor } from "@/lib/db/types";

function VendorDashboardContent() {
  const params = useSearchParams();
  const { user, vendor, refreshAuth } = useAuth();
  const [tab, setTab] = useState<"products" | "add" | "orders" | "enquiries" | "profile">("products");
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [products, setProducts] = useState<ProductWithVendor[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [toast, setToast] = useState("");

  // Add / Edit Product Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Handmade Pottery");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [materials, setMaterials] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Reply box
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Vendor Profile Form
  const [shopName, setShopName] = useState("");
  const [artisanName, setArtisanName] = useState("");
  const [vDesc, setVDesc] = useState("");
  const [vAddress, setVAddress] = useState("");
  const [vMobile, setVMobile] = useState("");
  const [vConsent, setVConsent] = useState(true);
  const [vExp, setVExp] = useState("0");

  const loadAll = useCallback(async () => {
    const vid = vendor?.id || user?.vendorId;
    const [catRes, prodRes, ordRes, enqRes] = await Promise.all([
      fetch("/api/categories", { cache: "no-store" }),
      vid ? fetch(`/api/products?vendorId=${encodeURIComponent(vid)}&includeUnpublished=true`, { cache: "no-store" }) : Promise.resolve(null),
      fetch("/api/orders", { cache: "no-store" }),
      fetch("/api/enquiries", { cache: "no-store" }),
    ]);
    if (catRes.ok) setCategories((await catRes.json()).categories || []);
    if (prodRes && prodRes.ok) setProducts((await prodRes.json()).products || []);
    if (ordRes.ok) setOrders((await ordRes.json()).orders || []);
    if (enqRes.ok) setEnquiries((await enqRes.json()).enquiries || []);
  }, [vendor?.id, user?.vendorId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (vendor) {
      setState((s) => s || vendor.state);
      setDistrict((d) => d || vendor.district);
      setCity((c) => c || vendor.city);
      setContactNumber((n) => n || vendor.mobile);
      setShopName(vendor.shopName);
      setArtisanName(vendor.artisanName);
      setVDesc(vendor.description);
      setVAddress(vendor.fullAddress);
      setVMobile(vendor.mobile);
      setVConsent(vendor.consentPublicPhone);
      setVExp(String(vendor.yearsOfExperience));
    }
  }, [vendor]);

  // Pre-fill from ARTI voice-guided upload
  useEffect(() => {
    if (params.get("new") === "1") {
      setTab("add");
      if (params.get("title")) setTitle(params.get("title") || "");
      if (params.get("category")) setCategory(params.get("category") || "Handmade Pottery");
      if (params.get("price")) setPrice(params.get("price") || "");
      if (params.get("stock")) setStock(params.get("stock") || "5");
      if (params.get("description")) setDescription(params.get("description") || "");
    }
  }, [params]);

  const resetProductForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setPrice("");
    setStock("10");
    setMaterials("");
    setImages([]);
  };

  const startEdit = (p: ProductWithVendor) => {
    setEditingId(p.id);
    setTitle(p.title);
    setDescription(p.description);
    setCategory(p.category);
    setPrice(String(p.price));
    setStock(String(p.stock));
    setState(p.state);
    setDistrict(p.district);
    setCity(p.city);
    setContactNumber(p.contactNumber || vendor?.mobile || "");
    setMaterials(p.materials.join(", "));
    setImages(p.images);
    setTab("add");
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(fileList).slice(0, 5).forEach((f) => fd.append("files", f));
      const res = await fetch("/api/upload?purpose=product", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setImages((prev) => [...prev, ...(data.urls || [])].slice(0, 6));
      setToast(`Uploaded ${data.urls?.length || 1} image(s) (${data.storage}).`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (images.length === 0) {
      setToast("Please upload at least one product image first.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        category,
        price: Number(price),
        stock: Number(stock),
        state,
        district,
        city,
        contactNumber,
        materials: materials.split(",").map((m) => m.trim()).filter(Boolean),
        images,
        consentPublicPhone: vConsent,
      };
      const res = await fetch(editingId ? `/api/products/${encodeURIComponent(editingId)}` : "/api/products", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Could not save product.");
        return;
      }
      setToast(editingId ? "Product updated!" : "New product published to marketplace!");
      resetProductForm();
      setTab("products");
      void loadAll();
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id: string) => {
    if (!window.confirm("Delete this product permanently?")) return;
    const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setToast("Product deleted.");
      void loadAll();
    }
  };

  const toggleAvailability = async (p: ProductWithVendor) => {
    const res = await fetch(`/api/products/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ available: !p.available }),
    });
    if (res.ok) {
      setToast(p.available ? "Marked unavailable." : "Marked available.");
      void loadAll();
    }
  };

  const updateOrderStatus = async (orderId: string, status: string) => {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setToast(`Order updated to ${status}.`);
      void loadAll();
    }
  };

  const replyEnquiry = async (id: string) => {
    const reply = (replyDrafts[id] || "").trim();
    if (!reply) return;
    const res = await fetch("/api/enquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reply, status: "replied" }),
    });
    if (res.ok) {
      setToast("Reply sent to customer.");
      setReplyDrafts((d) => ({ ...d, [id]: "" }));
      void loadAll();
    }
  };

  const saveVendorProfile = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: artisanName,
        mobile: vMobile,
        vendor: {
          artisanName,
          shopName,
          description: vDesc,
          fullAddress: vAddress,
          mobile: vMobile,
          consentPublicPhone: vConsent,
          yearsOfExperience: Number(vExp) || 0,
        },
      }),
    });
    if (res.ok) {
      await refreshAuth();
      setToast("Vendor profile updated!");
    }
  };

  const revenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce(
      (sum, o) =>
        sum +
        o.items
          .filter((i) => i.vendorId === (vendor?.id || user?.vendorId))
          .reduce((s, i) => s + i.price * i.quantity, 0),
      0,
    );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#E4D5C3] bg-gradient-to-r from-[#6F4E37] to-[#C2410C] p-6 text-white shadow-lg">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
            <Store className="h-3.5 w-3.5" />
            {vendor?.status === "approved" ? "Approved Artisan Shop" : vendor?.status === "rejected" ? "Needs Review" : "Pending Admin Verification"}
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold">{vendor?.shopName || "Vendor Hub"}</h1>
          <p className="text-sm text-white/85">{vendor?.artisanName} · {vendor?.city}, {vendor?.state}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              resetProductForm();
              setTab("add");
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-[#9A3F1F] shadow"
          >
            <Plus className="h-5 w-5" /> Add New Product
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("arti:open", { detail: { prompt: "I want to add a handmade wooden toy" } }))}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#F5A524] px-5 py-3 text-sm font-bold text-[#2A1A10] shadow"
          >
            <Mic className="h-5 w-5" /> Voice Upload Help
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Total Products", value: products.length, icon: ShoppingBag, color: "text-[#C2410C]" },
          { label: "Orders Received", value: orders.length, icon: Package, color: "text-[#2F6B4F]" },
          { label: "Customer Enquiries", value: enquiries.length, icon: MessageSquare, color: "text-[#6F4E37]" },
          { label: "Total Sales (INR)", value: `₹${revenue.toLocaleString("en-IN")}`, icon: IndianRupee, color: "text-[#9A3F1F]" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
            <kpi.icon className={`h-6 w-6 ${kpi.color}`} />
            <p className="mt-3 text-2xl font-extrabold text-[#2A1A10]">{kpi.value}</p>
            <p className="text-xs font-semibold text-[#6B5446]">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Big Accessible Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {([
          ["products", "My Products", ShoppingBag],
          ["add", editingId ? "Edit Product" : "Add Product", Plus],
          ["orders", `Orders (${orders.length})`, Package],
          ["enquiries", `Enquiries (${enquiries.length})`, MessageSquare],
          ["profile", "Shop Profile", Store],
        ] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
              tab === key ? "bg-[#2A1A10] text-white" : "border border-[#E4D5C3] bg-white text-[#6F4E37]"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
        {vendor && (
          <Link href={`/shop/${vendor.id}`} className="ml-auto inline-flex items-center gap-1.5 rounded-2xl border border-[#2F6B4F] bg-[#EAF7F0] px-4 py-3 text-xs font-bold text-[#2F6B4F]">
            <CheckCircle2 className="h-4 w-4" /> View Public Shop
          </Link>
        )}
      </div>

      {/* MY PRODUCTS */}
      {tab === "products" && (
        <section className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-12 text-center sm:col-span-2 lg:col-span-3">
              <p className="text-lg font-bold">No products uploaded yet.</p>
              <button type="button" onClick={() => setTab("add")} className="mt-4 rounded-full bg-[#C2410C] px-6 py-3 text-sm font-bold text-white">
                Add Your First Handmade Product
              </button>
            </div>
          ) : (
            products.map((p) => (
              <article key={p.id} className="overflow-hidden rounded-3xl border border-[#E4D5C3] bg-white shadow-sm">
                <div className="relative aspect-[4/3] bg-[#F5ECE0]">
                  <img src={p.images[0]} alt={p.title} className="h-full w-full object-cover" />
                  <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold ${p.available ? "bg-[#2F6B4F] text-white" : "bg-red-600 text-white"}`}>
                    {p.available ? `In Stock (${p.stock})` : "Paused"}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-1 text-base font-bold">{p.title}</h3>
                  <p className="text-xs text-[#6B5446]">{p.category} · {p.city}</p>
                  <p className="mt-1 text-lg font-extrabold text-[#C2410C]">₹{p.price.toLocaleString("en-IN")}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => startEdit(p)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#6F4E37] py-2 text-xs font-bold text-[#6F4E37] hover:bg-[#6F4E37] hover:text-white">
                      <Edit3 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button type="button" onClick={() => void toggleAvailability(p)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E4D5C3] py-2 text-xs font-bold text-[#2A1A10] hover:bg-[#FAF6F1]">
                      {p.available ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {p.available ? "Hide" : "Show"}
                    </button>
                    <button type="button" onClick={() => void deleteProduct(p.id)} className="inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100">
                      <Trash2 className="h-3.5 w-3.5" /> Del
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* ADD / EDIT PRODUCT */}
      {tab === "add" && (
        <form onSubmit={saveProduct} className="mt-6 grid gap-4 rounded-3xl border border-[#E4D5C3] bg-white p-6 shadow-sm sm:grid-cols-2">
          <div className="sm:col-span-2 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold">{editingId ? "Edit Product" : "Upload New Handmade Product"}</h2>
            {editingId && <button type="button" onClick={resetProductForm} className="text-xs font-bold text-[#9A3F1F]">Cancel Edit</button>}
          </div>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-bold text-[#2A1A10]">Product Name *</span>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Hand-Painted Kondapalli Wooden Horse" className="w-full rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4 py-3 text-base outline-none focus:border-[#C2410C]" />
          </label>

          <label className="block">
            <span className="mb-1 block text-sm font-bold text-[#2A1A10]">Category *</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4 py-3 text-sm outline-none">
              {categories.map((c) => <option key={c.slug} value={c.name}>{c.name}</option>)}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-bold text-[#2A1A10]">Price (₹ INR) *</span>
              <input type="number" min="1" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="850" className="w-full rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4 py-3 text-base outline-none" />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-bold text-[#2A1A10]">Stock Qty *</span>
              <input type="number" min="0" required value={stock} onChange={(e) => setStock(e.target.value)} placeholder="10" className="w-full rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4 py-3 text-base outline-none" />
            </label>
          </div>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-bold text-[#2A1A10]">Description *</span>
            <textarea rows={3} required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Explain what makes this handmade item special..." className="w-full rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4 py-3 text-sm outline-none" />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">State</span>
            <input value={state} onChange={(e) => setState(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">District</span>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Village / City</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Contact Number</span>
            <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Materials (comma separated)</span>
            <input value={materials} onChange={(e) => setMaterials(e.target.value)} placeholder="Natural clay, cotton, wood, organic dye" className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>

          {/* Multi-image Upload */}
          <div className="sm:col-span-2">
            <span className="mb-2 block text-sm font-bold text-[#2A1A10]">Product Photos * (up to 5 images)</span>
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-[#C2410C] bg-[#FFF4E8] p-7 text-center transition hover:bg-[#FCE8D4]">
              <ImagePlus className="h-9 w-9 text-[#C2410C]" />
              <span className="text-sm font-bold text-[#9A3F1F]">{uploading ? "Uploading images..." : "Tap to Upload Product Images (JPG, PNG, WebP)"}</span>
              <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="sr-only" />
            </label>
            {images.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative h-24 w-24 overflow-hidden rounded-2xl border border-[#E4D5C3]">
                    <img src={url} alt={`Upload ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white"
                      aria-label="Remove image"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button type="submit" disabled={saving || uploading} className="rounded-2xl bg-[#C2410C] py-4 text-base font-bold text-white shadow-md hover:bg-[#9A3F1F] disabled:opacity-50 sm:col-span-2">
            {saving ? "Saving..." : editingId ? "Save Product Changes" : "Publish Product to Marketplace"}
          </button>
        </form>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <section className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-10 text-center text-sm text-[#6B5446]">No orders received yet.</div>
          ) : (
            orders.map((order) => (
              <article key={order.id} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{order.id} · {order.customerName}</p>
                    <p className="text-xs text-[#6B5446]">{order.customerMobile} · {order.customerAddress}</p>
                  </div>
                  <select
                    value={order.status}
                    onChange={(e) => void updateOrderStatus(order.id, e.target.value)}
                    className="rounded-xl border border-[#E4D5C3] bg-[#FFF4E8] px-3 py-2 text-xs font-bold text-[#9A3F1F]"
                  >
                    {["placed", "confirmed", "packed", "shipped", "delivered", "cancelled"].map((s) => (
                      <option key={s} value={s}>{s.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <p className="mt-3 text-sm font-extrabold text-[#C2410C]">Total: ₹{order.totalAmount.toLocaleString("en-IN")}</p>
              </article>
            ))
          )}
        </section>
      )}

      {/* ENQUIRIES */}
      {tab === "enquiries" && (
        <section className="mt-6 space-y-4">
          {enquiries.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-10 text-center text-sm text-[#6B5446]">No customer enquiries yet.</div>
          ) : (
            enquiries.map((enq) => (
              <article key={enq.id} className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">{enq.customerName} ({enq.customerMobile})</p>
                  <span className="rounded-full bg-[#FAF6F1] px-3 py-1 text-xs font-bold uppercase">{enq.status}</span>
                </div>
                {enq.productTitle && <p className="text-xs font-semibold text-[#C2410C]">About: {enq.productTitle}</p>}
                <p className="mt-2 text-sm text-[#2A1A10]">{enq.message}</p>
                {enq.reply && <p className="mt-2 rounded-xl bg-[#EAF7F0] p-3 text-xs text-[#2F6B4F]"><strong>Your Reply:</strong> {enq.reply}</p>}
                <div className="mt-3 flex gap-2">
                  <input
                    value={replyDrafts[enq.id] || ""}
                    onChange={(e) => setReplyDrafts((d) => ({ ...d, [enq.id]: e.target.value }))}
                    placeholder="Type a reply to the customer..."
                    className="flex-1 rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-sm outline-none"
                  />
                  <button type="button" onClick={() => void replyEnquiry(enq.id)} className="rounded-xl bg-[#2F6B4F] px-4 py-2 text-xs font-bold text-white">
                    Send Reply
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* VENDOR PROFILE */}
      {tab === "profile" && (
        <form onSubmit={saveVendorProfile} className="mt-6 grid max-w-2xl gap-4 rounded-3xl border border-[#E4D5C3] bg-white p-6 shadow-sm sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Artisan Name</span>
            <input required value={artisanName} onChange={(e) => setArtisanName(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Shop Name</span>
            <input required value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Mobile Number</span>
            <input required value={vMobile} onChange={(e) => setVMobile(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Years of Experience</span>
            <input type="number" min="0" value={vExp} onChange={(e) => setVExp(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Full Workshop Address</span>
            <input value={vAddress} onChange={(e) => setVAddress(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-bold text-[#6B5446]">Business Description</span>
            <textarea rows={3} value={vDesc} onChange={(e) => setVDesc(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3.5 py-2.5 text-sm outline-none" />
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#EAF7F0] px-4 py-3 text-xs font-semibold text-[#2F6B4F] sm:col-span-2">
            <input type="checkbox" checked={vConsent} onChange={(e) => setVConsent(e.target.checked)} className="h-4 w-4 accent-[#2F6B4F]" />
            Display my mobile number & WhatsApp link publicly on my shop and products
          </label>
          <button type="submit" className="rounded-2xl bg-[#6F4E37] py-3 text-sm font-bold text-white sm:col-span-2">Save Shop Profile</button>
        </form>
      )}

      <ToastNotification message={toast} onClose={() => setToast("")} />
    </main>
  );
}

export default function VendorDashboardPage() {
  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />
      <Suspense fallback={<div className="p-16 text-center text-sm">Loading vendor hub...</div>}>
        <VendorDashboardContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
