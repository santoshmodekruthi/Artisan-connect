"use client";

import Link from "next/link";
import { Heart, MapPin, MessageCircle, ShoppingBag, Star } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import type { ProductWithVendor } from "@/lib/db/types";

interface ProductTileProps {
  product: ProductWithVendor;
  onNotify?: (msg: string) => void;
}

export default function ProductTile({ product, onNotify }: ProductTileProps) {
  const { wishlistIds, toggleWishlist } = useAuth();
  const { addItem } = useCart();
  const isSaved = wishlistIds.includes(product.id);

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    const res = await toggleWishlist(product.id);
    if (!res.ok) {
      onNotify?.(res.error || "Please log in to save to wishlist.");
    } else {
      onNotify?.(res.saved ? "Saved to wishlist!" : "Removed from wishlist.");
    }
  };

  const handleCart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!product.available || product.stock <= 0) {
      onNotify?.("Currently out of stock.");
      return;
    }
    addItem({
      productId: product.id,
      vendorId: product.vendorId,
      title: product.title,
      price: product.price,
      image: product.images[0] || "",
      artisanName: product.vendor.artisanName,
      stock: product.stock,
    });
    onNotify?.(`Added "${product.title}" to cart.`);
  };

  const digits = product.vendor.consentPublicPhone && product.vendor.mobile ? product.vendor.mobile.replace(/\D/g, "") : "";
  const waHref =
    digits.length >= 10
      ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(`Hello ${product.vendor.artisanName}, I am interested in "${product.title}" (₹${product.price}) on Artisan Connect.`)}`
      : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-[#E4D5C3] bg-white shadow-[0_14px_35px_-22px_rgba(42,26,16,0.35)] transition hover:-translate-y-1 hover:border-[#C2410C]/60">
      <Link href={`/product/${product.id}`} className="relative block aspect-square overflow-hidden bg-[#F5ECE0]">
        <img
          src={product.images[0]}
          alt={product.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-[#6F4E37] shadow-sm">
            {product.category}
          </span>
          {product.isDemo && (
            <span className="rounded-full bg-[#2A1A10]/80 px-2.5 py-1 text-[10px] font-bold text-[#F5A524]">
              Sample Demo
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full shadow-md transition ${
            isSaved ? "bg-[#C2410C] text-white" : "bg-white/95 text-[#2A1A10] hover:text-[#C2410C]"
          }`}
        >
          <Heart className={`h-4 w-4 ${isSaved ? "fill-white" : ""}`} />
        </button>
        {!product.available || product.stock <= 0 ? (
          <span className="absolute bottom-3 left-3 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold text-white">
            Out of Stock
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/product/${product.id}`} className="line-clamp-2 text-sm font-bold leading-snug text-[#2A1A10] hover:text-[#C2410C] sm:text-base">
            {product.title}
          </Link>
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-[#C2410C]">₹{product.price.toLocaleString("en-IN")}</span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs font-medium text-[#8A7565] line-through">
              ₹{product.compareAtPrice.toLocaleString("en-IN")}
            </span>
          )}
          <span className="ml-auto flex items-center gap-0.5 text-xs font-bold text-[#2A1A10]">
            <Star className="h-3.5 w-3.5 fill-[#F5A524] text-[#F5A524]" />
            {product.rating > 0 ? product.rating.toFixed(1) : "New"}
          </span>
        </div>

        <div className="mt-2 space-y-1 text-xs text-[#6B5446]">
          <Link href={`/shop/${product.vendor.id}`} className="block truncate font-semibold text-[#6F4E37] hover:underline">
            By {product.vendor.artisanName} · {product.vendor.shopName}
          </Link>
          <p className="flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9A3F1F]" />
            {product.city}, {product.state}
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2 pt-2 border-t border-[#F1E2D0] sm:flex-row">
          <Link
            href={`/product/${product.id}`}
            className="flex-1 rounded-xl border border-[#6F4E37] px-3 py-2 text-center text-xs font-bold text-[#6F4E37] transition hover:bg-[#6F4E37] hover:text-white"
          >
            View Details
          </Link>
          <button
            type="button"
            onClick={handleCart}
            disabled={!product.available || product.stock <= 0}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C2410C] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#9A3F1F] disabled:opacity-45"
          >
            <ShoppingBag className="h-3.5 w-3.5" /> Add
          </button>
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              title="Contact Artisan on WhatsApp"
              className="inline-flex items-center justify-center rounded-xl bg-[#2F6B4F] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#24543d]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
