import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, sanitizeText } from "@/lib/db/security";
import { makeId, mutateDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Please log in to leave a review." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const productId = sanitizeText(body.productId, 80);
  const rating = Math.round(Number(body.rating));
  const comment = sanitizeText(body.comment, 600);

  if (!productId || !Number.isFinite(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "Please select a rating between 1 and 5 stars." }, { status: 400 });
  }
  if (comment.length < 3) {
    return NextResponse.json({ error: "Please write a short review comment." }, { status: 400 });
  }

  const result = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === productId);
    if (!product) return { error: "Product not found.", status: 404 as const };
    const user = db.users.find((u) => u.id === payload.sub);

    const review = {
      id: makeId("rev"),
      productId: product.id,
      vendorId: product.vendorId,
      customerId: payload.sub,
      customerName: user?.fullName || "Customer",
      rating,
      comment,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);

    const productReviews = db.reviews.filter((r) => r.productId === product.id);
    product.reviewCount = productReviews.length;
    product.rating = Number((productReviews.reduce((acc, r) => acc + r.rating, 0) / productReviews.length).toFixed(1));

    const vendor = db.vendors.find((v) => v.id === product.vendorId);
    if (vendor) {
      const vendorReviews = db.reviews.filter((r) => r.vendorId === vendor.id);
      vendor.reviewCount = vendorReviews.length;
      vendor.rating = Number((vendorReviews.reduce((acc, r) => acc + r.rating, 0) / vendorReviews.length).toFixed(1));
    }

    return { review, productRating: product.rating, reviewCount: product.reviewCount, status: 201 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result, { status: 201 });
}
