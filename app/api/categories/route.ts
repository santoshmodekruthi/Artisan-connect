import { NextResponse } from "next/server";
import { getDbMode, readDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const db = await readDb();
  const categories = db.categories.map((cat) => ({
    ...cat,
    count: db.products.filter((p) => p.isPublished && p.categorySlug === cat.slug).length,
  }));
  const states = Array.from(new Set(db.products.filter((p) => p.isPublished).map((p) => p.state))).sort();
  const districts = Array.from(new Set(db.products.filter((p) => p.isPublished).map((p) => p.district))).sort();
  return NextResponse.json({
    categories,
    states,
    districts,
    stats: {
      products: db.products.filter((p) => p.isPublished).length,
      vendors: db.vendors.filter((v) => v.status === "approved").length,
      states: states.length,
    },
    dbMode: getDbMode(),
  });
}
