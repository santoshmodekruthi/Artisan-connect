import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, isValidMobile, normalizeMobile, sanitizeText } from "@/lib/db/security";
import { logActivity, makeId, mutateDb, readDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const db = await readDb();
  let enquiries = db.enquiries;
  if (payload.role === "vendor" && payload.vendorId) {
    enquiries = db.enquiries.filter((e) => e.vendorId === payload.vendorId);
  } else if (payload.role === "customer") {
    enquiries = db.enquiries.filter((e) => e.customerId === payload.sub);
  }
  return NextResponse.json({ enquiries: [...enquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
}

export async function POST(request: NextRequest) {
  const payload = getAuthPayload(request);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const vendorId = sanitizeText(body.vendorId, 80);
  const productId = sanitizeText(body.productId, 80);
  const customerName = sanitizeText(body.customerName, 100);
  const customerMobile = normalizeMobile(sanitizeText(body.customerMobile, 20));
  const message = sanitizeText(body.message, 800);

  if (!vendorId) return NextResponse.json({ error: "Missing vendorId." }, { status: 400 });
  if (customerName.length < 2) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!isValidMobile(customerMobile)) return NextResponse.json({ error: "Please enter a valid mobile number." }, { status: 400 });
  if (message.length < 5) return NextResponse.json({ error: "Please enter your enquiry message." }, { status: 400 });

  const result = await mutateDb((db) => {
    const vendor = db.vendors.find((v) => v.id === vendorId);
    if (!vendor) return { error: "Artisan vendor not found.", status: 404 as const };
    const product = productId ? db.products.find((p) => p.id === productId) : undefined;
    const now = new Date().toISOString();
    const enquiry = {
      id: makeId("enq"),
      vendorId,
      ...(product ? { productId: product.id, productTitle: product.title } : {}),
      ...(payload ? { customerId: payload.sub } : {}),
      customerName,
      customerMobile,
      message,
      status: "new" as const,
      createdAt: now,
      updatedAt: now,
    };
    db.enquiries.unshift(enquiry);
    logActivity(db, "enquiry_created", `${customerName} sent an enquiry to ${vendor.artisanName}.`, customerName);
    return { enquiry, status: 201 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ enquiry: result.enquiry }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload || (payload.role !== "vendor" && payload.role !== "admin")) {
    return NextResponse.json({ error: "Vendor or admin access required." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const id = sanitizeText(body.id, 80);
  const reply = sanitizeText(body.reply, 800);
  const status = body.status === "closed" ? "closed" : "replied";

  const result = await mutateDb((db) => {
    const enquiry = db.enquiries.find((e) => e.id === id);
    if (!enquiry) return { error: "Enquiry not found.", status: 404 as const };
    if (payload.role !== "admin" && enquiry.vendorId !== payload.vendorId) {
      return { error: "Not authorized to update this enquiry.", status: 403 as const };
    }
    if (reply) enquiry.reply = reply;
    enquiry.status = status;
    enquiry.updatedAt = new Date().toISOString();
    return { enquiry, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ enquiry: result.enquiry });
}
