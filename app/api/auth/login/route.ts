import { NextRequest, NextResponse } from "next/server";
import { isValidEmail, sanitizeText, setAuthCookie, signJwt, toPublicUser, verifyPassword } from "@/lib/db/security";
import { readDb } from "@/lib/db/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const email = sanitizeText(body.email, 160).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const expectedRole = sanitizeText(body.expectedRole, 20);

  if (!isValidEmail(email) || !password) {
    return NextResponse.json({ error: "Please enter both a valid email and password." }, { status: 400 });
  }

  try {
    const db = await readDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (expectedRole && ["customer", "vendor", "admin"].includes(expectedRole) && user.role !== expectedRole) {
      return NextResponse.json(
        { error: `This account is registered as a ${user.role}. Please use the ${user.role} login tab.` },
        { status: 403 },
      );
    }

    const vendor = user.vendorId ? db.vendors.find((v) => v.id === user.vendorId) || null : null;
    const token = signJwt(user);
    const response = NextResponse.json({ user: toPublicUser(user), vendor, token });
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    console.error("[api/auth/login]", error);
    return NextResponse.json({ error: "Login failed due to a server error." }, { status: 500 });
  }
}
