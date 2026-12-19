import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, isSafeImageUrl, normalizeMobile, sanitizeText, slugify } from "@/lib/db/security";
import { attachVendor, logActivity, makeId, mutateDb, queryProducts, readDb } from "@/lib/db/store";
import type { ProductRecord } from "@/lib/db/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q") || undefined;
  const category = searchParams.get("category") || undefined;
  const state = searchParams.get("state") || undefined;
  const district = searchParams.get("district") || undefined;
  const vendorId = searchParams.get("vendorId") || undefined;
  const minPriceRaw = searchParams.get("minPrice");
  const maxPriceRaw = searchParams.get("maxPrice");
  const minPrice = minPriceRaw ? Number(minPriceRaw) : undefined;
  const maxPrice = maxPriceRaw ? Number(maxPriceRaw) : undefined;
  const availableOnly = searchParams.get("available") === "true" || searchParams.get("available") === "1";
  const sortRaw = searchParams.get("sort");
  const sort =
    sortRaw === "price_asc" || sortRaw === "price_desc" || sortRaw === "rating" || sortRaw === "newest"
      ? sortRaw
      : "newest";
  const includeUnpublished = searchParams.get("includeUnpublished") === "true";

  // Only the owning vendor or an admin can see unpublished products
  let allowUnpublished = false;
  if (includeUnpublished) {
    const auth = getAuthPayload(request);
    if (auth?.role === "admin") allowUnpublished = true;
    else if (auth?.role === "vendor" && vendorId && auth.vendorId === vendorId) allowUnpublished = true;
  }

  const db = await readDb();
  const items = queryProducts(db, {
    q,
    category,
    state,
    district,
    vendorId,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    availableOnly,
    sort,
    includeUnpublished: allowUnpublished,
  });

  const states = Array.from(new Set(db.products.filter((p) => p.isPublished).map((p) => p.state))).sort();
  const districts = Array.from(new Set(db.products.filter((p) => p.isPublished).map((p) => p.district))).sort();

  return NextResponse.json({
    products: items,
    total: items.length,
    facets: { states, districts },
  });
}

export async function POST(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (payload.role !== "vendor" && payload.role !== "admin") {
    return NextResponse.json({ error: "Only registered artisans/vendors can add products." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const title = sanitizeText(body.title || body.name, 140);
  const description = sanitizeText(body.description, 1500);
  const category = sanitizeText(body.category, 80);
  const price = Number(body.price);
  const compareAtPrice = body.compareAtPrice ? Number(body.compareAtPrice) : undefined;
  const stock = Math.max(0, Math.floor(Number(body.stock ?? 1)));
  const state = sanitizeText(body.state, 80);
  const district = sanitizeText(body.district, 80);
  const city = sanitizeText(body.city || body.location, 100);
  const contactNumber = normalizeMobile(sanitizeText(body.contactNumber, 20));
  const consentPublicPhone = body.consentPublicPhone !== false;
  const heritageStory = sanitizeText(body.heritageStory, 1000);
  const dimensions = sanitizeText(body.dimensions, 80);
  const weight = sanitizeText(body.weight, 60);
  const shippingDays = Math.max(1, Math.min(45, Math.floor(Number(body.shippingDays || 4))));
  const materials = Array.isArray(body.materials)
    ? body.materials.map((m) => sanitizeText(m, 60)).filter(Boolean).slice(0, 10)
    : typeof body.materials === "string"
      ? body.materials.split(",").map((m) => m.trim()).filter(Boolean).slice(0, 10)
      : [];
  const rawImages = Array.isArray(body.images) ? body.images : [];
  const images = rawImages
    .map((u) => sanitizeText(u, 500))
    .filter((u) => isSafeImageUrl(u))
    .slice(0, 6);

  if (title.length < 3) {
    return NextResponse.json({ error: "Product name must be at least 3 characters." }, { status: 400 });
  }
  if (!category) {
    return NextResponse.json({ error: "Please select a product category." }, { status: 400 });
  }
  if (!Number.isFinite(price) || price <= 0 || price > 500000) {
    return NextResponse.json({ error: "Please enter a valid price in INR." }, { status: 400 });
  }
  if (images.length === 0) {
    return NextResponse.json({ error: "Please upload at least one product image." }, { status: 400 });
  }

  try {
    const result = await mutateDb((db) => {
      const targetVendorId =
        payload.role === "admin" && typeof body.vendorId === "string" ? body.vendorId : payload.vendorId;
      const vendor = db.vendors.find((v) => v.id === targetVendorId);
      if (!vendor) {
        return { error: "Vendor profile not found for this account.", status: 404 as const };
      }

      const matchedCat = db.categories.find(
        (c) => c.slug === category || c.name.toLowerCase() === category.toLowerCase(),
      );
      const now = new Date().toISOString();
      const keywords = [
        title.toLowerCase(),
        category.toLowerCase(),
        (city || vendor.city).toLowerCase(),
        (district || vendor.district).toLowerCase(),
        (state || vendor.state).toLowerCase(),
        ...materials.map((m) => m.toLowerCase()),
      ];

      const product: ProductRecord = {
        id: makeId("p"),
        vendorId: vendor.id,
        title,
        description: description || `${title} handcrafted by ${vendor.artisanName} at ${vendor.shopName}.`,
        category: matchedCat?.name || category,
        categorySlug: matchedCat?.slug || slugify(category),
        price: Math.round(price),
        ...(compareAtPrice && compareAtPrice > price ? { compareAtPrice: Math.round(compareAtPrice) } : {}),
        stock,
        state: state || vendor.state,
        district: district || vendor.district,
        city: city || vendor.city,
        contactNumber: contactNumber || vendor.mobile,
        consentPublicPhone,
        images,
        materials: materials.length ? materials : ["Handmade natural materials"],
        heritageStory: heritageStory || `Crafted directly by ${vendor.artisanName} in ${city || vendor.city}, ${state || vendor.state}.`,
        ...(dimensions ? { dimensions } : {}),
        ...(weight ? { weight } : {}),
        shippingDays,
        available: stock > 0 && body.available !== false,
        isPublished: body.isPublished !== false,
        isDemo: false,
        rating: 0,
        reviewCount: 0,
        keywords,
        createdAt: now,
        updatedAt: now,
      };
      db.products.unshift(product);
      logActivity(
        db,
        "product_created",
        `${vendor.artisanName} listed "${product.title}" (₹${product.price.toLocaleString("en-IN")}).`,
        vendor.artisanName,
      );
      return { product: attachVendor(product, db.vendors), status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ product: result.product }, { status: 201 });
  } catch (error) {
    console.error("[api/products POST]", error);
    return NextResponse.json({ error: "Could not save product." }, { status: 500 });
  }
}
