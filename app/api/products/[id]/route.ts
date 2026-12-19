import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, isSafeImageUrl, normalizeMobile, sanitizeText, slugify } from "@/lib/db/security";
import { attachVendor, logActivity, mutateDb, readDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: { id: string } }) {
  const { id } = context.params;
  const db = await readDb();
  const product = db.products.find((p) => p.id === id);
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }
  const enriched = attachVendor(product, db.vendors);
  const reviews = db.reviews
    .filter((r) => r.productId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const similar = db.products
    .filter((p) => p.id !== id && p.isPublished && p.categorySlug === product.categorySlug)
    .slice(0, 4)
    .map((p) => attachVendor(p, db.vendors))
    .filter(Boolean);
  return NextResponse.json({ product: enriched, reviews, similar });
}

export async function PATCH(request: NextRequest, context: { params: { id: string } }) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { id } = context.params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    const result = await mutateDb((db) => {
      const product = db.products.find((p) => p.id === id);
      if (!product) return { error: "Product not found.", status: 404 as const };
      if (payload.role !== "admin" && product.vendorId !== payload.vendorId) {
        return { error: "You do not have permission to edit this product.", status: 403 as const };
      }

      if (body.title !== undefined) {
        const title = sanitizeText(body.title, 140);
        if (title.length < 3) return { error: "Product name must be at least 3 characters.", status: 400 as const };
        product.title = title;
      }
      if (body.description !== undefined) product.description = sanitizeText(body.description, 1500);
      if (body.category !== undefined) {
        const catName = sanitizeText(body.category, 80);
        const matched = db.categories.find((c) => c.slug === catName || c.name.toLowerCase() === catName.toLowerCase());
        product.category = matched?.name || catName;
        product.categorySlug = matched?.slug || slugify(catName);
      }
      if (body.price !== undefined) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price <= 0) return { error: "Price must be greater than 0.", status: 400 as const };
        product.price = Math.round(price);
      }
      if (body.compareAtPrice !== undefined) {
        const cmp = Number(body.compareAtPrice);
        product.compareAtPrice = cmp > product.price ? Math.round(cmp) : undefined;
      }
      if (body.stock !== undefined) {
        product.stock = Math.max(0, Math.floor(Number(body.stock) || 0));
      }
      if (body.state !== undefined) product.state = sanitizeText(body.state, 80) || product.state;
      if (body.district !== undefined) product.district = sanitizeText(body.district, 80) || product.district;
      if (body.city !== undefined) product.city = sanitizeText(body.city, 100) || product.city;
      if (body.contactNumber !== undefined) product.contactNumber = normalizeMobile(sanitizeText(body.contactNumber, 20));
      if (typeof body.consentPublicPhone === "boolean") product.consentPublicPhone = body.consentPublicPhone;
      if (typeof body.available === "boolean") product.available = body.available;
      if (typeof body.isPublished === "boolean") product.isPublished = body.isPublished;
      if (body.heritageStory !== undefined) product.heritageStory = sanitizeText(body.heritageStory, 1000);
      if (body.dimensions !== undefined) product.dimensions = sanitizeText(body.dimensions, 80);
      if (body.weight !== undefined) product.weight = sanitizeText(body.weight, 60);
      if (Array.isArray(body.images)) {
        const safe = body.images.map((u) => sanitizeText(u, 500)).filter((u) => isSafeImageUrl(u)).slice(0, 6);
        if (safe.length > 0) product.images = safe;
      }
      if (Array.isArray(body.materials)) {
        product.materials = body.materials.map((m) => sanitizeText(m, 60)).filter(Boolean).slice(0, 10);
      }
      product.updatedAt = new Date().toISOString();

      return { product: attachVendor(product, db.vendors), status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ product: result.product });
  } catch (error) {
    console.error("[api/products/[id] PATCH]", error);
    return NextResponse.json({ error: "Could not update product." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: { id: string } }) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const { id } = context.params;

  try {
    const result = await mutateDb((db) => {
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) return { error: "Product not found.", status: 404 as const };
      const product = db.products[idx];
      if (payload.role !== "admin" && product.vendorId !== payload.vendorId) {
        return { error: "You do not have permission to delete this product.", status: 403 as const };
      }
      db.products.splice(idx, 1);
      db.wishlists = db.wishlists.filter((w) => w.productId !== id);
      logActivity(
        db,
        "product_removed",
        `${payload.role === "admin" ? "Admin" : "Vendor"} removed "${product.title}".`,
        payload.email,
      );
      return { deletedId: id, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ ok: true, id: result.deletedId });
  } catch (error) {
    console.error("[api/products/[id] DELETE]", error);
    return NextResponse.json({ error: "Could not delete product." }, { status: 500 });
  }
}
