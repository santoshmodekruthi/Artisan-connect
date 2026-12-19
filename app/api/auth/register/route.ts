import { NextRequest, NextResponse } from "next/server";
import {
  hashPassword,
  isSafeImageUrl,
  isValidEmail,
  isValidMobile,
  normalizeMobile,
  sanitizeText,
  setAuthCookie,
  signJwt,
  toPublicUser,
} from "@/lib/db/security";
import { logActivity, makeId, mutateDb } from "@/lib/db/store";
import type { SupportedLang, UserRecord, VendorRecord } from "@/lib/db/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const accountType = body.role === "vendor" ? "vendor" : "customer";
  const fullName = sanitizeText(body.fullName || body.name, 100);
  const email = sanitizeText(body.email, 160).toLowerCase();
  const mobile = normalizeMobile(sanitizeText(body.mobile, 20));
  const password = typeof body.password === "string" ? body.password : "";
  const state = sanitizeText(body.state, 80);
  const district = sanitizeText(body.district, 80);
  const city = sanitizeText(body.city || body.village, 100);
  const langRaw = sanitizeText(body.preferredLanguage || body.language, 5);
  const preferredLanguage: SupportedLang = langRaw === "te" || langRaw === "hi" ? langRaw : "en";

  if (fullName.length < 2) {
    return NextResponse.json({ error: "Please enter your full name (at least 2 characters)." }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (!isValidMobile(mobile)) {
    return NextResponse.json({ error: "Please enter a valid 10-digit mobile number." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters long." }, { status: 400 });
  }
  if (!state || !district || !city) {
    return NextResponse.json({ error: "Please provide your State, District, and City/Village." }, { status: 400 });
  }

  // Vendor-specific validations
  const shopName = sanitizeText(body.shopName, 120);
  const fullAddress = sanitizeText(body.fullAddress, 300);
  const category = sanitizeText(body.category, 80);
  const description = sanitizeText(body.description, 600);
  const rawPhoto = sanitizeText(body.profilePhoto, 400);
  const profilePhoto = rawPhoto && isSafeImageUrl(rawPhoto) ? rawPhoto : "/images/artisans/a1-1.webp";
  const yearsOfExperience = Math.max(0, Math.min(80, Number(body.yearsOfExperience) || 0));
  const consentPublicPhone = Boolean(body.consentPublicPhone);

  if (accountType === "vendor") {
    if (shopName.length < 2) {
      return NextResponse.json({ error: "Please enter your business or shop name." }, { status: 400 });
    }
    if (!category) {
      return NextResponse.json({ error: "Please select your artisan craft category." }, { status: 400 });
    }
    if (fullAddress.length < 5) {
      return NextResponse.json({ error: "Please enter your full workshop or shop address." }, { status: 400 });
    }
  }

  try {
    const result = await mutateDb((db) => {
      const existing = db.users.find((u) => u.email.toLowerCase() === email);
      if (existing) {
        return { error: "An account with this email already exists. Please log in instead.", status: 409 as const };
      }
      const existingPhone = db.users.find((u) => u.mobile.replace(/\D/g, "") === mobile.replace(/\D/g, ""));
      if (existingPhone) {
        return { error: "An account with this mobile number already exists.", status: 409 as const };
      }

      const now = new Date().toISOString();
      const userId = makeId("u");
      const vendorId = accountType === "vendor" ? makeId("v") : undefined;

      const user: UserRecord = {
        id: userId,
        role: accountType,
        fullName,
        email,
        mobile,
        passwordHash: hashPassword(password),
        state,
        district,
        city,
        preferredLanguage,
        ...(vendorId ? { vendorId } : {}),
        createdAt: now,
      };
      db.users.push(user);

      let vendor: VendorRecord | null = null;
      if (vendorId) {
        vendor = {
          id: vendorId,
          userId,
          artisanName: fullName,
          shopName,
          email,
          mobile,
          consentPublicPhone,
          state,
          district,
          city,
          fullAddress,
          category,
          description: description || `${fullName} creates handmade ${category.toLowerCase()} in ${city}, ${state}.`,
          profilePhoto,
          yearsOfExperience,
          status: "pending",
          isDemo: false,
          rating: 0,
          reviewCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        db.vendors.push(vendor);
        logActivity(db, "vendor_registered", `${fullName} (${shopName}) registered as an artisan from ${city}, ${state}.`, fullName);
      } else {
        logActivity(db, "user_registered", `${fullName} joined as a customer from ${city}, ${state}.`, fullName);
      }

      return { user, vendor, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const token = signJwt(result.user);
    const response = NextResponse.json(
      {
        user: toPublicUser(result.user),
        vendor: result.vendor,
        token,
        message:
          accountType === "vendor"
            ? "Vendor account created! Your shop is pending admin verification, and you can already start adding products."
            : "Customer account created successfully!",
      },
      { status: 201 },
    );
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    console.error("[api/auth/register]", error);
    return NextResponse.json({ error: "Registration failed due to a server error." }, { status: 500 });
  }
}
