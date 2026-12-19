"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Mic, Search, SlidersHorizontal, X } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductTile from "@/components/ProductTile";
import ToastNotification from "@/components/ToastNotification";
import type { CategoryRecord, ProductWithVendor } from "@/lib/db/types";

function MarketplaceContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "all");
  const [stateFilter, setStateFilter] = useState(searchParams.get("state") || "all");
  const [districtFilter, setDistrictFilter] = useState(searchParams.get("district") || "all");
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") || "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") || "");
  const [availableOnly, setAvailableOnly] = useState(searchParams.get("available") === "true");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");

  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [products, setProducts] = useState<ProductWithVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    fetch("/api/categories", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        setCategories(data.categories || []);
        setStates(data.states || []);
        setDistricts(data.districts || []);
      })
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (category && category !== "all") params.set("category", category);
      if (stateFilter && stateFilter !== "all") params.set("state", stateFilter);
      if (districtFilter && districtFilter !== "all") params.set("district", districtFilter);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      if (availableOnly) params.set("available", "true");
      if (sort) params.set("sort", sort);

      const res = await fetch(`/api/products?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      setProducts(data.products || []);
      if (data.facets?.states) setStates(data.facets.states);
      if (data.facets?.districts) setDistricts(data.facets.districts);
    } catch {
      setToast("Could not load products right now.");
    } finally {
      setLoading(false);
    }
  }, [q, category, stateFilter, districtFilter, minPrice, maxPrice, availableOnly, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProducts();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const clearAll = () => {
    setQ("");
    setCategory("all");
    setStateFilter("all");
    setDistrictFilter("all");
    setMinPrice("");
    setMaxPrice("");
    setAvailableOnly(false);
    setSort("newest");
    router.replace("/marketplace");
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      {/* Header & Voice Search Bar */}
      <div className="rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm md:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2410C]">Handmade Marketplace</p>
            <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">Explore Authentic Crafts</h1>
          </div>
          <p className="text-sm font-semibold text-[#6B5446]">{products.length} products found</p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <label className="flex flex-1 items-center gap-2.5 rounded-2xl border border-[#E4D5C3] bg-[#FFFAF3] px-4">
            <Search className="h-5 w-5 text-[#9A3F1F]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by product, category, artisan name, Telugu/Hindi keyword, or city..."
              className="w-full bg-transparent py-3 text-sm outline-none"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Clear search">
                <X className="h-4 w-4 text-[#8A7565]" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("arti:open", { detail: { autoListen: true } }))}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#C2410C] to-[#EA6A1F] px-5 py-3 text-sm font-bold text-white shadow-sm"
          >
            <Mic className="h-4 w-4" /> Voice Search
          </button>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E4D5C3] bg-white px-4 py-3 text-sm font-bold text-[#2A1A10] lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>
        </div>

        {/* Category Pills */}
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
              category === "all" ? "bg-[#2A1A10] text-white" : "border border-[#E4D5C3] bg-[#FFFAF3] text-[#6F4E37]"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategory(cat.slug)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                category === cat.slug ? "bg-[#C2410C] text-white" : "border border-[#E4D5C3] bg-[#FFFAF3] text-[#6F4E37] hover:border-[#C2410C]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Body Grid: Filters + Products */}
      <div className="mt-7 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className={`${showFilters ? "block" : "hidden"} h-fit rounded-3xl border border-[#E4D5C3] bg-white p-5 shadow-sm lg:block lg:sticky lg:top-24`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#2A1A10]">
              <Filter className="h-4 w-4 text-[#C2410C]" /> Filters
            </h2>
            <button type="button" onClick={clearAll} className="text-xs font-bold text-[#9A3F1F] hover:underline">
              Reset
            </button>
          </div>

          <div className="mt-5 space-y-4 text-sm">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#6B5446]">Sort By</label>
              <select value={sort} onChange={(e) => setSort(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-xs font-semibold outline-none">
                <option value="newest">Newest Listings</option>
                <option value="price_asc">Lowest Price First</option>
                <option value="price_desc">Highest Price First</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#6B5446]">State</label>
              <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-xs font-semibold outline-none">
                <option value="all">All States</option>
                {states.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#6B5446]">District</label>
              <select value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="w-full rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-xs font-semibold outline-none">
                <option value="all">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#6B5446]">Price Range (₹)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-xs outline-none"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="rounded-xl border border-[#E4D5C3] bg-[#FFFAF3] px-3 py-2 text-xs outline-none"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#FAF6F1] px-3 py-2.5 text-xs font-bold text-[#2A1A10]">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 accent-[#C2410C]"
              />
              In Stock / Available Only
            </label>
          </div>
        </aside>

        <section>
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-3xl bg-[#F1E2D0]/70" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-3xl border border-[#E4D5C3] bg-white p-12 text-center">
              <h2 className="text-xl font-bold text-[#2A1A10]">No matching handmade products found</h2>
              <p className="mt-2 text-sm text-[#6B5446]">Try removing a filter or ask ARTI using voice in Telugu, Hindi, or English.</p>
              <button
                type="button"
                onClick={clearAll}
                className="mt-5 rounded-full bg-[#C2410C] px-6 py-2.5 text-sm font-bold text-white"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <ProductTile key={product.id} product={product} onNotify={setToast} />
              ))}
            </div>
          )}
        </section>
      </div>

      <ToastNotification message={toast} onClose={() => setToast("")} />
    </main>
  );
}

export default function MarketplacePage() {
  return (
    <div className="min-h-screen bg-[#FFFAF3]">
      <SiteHeader />
      <Suspense fallback={<div className="mx-auto max-w-7xl px-6 py-16 text-center text-sm">Loading marketplace...</div>}>
        <MarketplaceContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
