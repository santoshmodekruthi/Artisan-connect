import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, isValidMobile, normalizeMobile, sanitizeText } from "@/lib/db/security";
import { logActivity, makeId, mutateDb, readDb } from "@/lib/db/store";
import type { OrderItem, OrderRecord } from "@/lib/db/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const db = await readDb();
  let orders: OrderRecord[];
  if (payload.role === "admin") {
    orders = db.orders;
  } else if (payload.role === "vendor" && payload.vendorId) {
    orders = db.orders.filter((o) => o.items.some((item) => item.vendorId === payload.vendorId));
  } else {
    orders = db.orders.filter((o) => o.customerId === payload.sub);
  }
  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ orders: sorted });
}

export async function POST(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Please log in to place an order." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const customerName = sanitizeText(body.customerName, 100);
  const customerMobile = normalizeMobile(sanitizeText(body.customerMobile, 20));
  const customerAddress = sanitizeText(body.customerAddress, 400);
  const paymentMethod = body.paymentMethod === "DEMO_UPI" ? "DEMO_UPI" : "COD";
  const notes = sanitizeText(body.notes, 300);
  const rawItems = Array.isArray(body.items) ? body.items : [];

  if (customerName.length < 2) {
    return NextResponse.json({ error: "Please enter recipient full name." }, { status: 400 });
  }
  if (!isValidMobile(customerMobile)) {
    return NextResponse.json({ error: "Please enter a valid 10-digit mobile number." }, { status: 400 });
  }
  if (customerAddress.length < 8) {
    return NextResponse.json({ error: "Please enter a complete delivery address." }, { status: 400 });
  }
  if (rawItems.length === 0) {
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  }

  try {
    const result = await mutateDb((db) => {
      const items: OrderItem[] = [];
      let totalAmount = 0;

      for (const raw of rawItems) {
        const entry = raw as Record<string, unknown>;
        const productId = sanitizeText(entry.productId, 80);
        const qty = Math.max(1, Math.min(50, Math.floor(Number(entry.quantity) || 1)));
        const product = db.products.find((p) => p.id === productId);
        if (!product || !product.isPublished) {
          return { error: `Product not found or unavailable.`, status: 400 as const };
        }
        if (!product.available || product.stock < qty) {
          return {
            error: `Only ${product.stock} left in stock for "${product.title}".`,
            status: 400 as const,
          };
        }
        product.stock = Math.max(0, product.stock - qty);
        if (product.stock === 0) product.available = false;
        product.updatedAt = new Date().toISOString();

        items.push({
          productId: product.id,
          vendorId: product.vendorId,
          title: product.title,
          image: product.images[0] || "",
          price: product.price,
          quantity: qty,
        });
        totalAmount += product.price * qty;
      }

      const now = new Date().toISOString();
      const order: OrderRecord = {
        id: makeId("ORD").toUpperCase(),
        customerId: payload.sub,
        customerName,
        customerMobile,
        customerAddress,
        items,
        totalAmount,
        status: "placed",
        paymentMethod,
        paymentStatus: paymentMethod === "DEMO_UPI" ? "demo_paid" : "pending",
        ...(notes ? { notes } : {}),
        createdAt: now,
        updatedAt: now,
      };
      db.orders.unshift(order);
      logActivity(
        db,
        "order_placed",
        `${customerName} placed order ${order.id} (₹${totalAmount.toLocaleString("en-IN")}).`,
        customerName,
      );
      return { order, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ order: result.order }, { status: 201 });
  } catch (error) {
    console.error("[api/orders POST]", error);
    return NextResponse.json({ error: "Could not place order." }, { status: 500 });
  }
}
