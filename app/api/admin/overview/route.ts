import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, sanitizeText, toPublicUser } from "@/lib/db/security";
import { attachVendor, getDbMode, logActivity, mutateDb, readDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const db = await readDb();
  const customers = db.users.filter((u) => u.role === "customer").map(toPublicUser);
  const vendors = db.vendors.map((v) => ({
    ...v,
    productCount: db.products.filter((p) => p.vendorId === v.id).length,
  }));
  const products = db.products.map((p) => attachVendor(p, db.vendors)).filter(Boolean);

  return NextResponse.json({
    stats: {
      totalCustomers: customers.length,
      totalVendors: vendors.length,
      pendingVendors: vendors.filter((v) => v.status === "pending").length,
      totalProducts: db.products.length,
      totalOrders: db.orders.length,
      totalRevenue: db.orders.filter((o) => o.status !== "cancelled").reduce((acc, o) => acc + o.totalAmount, 0),
      openReports: db.reports.filter((r) => r.status === "open").length,
    },
    customers,
    vendors,
    products,
    orders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    reports: [...db.reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    activity: db.activity.slice(0, 30),
    dbMode: getDbMode(),
  });
}

export async function PATCH(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const action = sanitizeText(body.action, 40);
  const targetId = sanitizeText(body.id, 80);

  const result = await mutateDb((db) => {
    if (action === "approve_vendor" || action === "reject_vendor") {
      const vendor = db.vendors.find((v) => v.id === targetId);
      if (!vendor) return { error: "Vendor not found.", status: 404 as const };
      vendor.status = action === "approve_vendor" ? "approved" : "rejected";
      vendor.updatedAt = new Date().toISOString();
      logActivity(
        db,
        action === "approve_vendor" ? "vendor_approved" : "vendor_rejected",
        `Admin ${action === "approve_vendor" ? "approved" : "rejected"} vendor "${vendor.shopName}".`,
        "Admin",
      );
      return { ok: true, vendor, status: 200 as const };
    }

    if (action === "remove_product") {
      const idx = db.products.findIndex((p) => p.id === targetId);
      if (idx === -1) return { error: "Product not found.", status: 404 as const };
      const [removed] = db.products.splice(idx, 1);
      db.wishlists = db.wishlists.filter((w) => w.productId !== targetId);
      db.reports.forEach((r) => {
        if (r.productId === targetId && r.status === "open") {
          r.status = "removed";
          r.updatedAt = new Date().toISOString();
        }
      });
      logActivity(db, "product_removed", `Admin removed listing "${removed.title}".`, "Admin");
      return { ok: true, status: 200 as const };
    }

    if (action === "toggle_product_visibility") {
      const product = db.products.find((p) => p.id === targetId);
      if (!product) return { error: "Product not found.", status: 404 as const };
      product.isPublished = !product.isPublished;
      product.updatedAt = new Date().toISOString();
      return { ok: true, product, status: 200 as const };
    }

    if (action === "resolve_report" || action === "dismiss_report") {
      const report = db.reports.find((r) => r.id === targetId);
      if (!report) return { error: "Report not found.", status: 404 as const };
      report.status = action === "dismiss_report" ? "dismissed" : "reviewed";
      report.updatedAt = new Date().toISOString();
      return { ok: true, report, status: 200 as const };
    }

    if (action === "remove_customer") {
      const idx = db.users.findIndex((u) => u.id === targetId && u.role === "customer");
      if (idx === -1) return { error: "Customer not found.", status: 404 as const };
      db.users.splice(idx, 1);
      return { ok: true, status: 200 as const };
    }

    return { error: "Unknown admin action.", status: 400 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(result);
}
