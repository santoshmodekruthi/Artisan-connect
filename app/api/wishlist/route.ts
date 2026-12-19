import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, sanitizeText } from "@/lib/db/security";
import { attachVendor, makeId, mutateDb, readDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const db = await readDb();
  const entries = db.wishlists.filter((w) => w.customerId === payload.sub);
  const items = entries
    .map((entry) => {
      const product = db.products.find((p) => p.id === entry.productId);
      return product ? attachVendor(product, db.vendors) : null;
    })
    .filter(Boolean);
  return NextResponse.json({ productIds: entries.map((w) => w.productId), items });
}

export async function POST(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Please log in to save items to your wishlist." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  const productId = sanitizeText(body.productId, 80);
  if (!productId) {
    return NextResponse.json({ error: "Missing productId." }, { status: 400 });
  }

  const result = await mutateDb((db) => {
    const existsProduct = db.products.some((p) => p.id === productId);
    if (!existsProduct) return { error: "Product not found.", status: 404 as const };

    const idx = db.wishlists.findIndex((w) => w.customerId === payload.sub && w.productId === productId);
    let saved = false;
    if (idx >= 0) {
      db.wishlists.splice(idx, 1);
      saved = false;
    } else {
      db.wishlists.push({
        id: makeId("wl"),
        customerId: payload.sub,
        productId,
        createdAt: new Date().toISOString(),
      });
      saved = true;
    }
    const productIds = db.wishlists.filter((w) => w.customerId === payload.sub).map((w) => w.productId);
    return { saved, productIds, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ saved: result.saved, productIds: result.productIds });
}
