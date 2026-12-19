import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, sanitizeText } from "@/lib/db/security";
import { mutateDb } from "@/lib/db/store";
import type { OrderStatus } from "@/lib/db/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_STATUSES: OrderStatus[] = ["placed", "confirmed", "packed", "shipped", "delivered", "cancelled"];

export async function PATCH(request: NextRequest, context: { params: { id: string } }) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const nextStatus = sanitizeText(body.status, 24) as OrderStatus;
  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
  }

  const { id } = context.params;
  try {
    const result = await mutateDb((db) => {
      const order = db.orders.find((o) => o.id === id);
      if (!order) return { error: "Order not found.", status: 404 as const };

      const isAdmin = payload.role === "admin";
      const isOwningVendor =
        payload.role === "vendor" &&
        payload.vendorId &&
        order.items.some((item) => item.vendorId === payload.vendorId);
      const isOwningCustomer = order.customerId === payload.sub && nextStatus === "cancelled" && order.status === "placed";

      if (!isAdmin && !isOwningVendor && !isOwningCustomer) {
        return { error: "Not authorized to update this order.", status: 403 as const };
      }

      order.status = nextStatus;
      order.updatedAt = new Date().toISOString();
      return { order, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ order: result.order });
  } catch (error) {
    console.error("[api/orders/[id] PATCH]", error);
    return NextResponse.json({ error: "Could not update order." }, { status: 500 });
  }
}
