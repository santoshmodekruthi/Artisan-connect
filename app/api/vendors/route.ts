import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload } from "@/lib/db/security";
import { readDb, toPublicVendor } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = (searchParams.get("q") || "").toLowerCase().trim();
  const state = (searchParams.get("state") || "").toLowerCase().trim();
  const district = (searchParams.get("district") || "").toLowerCase().trim();
  const category = (searchParams.get("category") || "").toLowerCase().trim();
  const location = (searchParams.get("location") || "").toLowerCase().trim();
  const includeAll = searchParams.get("includeAll") === "true";

  const payload = getAuthPayload(request);
  const isAdmin = payload?.role === "admin";

  const db = await readDb();
  const filtered = db.vendors
    .filter((vendor) => {
      if (!(includeAll && isAdmin) && vendor.status !== "approved") return false;
      if (state && state !== "all" && !vendor.state.toLowerCase().includes(state)) return false;
      if (district && district !== "all" && !vendor.district.toLowerCase().includes(district)) return false;
      if (category && category !== "all" && !vendor.category.toLowerCase().includes(category)) return false;
      if (location) {
        const loc = `${vendor.city} ${vendor.district} ${vendor.state}`.toLowerCase();
        if (!loc.includes(location)) return false;
      }
      if (q) {
        const hay = `${vendor.artisanName} ${vendor.shopName} ${vendor.category} ${vendor.city} ${vendor.district} ${vendor.state} ${vendor.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((vendor) => ({
      ...toPublicVendor(vendor, isAdmin && includeAll),
      productCount: db.products.filter((p) => p.vendorId === vendor.id && p.isPublished).length,
    }));

  return NextResponse.json({ vendors: filtered, total: filtered.length });
}
