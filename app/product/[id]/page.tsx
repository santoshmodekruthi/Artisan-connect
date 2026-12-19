"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductTile from "@/components/ProductTile";
import ToastNotification from "@/components/ToastNotification";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { ProductWithVendor, ReviewRecord } from "@/lib/db/types";

export default function ProductDetailsPage() {
  const params = useParams<{ id: string }>();
  const { user, wishlistIds, toggleWishlist } = useAuth();
  const { addItem } = useCart();

  const [product, setProduct] = useState<ProductWithVendor | null>(null);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [similar, setSimilar] = useState<ProductWithVendor[]>([]);
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");

  // Enquiry modal
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [enqName, setEnqName] = useState("");
  const [enqMobile, setEnqMobile] = useState("");
  const [enqMessage, setEnqMessage] = useState("");
  const [enqBusy, setEnqBusy] = useState(false);

  // Report modal
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("Incorrect product information");
  const [reportDetails, setReportDetails] = useState("");

  // Review form
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [revBusy, setRevBusy] = useState(false);

  useEffect(() => {
    if (!params?.id) return;
    setLoading(true);
    fetch(`/api/products/${encodeURIComponent(params.id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.product) {
          setProduct(data.product);
          setReviews(data.reviews || []);
          setSimilar(data.similar || []);
          setActiveImage(0);
        } else {
          setProduct(null);
        }
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [params?.id]);

  useEffect(() => {
    if (user) {
      setEnqName(user.fullName);
      setEnqMobile(user.mobile);
    }
  }, [user]);

  const handleAddToCart = () => {
    if (!product || !product.available || product.stock <= 0) return;
    addItem(
      {
        productId: product.id,
        vendorId: product.vendorId,
        title: product.title,
        price: product.price,
        image: product.images[0] || "",
        artisanName: product.vendor.artisanName,
        stock: product.stock,
      },
      qty,
    );
    setToast(`Added ${qty} × "${product.title}" to cart!`);
  };

  const handleWishlist = async () => {
    if (!product) return;
    const res = await toggleWishlist(product.id);
    setToast(res.ok ? (res.saved ? "Saved to wishlist!" : "Removed from wishlist.") : res.error || "Please log in first.");
  };

  const submitEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setEnqBusy(true);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: product.vendorId,
          productId: product.id,
          customerName: enqName,
          customerMobile: enqMobile,
          message: enqMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Could not send enquiry.");
        return;
      }
      setToast("Enquiry sent directly to the artisan!");
      setEnqMessage("");
      setShowEnquiry(false);
    } finally {
      setEnqBusy(false);
    }
  };

  const submitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, reason: reportReason, details: reportDetails }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast("Thank you. Our admin team will review this listing.");
      setShowReport(false);
      setReportDetails("");
    } else {
      setToast(data.error || "Could not submit report.");
    }
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setRevBusy(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, rating: revRating, comment: revComment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Please log in to write a review.");
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setProduct((prev) => (prev ? { ...prev, rating: data.productRating, reviewCount: data.reviewCount } : prev));
      setRevComment("");
      setToast("Review posted! Thank you.");
    } finally {
      setRevBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFAF3]">
        <SiteHeader />
        <div className="mx-auto max-w-7xl px-5 py-16 text-center text-sm text-[#6B5446]">Loading product details...</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#FFFAF3]">
        <SiteHeader />
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
          <h1 className="font-display text-3xl font-bold">Product Not Found</h1>
          <Link href="/marketplace" className="mt-5 inline-flex rounded-full bg-[#C2410C] px-6 py-3 text-sm font-bold text-white">
            Back to Marketplace
          </Link>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const isSaved = wishlistIds.includes(product.id);
  const digits = product.vendor.consentPublicPhone && product.vendor.mobile ? product.vendor.mobile.replace(/\D/g, "") : "";
  const waHref =
    digits.length >= 10
      ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(`Hello ${product.vendor.artisanName}, I found "${product.title}" (₹${product.price}) on Artisan Connect and would like to know more.`)}`
      : null;

  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <Link href="/marketplace" className="mb-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#6F4E37] hover:text-[#C2410C]">
          <ArrowLeft className="h-4 w-4" /> Back to Marketplace
        </Link>

        <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          {/* Image Gallery */}
          <section className="space-y-3">
            <div className="overflow-hidden rounded-[32px] border border-[#E4D5C3] bg-white shadow-sm">
              <img
                src={product.images[activeImage] || product.images[0]}
                alt={product.title}
                className="aspect-square w-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={`h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition ${
                      activeImage === idx ? "border-[#C2410C]" : "border-[#E4D5C3] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt={`${product.title} view ${idx + 1}`} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Details Column */}
          <section className="space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/marketplace?category=${encodeURIComponent(product.categorySlug)}`}
                  className="rounded-full bg-[#FFF4E8] px-3 py-1 text-xs font-bold text-[#9A3F1F]"
                >
                  {product.category}
                </Link>
                {product.isDemo && (
                  <span className="rounded-full bg-[#2A1A10] px-3 py-1 text-xs font-bold text-[#F5A524]">
                    Sample Demo Listing
                  </span>
                )}
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${product.available && product.stock > 0 ? "bg-[#EAF7F0] text-[#2F6B4F]" : "bg-red-50 text-red-700"}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {product.available && product.stock > 0 ? `In Stock (${product.stock} left)` : "Out of Stock"}
                </span>
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold text-[#2A1A10] md:text-4xl">{product.title}</h1>

              <div className="mt-3 flex flex-wrap items-center gap-4">
                <span className="text-3xl font-extrabold text-[#C2410C]">₹{product.price.toLocaleString("en-IN")}</span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="text-base text-[#8A7565] line-through">₹{product.compareAtPrice.toLocaleString("en-IN")}</span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-sm font-bold shadow-sm border border-[#E4D5C3]">
                  <Star className="h-4 w-4 fill-[#F5A524] text-[#F5A524]" />
                  {product.rating > 0 ? `${product.rating.toFixed(1)} (${product.reviewCount} reviews)` : "New listing"}
                </span>
              </div>
            </div>

            <p className="text-sm leading-7 text-[#6B5446] md:text-base">{product.description}</p>

            {/* Materials & Specs */}
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-5">
              <h2 className="text-sm font-bold text-[#2A1A10]">Craft Details & Heritage</h2>
              <p className="mt-2 text-sm leading-6 text-[#6B5446]">{product.heritageStory}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.materials.map((mat) => (
                  <span key={mat} className="rounded-full bg-[#FAF6F1] px-3 py-1 text-xs font-semibold text-[#6F4E37]">
                    {mat}
                  </span>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F1E2D0] pt-3 text-xs text-[#6B5446]">
                {product.dimensions && <p><strong className="text-[#2A1A10]">Dimensions:</strong> {product.dimensions}</p>}
                {product.weight && <p><strong className="text-[#2A1A10]">Weight:</strong> {product.weight}</p>}
                <p className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#9A3F1F]" /> {product.city}, {product.district}, {product.state}</p>
                <p className="flex items-center gap-1"><Truck className="h-3.5 w-3.5 text-[#2F6B4F]" /> Ships in ~{product.shippingDays} days</p>
              </div>
            </div>

            {/* Cart & Wishlist Actions */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center rounded-2xl border border-[#E4D5C3] bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((n) => Math.max(1, n - 1))}
                    className="p-3 text-[#2A1A10] hover:text-[#C2410C]"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-[2.5rem] text-center text-sm font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((n) => Math.min(product.stock || 1, n + 1))}
                    className="p-3 text-[#2A1A10] hover:text-[#C2410C]"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!product.available || product.stock <= 0}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#C2410C] px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#9A3F1F] disabled:opacity-45"
                >
                  <ShoppingBag className="h-4 w-4" /> Add to Cart
                </button>

                <button
                  type="button"
                  onClick={() => void handleWishlist()}
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border transition ${
                    isSaved ? "border-[#C2410C] bg-[#C2410C] text-white" : "border-[#E4D5C3] bg-white text-[#2A1A10] hover:border-[#C2410C]"
                  }`}
                  aria-label="Toggle wishlist"
                >
                  <Heart className={`h-5 w-5 ${isSaved ? "fill-white" : ""}`} />
                </button>
              </div>
            </div>

            {/* Artisan Card */}
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-5">
              <div className="flex items-center gap-4">
                <img
                  src={product.vendor.profilePhoto}
                  alt={product.vendor.artisanName}
                  className="h-16 w-16 rounded-2xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#9A3F1F]">Made by</p>
                  <h3 className="truncate text-lg font-bold text-[#2A1A10]">{product.vendor.artisanName}</h3>
                  <p className="truncate text-xs font-semibold text-[#6F4E37]">{product.vendor.shopName}</p>
                  <p className="text-xs text-[#6B5446]">{product.vendor.city}, {product.vendor.state} · {product.vendor.yearsOfExperience} yrs exp</p>
                </div>
                <Link
                  href={`/shop/${product.vendor.id}`}
                  className="shrink-0 rounded-xl border border-[#6F4E37] px-3.5 py-2 text-xs font-bold text-[#6F4E37] hover:bg-[#6F4E37] hover:text-white"
                >
                  <Store className="mr-1 inline h-3.5 w-3.5" /> Shop
                </Link>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowEnquiry((v) => !v)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6F4E37] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#4A3220]"
                >
                  <Send className="h-3.5 w-3.5" /> Contact Artisan
                </button>
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F6B4F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#24543d]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Artisan
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setShowReport((v) => !v)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E4D5C3] px-3 py-2.5 text-xs font-semibold text-[#8A7565] hover:text-red-600"
                  title="Report listing"
                >
                  <Flag className="h-3.5 w-3.5" /> Report
                </button>
              </div>

              {showEnquiry && (
                <form onSubmit={submitEnquiry} className="mt-4 space-y-2.5 border-t border-[#F1E2D0] pt-4">
                  <input required value={enqName} onChange={(e) => setEnqName(e.target.value)} placeholder="Your full name" className="w-full rounded-xl border border-[#E4D5C3] px-3 py-2 text-sm outline-none" />
                  <input required value={enqMobile} onChange={(e) => setEnqMobile(e.target.value)} placeholder="Your 10-digit mobile number" className="w-full rounded-xl border border-[#E4D5C3] px-3 py-2 text-sm outline-none" />
                  <textarea required rows={3} value={enqMessage} onChange={(e) => setEnqMessage(e.target.value)} placeholder="Ask about customization, bulk order, or shipping..." className="w-full rounded-xl border border-[#E4D5C3] px-3 py-2 text-sm outline-none" />
                  <button disabled={enqBusy} type="submit" className="w-full rounded-xl bg-[#C2410C] py-2.5 text-sm font-bold text-white">
                    {enqBusy ? "Sending..." : "Send Enquiry"}
                  </button>
                </form>
              )}

              {showReport && (
                <form onSubmit={submitReport} className="mt-4 space-y-2.5 border-t border-[#F1E2D0] pt-4">
                  <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] px-3 py-2 text-sm outline-none">
                    <option>Incorrect product information</option>
                    <option>Suspected counterfeit / not handmade</option>
                    <option>Inappropriate content</option>
                    <option>Pricing concern</option>
                  </select>
                  <textarea rows={2} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} placeholder="Add brief details (optional)" className="w-full rounded-xl border border-[#E4D5C3] px-3 py-2 text-sm outline-none" />
                  <button type="submit" className="w-full rounded-xl bg-red-600 py-2 text-xs font-bold text-white">Submit Report</button>
                </form>
              )}
            </div>
          </section>
        </div>

        {/* Customer Reviews */}
        <section className="mt-14 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div>
            <h2 className="font-display text-2xl font-bold">Customer Reviews ({reviews.length})</h2>
            <div className="mt-4 space-y-3">
              {reviews.length === 0 ? (
                <p className="rounded-2xl border border-[#E4D5C3] bg-white p-5 text-sm text-[#6B5446]">No reviews yet. Be the first to review this handmade craft!</p>
              ) : (
                reviews.map((rev) => (
                  <article key={rev.id} className="rounded-2xl border border-[#E4D5C3] bg-white p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-[#2A1A10]">{rev.customerName}</p>
                      <div className="flex items-center gap-0.5 text-[#F5A524]">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-[#F5A524]" />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-[#6B5446]">{rev.comment}</p>
                  </article>
                ))
              )}
            </div>
          </div>

          <form onSubmit={submitReview} className="h-fit rounded-3xl border border-[#E4D5C3] bg-white p-5">
            <h3 className="text-base font-bold text-[#2A1A10]">Write a Review</h3>
            <div className="mt-3 flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setRevRating(n)} aria-label={`Rate ${n} stars`}>
                  <Star className={`h-6 w-6 ${n <= revRating ? "fill-[#F5A524] text-[#F5A524]" : "text-[#E4D5C3]"}`} />
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Share your feedback about this handmade product..."
              className="mt-3 w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={revBusy}
              className="mt-3 w-full rounded-xl bg-[#6F4E37] py-2.5 text-sm font-bold text-white hover:bg-[#4A3220]"
            >
              {revBusy ? "Submitting..." : "Post Review"}
            </button>
            {!user && <p className="mt-2 text-xs text-[#8A7565]">You need to <Link href="/login" className="font-bold text-[#C2410C] underline">log in</Link> to submit a review.</p>}
          </form>
        </section>

        {/* Similar Products */}
        {similar.length > 0 && (
          <section className="mt-14">
            <h2 className="font-display text-2xl font-bold">Similar Handmade Products</h2>
            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((item) => (
                <ProductTile key={item.id} product={item} onNotify={setToast} />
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
