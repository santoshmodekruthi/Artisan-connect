import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload } from "@/lib/db/security";
import { attachVendor, readDb, toPublicVendor } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: { id: string } }) {
  const { id } = context.params;
  const payload = getAuthPayload(request);
  const db = await readDb();
  const vendor = db.vendors.find((v) => v.id === id);
  if (!vendor) {
    return NextResponse.json({ error: "Artisan vendor not found." }, { status: 404 });
  }
  const canSeePrivate = payload?.role === "admin" || payload?.vendorId === vendor.id;
  const products = db.products
    .filter((p) => p.vendorId === vendor.id && (canSeePrivate || p.isPublished))
    .map((p) => attachVendor(p, db.vendors))
    .filter(Boolean);
  const reviews = db.reviews
    .filter((r) => r.vendorId === vendor.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    vendor: toPublicVendor(vendor, canSeePrivate),
    products,
    reviews,
  });
}
