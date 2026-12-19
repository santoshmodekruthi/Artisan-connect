import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, sanitizeText } from "@/lib/db/security";
import { logActivity, makeId, mutateDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const payload = getAuthPayload(request);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const productId = sanitizeText(body.productId, 80);
  const reason = sanitizeText(body.reason, 120);
  const details = sanitizeText(body.details, 600);

  if (!productId || !reason) {
    return NextResponse.json({ error: "Please select a reason for reporting this product." }, { status: 400 });
  }

  const result = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === productId);
    if (!product) return { error: "Product not found.", status: 404 as const };
    const reporter = payload ? db.users.find((u) => u.id === payload.sub) : null;
    const now = new Date().toISOString();
    const report = {
      id: makeId("rep"),
      productId: product.id,
      productTitle: product.title,
      vendorId: product.vendorId,
      ...(payload ? { reporterId: payload.sub } : {}),
      reporterName: reporter?.fullName || sanitizeText(body.reporterName, 80) || "Marketplace Visitor",
      reason,
      details,
      status: "open" as const,
      createdAt: now,
      updatedAt: now,
    };
    db.reports.unshift(report);
    logActivity(db, "report_created", `Listing "${product.title}" was reported: ${reason}.`, report.reporterName);
    return { report, status: 201 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ report: result.report }, { status: 201 });
}
