"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Award, MapPin, MessageCircle, Phone, Send, Star } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductTile from "@/components/ProductTile";
import ToastNotification from "@/components/ToastNotification";
import { useAuth } from "@/context/AuthContext";
import type { ProductWithVendor, ReviewRecord } from "@/lib/db/types";

interface PublicVendorDetail {
  id: string;
  artisanName: string;
  shopName: string;
  state: string;
  district: string;
  city: string;
  category: string;
  description: string;
  profilePhoto: string;
  yearsOfExperience: number;
  status: string;
  isDemo: boolean;
  rating: number;
  reviewCount: number;
  consentPublicPhone: boolean;
  mobile?: string;
}

export default function VendorProfilePage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const [vendor, setVendor] = useState<PublicVendorDetail | null>(null);
  const [products, setProducts] = useState<ProductWithVendor[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [enqName, setEnqName] = useState("");
  const [enqMobile, setEnqMobile] = useState("");
  const [enqMsg, setEnqMsg] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/vendors/${encodeURIComponent(params.id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.vendor) {
          setVendor(data.vendor);
          setProducts(data.products || []);
          setReviews(data.reviews || []);
        }
      })
      .finally(() => setLoading(false));
  }, [params?.id]);

  useEffect(() => {
    if (user) {
      setEnqName(user.fullName);
      setEnqMobile(user.mobile);
    }
  }, [user]);

  const sendEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    const res = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vendorId: vendor.id, customerName: enqName, customerMobile: enqMobile, message: enqMsg }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast("Enquiry sent to artisan!");
      setEnqMsg("");
      setShowEnquiry(false);
    } else {
      setToast(data.error || "Could not send enquiry.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFAF3]">
        <SiteHeader />
        <div className="mx-auto max-w-7xl px-5 py-16 text-center text-sm">Loading artisan profile...</div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="min-h-screen bg-[#FFFAF3]">
        <SiteHeader />
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
          <h1 className="font-display text-3xl font-bold">Artisan Not Found</h1>
          <Link href="/artisans" className="mt-5 inline-flex rounded-full bg-[#C2410C] px-6 py-3 text-sm font-bold text-white">
            Browse Artisans
          </Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const digits = vendor.consentPublicPhone && vendor.mobile ? vendor.mobile.replace(/\D/g, "") : "";
  const waHref =
    digits.length >= 10
      ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(`Hello ${vendor.artisanName}, I visited your shop "${vendor.shopName}" on Artisan Connect.`)}`
      : null;

  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <Link href="/artisans" className="mb-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#6F4E37] hover:text-[#C2410C]">
          <ArrowLeft className="h-4 w-4" /> All Artisans
        </Link>

        {/* Hero Vendor Profile Card */}
        <section className="overflow-hidden rounded-[32px] border border-[#E4D5C3] bg-white shadow-sm">
          <div className="h-28 bg-gradient-to-r from-[#6F4E37] via-[#9A3F1F] to-[#C2410C] md:h-36" />
          <div className="px-6 pb-7 md:px-10">
            <div className="-mt-14 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <img
                  src={vendor.profilePhoto}
                  alt={vendor.artisanName}
                  className="h-28 w-28 rounded-3xl border-4 border-white object-cover shadow-lg"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-bold text-[#2A1A10] md:text-3xl">{vendor.artisanName}</h1>
                    {vendor.isDemo ? (
                      <span className="rounded-full bg-[#FFF4E8] px-3 py-1 text-xs font-bold text-[#9A3F1F]">
                        Sample Demo Artisan
                      </span>
                    ) : vendor.status === "approved" ? (
                      <span className="rounded-full bg-[#EAF7F0] px-3 py-1 text-xs font-bold text-[#2F6B4F]">
                        Approved Vendor
                      </span>
                    ) : null}
                  </div>
                  <p className="text-base font-bold text-[#C2410C]">{vendor.shopName}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-[#6B5446]">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4 text-[#9A3F1F]" /> {vendor.city}, {vendor.district}, {vendor.state}</span>
                    <span className="inline-flex items-center gap-1"><Award className="h-4 w-4 text-[#6F4E37]" /> {vendor.yearsOfExperience} years experience</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowEnquiry((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-full bg-[#6F4E37] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#4A3220]"
                >
                  <Send className="h-4 w-4" /> Contact Artisan
                </button>
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#2F6B4F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#24543d]"
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-5 border-t border-[#F1E2D0] pt-5 md:grid-cols-[1fr_auto]">
              <div>
                <p className="text-sm leading-7 text-[#6B5446]">{vendor.description}</p>
                {vendor.consentPublicPhone && vendor.mobile && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2A1A10]">
                    <Phone className="h-4 w-4 text-[#2F6B4F]" /> {vendor.mobile}
                  </p>
                )}
              </div>
              <div className="flex gap-6 rounded-2xl bg-[#FAF6F1] px-6 py-3 text-center">
                <div>
                  <p className="text-xl font-extrabold text-[#C2410C]">{products.length}</p>
                  <p className="text-[11px] font-semibold text-[#6B5446]">Products</p>
                </div>
                <div>
                  <p className="flex items-center justify-center gap-1 text-xl font-extrabold text-[#2A1A10]">
                    <Star className="h-4 w-4 fill-[#F5A524] text-[#F5A524]" />
                    {vendor.rating > 0 ? vendor.rating.toFixed(1) : "New"}
                  </p>
                  <p className="text-[11px] font-semibold text-[#6B5446]">{vendor.reviewCount} Reviews</p>
                </div>
              </div>
            </div>

            {showEnquiry && (
              <form onSubmit={sendEnquiry} className="mt-5 grid gap-3 rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] p-4 sm:grid-cols-2">
                <input required value={enqName} onChange={(e) => setEnqName(e.target.value)} placeholder="Your name" className="rounded-xl border border-[#E4D5C3] bg-white px-3 py-2 text-sm outline-none" />
                <input required value={enqMobile} onChange={(e) => setEnqMobile(e.target.value)} placeholder="Your mobile number" className="rounded-xl border border-[#E4D5C3] bg-white px-3 py-2 text-sm outline-none" />
                <textarea required rows={2} value={enqMsg} onChange={(e) => setEnqMsg(e.target.value)} placeholder="Message for the artisan..." className="rounded-xl border border-[#E4D5C3] bg-white px-3 py-2 text-sm outline-none sm:col-span-2" />
                <button type="submit" className="rounded-xl bg-[#C2410C] py-2.5 text-sm font-bold text-white sm:col-span-2">Send Enquiry</button>
              </form>
            )}
          </div>
        </section>

        {/* Vendor Products */}
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold">Handmade Products by {vendor.artisanName}</h2>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductTile key={product.id} product={product} onNotify={setToast} />
            ))}
          </div>
        </section>

        {/* Reviews */}
        {reviews.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold">Customer Reviews</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {reviews.map((rev) => (
                <article key={rev.id} className="rounded-2xl border border-[#E4D5C3] bg-white p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold">{rev.customerName}</p>
                    <div className="flex gap-0.5 text-[#F5A524]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-[#F5A524]" />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-[#6B5446]">{rev.comment}</p>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
      <ToastNotification message={toast} onClose={() => setToast("")} />
    </div>
  );
}
