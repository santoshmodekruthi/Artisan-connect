import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload, isSafeImageUrl, isValidMobile, normalizeMobile, sanitizeText, toPublicUser } from "@/lib/db/security";
import { mutateDb, readDb } from "@/lib/db/store";
import type { SupportedLang } from "@/lib/db/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const payload = getAuthPayload(request);
  if (!payload) {
    return NextResponse.json({ user: null, vendor: null }, { status: 401 });
  }
  const db = await readDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    return NextResponse.json({ user: null, vendor: null }, { status: 401 });
  }
  const vendor = user.vendorId ? db.vendors.find((v) => v.id === user.vendorId) || null : null;
  return NextResponse.json({ user: toPublicUser(user), vendor });
}

export async function PATCH(request: NextRequest) {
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

  try {
    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === payload.sub);
      if (!user) return { error: "User not found.", status: 404 as const };

      if (body.fullName !== undefined) {
        const name = sanitizeText(body.fullName, 100);
        if (name.length < 2) return { error: "Full name must be at least 2 characters.", status: 400 as const };
        user.fullName = name;
      }
      if (body.mobile !== undefined) {
        const mob = normalizeMobile(sanitizeText(body.mobile, 20));
        if (!isValidMobile(mob)) return { error: "Please enter a valid mobile number.", status: 400 as const };
        user.mobile = mob;
      }
      if (body.state !== undefined) user.state = sanitizeText(body.state, 80) || user.state;
      if (body.district !== undefined) user.district = sanitizeText(body.district, 80) || user.district;
      if (body.city !== undefined) user.city = sanitizeText(body.city, 100) || user.city;
      if (body.preferredLanguage === "en" || body.preferredLanguage === "te" || body.preferredLanguage === "hi") {
        user.preferredLanguage = body.preferredLanguage as SupportedLang;
      }

      let vendor = user.vendorId ? db.vendors.find((v) => v.id === user.vendorId) || null : null;
      if (vendor && body.vendor && typeof body.vendor === "object") {
        const vBody = body.vendor as Record<string, unknown>;
        if (vBody.artisanName !== undefined) vendor.artisanName = sanitizeText(vBody.artisanName, 100) || vendor.artisanName;
        if (vBody.shopName !== undefined) vendor.shopName = sanitizeText(vBody.shopName, 120) || vendor.shopName;
        if (vBody.description !== undefined) vendor.description = sanitizeText(vBody.description, 600);
        if (vBody.category !== undefined) vendor.category = sanitizeText(vBody.category, 80) || vendor.category;
        if (vBody.fullAddress !== undefined) vendor.fullAddress = sanitizeText(vBody.fullAddress, 300) || vendor.fullAddress;
        if (vBody.state !== undefined) vendor.state = sanitizeText(vBody.state, 80) || vendor.state;
        if (vBody.district !== undefined) vendor.district = sanitizeText(vBody.district, 80) || vendor.district;
        if (vBody.city !== undefined) vendor.city = sanitizeText(vBody.city, 100) || vendor.city;
        if (vBody.mobile !== undefined) {
          const mob = normalizeMobile(sanitizeText(vBody.mobile, 20));
          if (isValidMobile(mob)) vendor.mobile = mob;
        }
        if (typeof vBody.consentPublicPhone === "boolean") vendor.consentPublicPhone = vBody.consentPublicPhone;
        if (vBody.yearsOfExperience !== undefined) {
          vendor.yearsOfExperience = Math.max(0, Math.min(80, Number(vBody.yearsOfExperience) || 0));
        }
        if (typeof vBody.profilePhoto === "string" && isSafeImageUrl(vBody.profilePhoto)) {
          vendor.profilePhoto = vBody.profilePhoto.trim();
        }
        vendor.updatedAt = new Date().toISOString();
      }

      return { user: toPublicUser(user), vendor, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ user: result.user, vendor: result.vendor });
  } catch (error) {
    console.error("[api/auth/me PATCH]", error);
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
