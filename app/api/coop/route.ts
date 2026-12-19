import { NextRequest, NextResponse } from "next/server";
import { randomUUID, scryptSync, timingSafeEqual, createHmac, randomBytes } from "crypto";
import fs from "fs";
import path from "path";

type Role = "customer" | "worker" | "admin";

const DB_PATH = process.env.COOP_DATA_PATH ? path.resolve(process.env.COOP_DATA_PATH) : path.join(process.cwd(), "data", "coop-db.json");
const SECRET = process.env.COOP_SECRET || "development-demo-secret-change-me";
const missingProductionSecret = process.env.NODE_ENV === "production" && !process.env.COOP_SECRET;

function readDb(): any {
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch (caught) {
    if ((caught as NodeJS.ErrnoException).code !== "ENOENT") throw caught;
    if (process.env.NODE_ENV === "production") throw new Error("Production database has not been initialized.");
    const db = seedDb();
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    return db;
  }
}

function workerView(worker: any, includePrivate: boolean) {
  if (includePrivate) return worker;
  const { phone, docs, membershipId, ...publicProfile } = worker;
  return publicProfile;
}

function saveDb(db: any) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH + ".tmp", JSON.stringify(db, null, 2));
  fs.renameSync(DB_PATH + ".tmp", DB_PATH);
}

function hashPassword(password: string) {
  const salt = randomBytes(8).toString("hex");
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function checkPassword(password: string, stored: string) {
  const [salt, digest] = stored.split(":");
  return timingSafeEqual(Buffer.from(digest, "hex"), scryptSync(password, salt, 32));
}

function sign(id: string) {
  const payload = Buffer.from(JSON.stringify({ id, exp: Date.now() + 604800000 })).toString("base64url");
  const signature = createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function verify(token: string) {
  try {
    const [payload, signature] = token.split(".");
    const supplied = Buffer.from(signature || "", "base64url");
    const expected = createHmac("sha256", SECRET).update(payload).digest();
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.exp > Date.now() ? data.id : null;
  } catch {
    return null;
  }
}

function seedDb() {
  const coops = [
    "Hyderabad Skilled Workers Cooperative",
    "Telangana Builders Labour Cooperative",
    "Secunderabad Community Care Cooperative",
  ];
  const services = ["Electrician", "Plumber", "Carpenter", "Painter", "Construction", "Mechanic", "Caregiver", "Housekeeping", "Appliance Repair"];
  const areas = ["Gachibowli", "Madhapur", "Kukatpally", "Secunderabad", "Uppal", "Banjara Hills", "Jubilee Hills", "LB Nagar"];
  const names = [
    "Ravi Kumar", "Suresh Reddy", "Imran Sheikh", "Lakshmi Devi", "Venkat Rao", "Anitha Goud",
    "Mohd Rafi", "Prasad Varma", "Kiran Babu", "Meena Chowdary", "Rahul Naidu", "Saleem Khan",
    "Padma Rani", "Arun Das", "Naveen Yadav",
  ];
  const password = hashPassword("demo");
  const workers = names.map((name, i) => ({
    id: `w${i + 1}`,
    name,
    skill: services[i % services.length],
    coop: coops[i % coops.length],
    area: areas[i % areas.length],
    lat: 17.38 + (i % 5) * 0.018,
    lng: 78.45 + (i % 7) * 0.018,
    rate: 220 + (i % 6) * 45,
    rating: i === 8 ? 0 : Number((4.2 + (i % 7) * 0.1).toFixed(1)),
    jobs: i === 8 ? 0 : 42 + i * 7,
    experience: 2 + (i % 10),
    available: i !== 8,
    status: i >= 12 ? "pending" : "verified",
    bio: "Cooperative member with verified field experience.",
    phone: `+91 90000 ${1000 + i}`,
  }));
  const users: any[] = [
    { id: "customer-demo", role: "customer", name: "Anil Kumar", email: "customer@demo", password },
    { id: "worker-demo", role: "worker", name: "Ravi Kumar", email: "worker@demo", password, workerId: "w1" },
    { id: "admin-demo", role: "admin", name: "Cooperative Admin", email: "admin@demo", password },
  ];
  const bookings = [
    { id: "B1", customerId: "customer-demo", workerId: "w1", skill: "Electrician", area: "Gachibowli", type: "scheduled", status: "completed", amount: 700, date: "2026-12-12T10:00", note: "Fan installation", emergency: false, history: [{ status: "completed", at: "2026-12-12T12:30" }], paid: true },
    { id: "B2", customerId: "customer-demo", workerId: "w3", skill: "Plumber", area: "Madhapur", type: "emergency", status: "accepted", amount: 510, date: "2026-12-19T09:30", note: "Urgent pipe leak", emergency: true, history: [{ status: "requested", at: "2026-12-19T09:30" }, { status: "accepted", at: "2026-12-19T09:42" }], paid: false },
  ];
  const cfg = { welfare: 5, insurance: 2, emergencySurcharge: 50, minWage: 250 };
  const payments = [{ id: "TXN-DEMO-001", bookingId: "B1", workerId: "w1", gross: 700, welfare: 35, insurance: 14, net: 651, method: "UPI", status: "DEMO PAID", createdAt: "2026-12-12T13:00" }];
  return { cfg, coops, services, areas, workers, users, bookings, payments, reviews: [], nextUser: 100 };
}

function publicUser(user: any) {
  const { password, ...safe } = user;
  return safe;
}

function currentUser(request: NextRequest, db: any) {
  const auth = request.headers.get("authorization") || "";
  const id = verify(auth.replace(/^Bearer\s+/i, "") || request.cookies.get("coop_session")?.value || "");
  return db.users.find((user: any) => user.id === id) || null;
}

function sessionResponse(payload: Record<string, unknown>, id: string) {
  const response = NextResponse.json(payload);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.headers.set("Set-Cookie", `coop_session=${sign(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${secure}`);
  return response;
}

function error(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest) {
  const db = readDb();
  db.reviews ||= [];
  const user = currentUser(request, db);
  if (!user) {
    return NextResponse.json({
      cfg: db.cfg, coops: db.coops, services: db.services, areas: db.areas,
      workers: db.workers.filter((worker: any) => worker.status === "verified" && worker.available).map((worker: any) => workerView(worker, false)),
      me: null,
    });
  }
  let bookings = db.bookings;
  let payments = db.payments;
  let workers = db.workers;
  let reviews = db.reviews;
  if (user.role === "customer") {
    bookings = bookings.filter((booking: any) => booking.customerId === user.id);
    payments = payments.filter((payment: any) => bookings.some((booking: any) => booking.id === payment.bookingId));
    reviews = reviews.filter((review: any) => review.customerId === user.id);
    workers = workers.filter((worker: any) => worker.status === "verified" && worker.available).map((worker: any) => workerView(worker, false));
  } else if (user.role === "worker") {
    bookings = bookings.filter((booking: any) => booking.workerId === user.workerId);
    payments = payments.filter((payment: any) => payment.workerId === user.workerId);
    reviews = reviews.filter((review: any) => review.workerId === user.workerId);
    workers = workers.filter((worker: any) => worker.id === user.workerId);
  }
  return NextResponse.json({
    cfg: db.cfg, coops: db.coops, services: db.services, areas: db.areas,
    workers: user.role === "admin" ? workers : workers.map((worker: any) => workerView(worker, user.role === "worker")),
    bookings, payments, reviews, users: user.role === "admin" ? db.users.map(publicUser) : [publicUser(user)],
    me: publicUser(user),
  });
}

export async function POST(request: NextRequest) {
  if (missingProductionSecret) return error("COOP_SECRET must be configured before production authentication is enabled", 503);
  const db = readDb();
  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return error("Request body must be valid JSON");
  }
  const action = body.action;

  if (action === "login") {
    if (String(body.password || "").length > 128) return error("Password is too long");
    const user = db.users.find((item: any) => item.email.toLowerCase() === String(body.email || "").toLowerCase());
    if (!user || !checkPassword(String(body.password || ""), user.password)) return error("Wrong email or password", 401);
    return sessionResponse({ user: publicUser(user) }, user.id);
  }

  if (action === "register") {
    const role = body.role as Role;
    if (!["customer", "worker"].includes(role)) return error("Invalid role");
    if (!String(body.name || "").trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email || "")) || String(body.password || "").length < 6 || String(body.password).length > 128) return error("Name, valid email and a password of 6-128 characters are required");
    if (db.users.some((item: any) => item.email.toLowerCase() === String(body.email).toLowerCase())) return error("Email already used", 409);
    const id = `${role}-${db.nextUser++}`;
    const user: any = { id, role, name: String(body.name).trim().slice(0, 60), email: String(body.email).trim().toLowerCase().slice(0, 120), password: hashPassword(String(body.password)) };
    if (role === "worker") {
      if (!db.services.includes(body.skill) || !db.coops.includes(body.coop)) return error("Choose a valid skill and cooperative");
      if (!String(body.area || "").trim()) return error("Service area is required");
      if (!String(body.membershipId || "").trim()) return error("Cooperative membership ID is required");
      const rate = Number(body.rate);
      const experience = Number(body.experience);
      if (!Number.isFinite(rate) || rate < 1 || rate > 5000) return error("Hourly rate must be between 1 and 5000");
      if (!Number.isFinite(experience) || experience < 0 || experience > 60) return error("Experience must be between 0 and 60 years");
      const workerId = `w${db.workers.length + 1}`;
      user.workerId = workerId;
      db.workers.push({
        id: workerId, name: user.name, skill: body.skill || "Electrician", coop: body.coop || db.coops[0],
        area: String(body.area).trim().slice(0, 80), lat: 17.4, lng: 78.47, rate,
        rating: 0, jobs: 0, experience, available: false, status: "pending",
        bio: "", phone: String(body.phone || "").slice(0, 30), membershipId: String(body.membershipId || "").slice(0, 80),
        docs: Array.isArray(body.docs) ? body.docs.slice(0, 5).map((doc: unknown) => String(doc).slice(0, 80)) : [],
      });
    }
    db.users.push(user);
    saveDb(db);
    return sessionResponse({ user: publicUser(user) }, id);
  }

  if (action === "logout") {
    const response = NextResponse.json({ ok: true });
    response.headers.set("Set-Cookie", "coop_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    return response;
  }

  const user = currentUser(request, db);
  if (!user) return error("Please log in", 401);

  if (action === "book") {
    if (user.role !== "customer") return error("Only customers can book", 403);
    const worker = db.workers.find((item: any) => item.id === body.workerId);
    if (!worker || worker.status !== "verified" || !worker.available) return error("Worker is not available", 404);
    const hours = Number(body.hours);
    if (!Number.isFinite(hours) || hours < 0.5 || hours > 12) return error("Hours must be between 0.5 and 12");
    const emergency = Boolean(body.emergency);
    const requestedDate = emergency ? new Date() : new Date(String(body.date || ""));
    if (!emergency && (!body.date || Number.isNaN(requestedDate.getTime()) || requestedDate.getTime() < Date.now())) return error("Choose a valid future date and time");
    const amount = worker.rate * hours * (emergency ? 1 + db.cfg.emergencySurcharge / 100 : 1);
    const booking = {
      id: `B${db.bookings.length + 1}-${randomUUID().slice(0, 5).toUpperCase()}`,
      customerId: user.id, workerId: worker.id, skill: worker.skill, area: body.area || worker.area,
      type: emergency ? "emergency" : "scheduled", status: "pending", amount,
      date: requestedDate.toISOString().slice(0, 16), note: String(body.note || "").slice(0, 300),
      emergency, history: [{ status: "pending", at: new Date().toISOString() }], paid: false,
    };
    db.bookings.unshift(booking);
    saveDb(db);
    return NextResponse.json({ booking });
  }

  if (action === "status") {
    if (user.role !== "worker") return error("Only workers can update jobs", 403);
    const booking = db.bookings.find((item: any) => item.id === body.bookingId && item.workerId === user.workerId);
    if (!booking) return error("Booking not found", 404);
    const next: Record<string, string[]> = {
      pending: ["accepted", "rejected"],
      accepted: ["assigned"],
      assigned: ["in_progress"],
      in_progress: ["completed"],
    };
    if (!(next[booking.status] || []).includes(body.status)) return error(`Cannot move from ${booking.status} to ${body.status}`);
    booking.status = body.status;
    booking.history.push({ status: body.status, at: new Date().toISOString() });
    if (body.status === "completed") {
      const worker = db.workers.find((item: any) => item.id === booking.workerId);
      worker.jobs = (worker.jobs || 0) + 1;
    }
    saveDb(db);
    return NextResponse.json({ booking });
  }

  if (action === "cancel") {
    if (user.role !== "customer") return error("Only customers can cancel", 403);
    const booking = db.bookings.find((item: any) => item.id === body.bookingId && item.customerId === user.id);
    if (!booking || !["pending", "accepted"].includes(booking.status)) return error("Bookings can only be cancelled before work is assigned");
    booking.status = "cancelled";
    booking.history.push({ status: "cancelled", at: new Date().toISOString(), by: user.id });
    saveDb(db);
    return NextResponse.json({ booking });
  }

  if (action === "pay") {
    if (user.role !== "customer") return error("Only customers can pay", 403);
    const booking = db.bookings.find((item: any) => item.id === body.bookingId && item.customerId === user.id);
    if (!booking || booking.status !== "completed" || booking.paid) return error("Only completed unpaid bookings can be paid");
    if (db.payments.some((payment: any) => payment.bookingId === booking.id)) return error("Payment already recorded");
    if (!["UPI", "Card", "Net banking"].includes(body.method)) return error("Choose a valid payment method");
    const gross = booking.amount;
    const welfare = Number((gross * db.cfg.welfare / 100).toFixed(2));
    const insurance = Number((gross * db.cfg.insurance / 100).toFixed(2));
    const payment = {
      id: `DEMO-${Date.now().toString(36).toUpperCase()}`,
      bookingId: booking.id, workerId: booking.workerId, gross, welfare, insurance,
      net: Number((gross - welfare - insurance).toFixed(2)), method: body.method || "UPI",
      status: "DEMO PAID", createdAt: new Date().toISOString(), customerName: user.name, service: booking.skill,
    };
    db.payments.push(payment);
    booking.paid = true;
    saveDb(db);
    return NextResponse.json({ payment, invoice: { ...payment, customer: user.name, skill: booking.skill } });
  }

  if (action === "review") {
    if (user.role !== "customer") return error("Only customers can submit reviews", 403);
    const booking = db.bookings.find((item: any) => item.id === body.bookingId && item.customerId === user.id);
    if (!booking || !booking.paid || booking.status !== "completed") return error("Only paid completed bookings can be reviewed");
    db.reviews ||= [];
    if (db.reviews.some((review: any) => review.bookingId === booking.id)) return error("This booking already has a review");
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return error("Rating must be between 1 and 5");
    const review = {
      id: randomUUID(), bookingId: booking.id, customerId: user.id, workerId: booking.workerId,
      rating, text: String(body.text || "").slice(0, 300), createdAt: new Date().toISOString(),
    };
    db.reviews.push(review);
    const worker = db.workers.find((item: any) => item.id === booking.workerId);
    const workerReviews = db.reviews.filter((item: any) => item.workerId === worker.id);
    worker.rating = Number((workerReviews.reduce((sum: number, item: any) => sum + item.rating, 0) / workerReviews.length).toFixed(1));
    saveDb(db);
    return NextResponse.json({ review });
  }

  if (action === "verify") {
    if (user.role !== "admin") return error("Only admins can verify workers", 403);
    const worker = db.workers.find((item: any) => item.id === body.workerId);
    if (!worker) return error("Worker not found", 404);
    if (!["verified", "rejected", "suspended"].includes(body.status)) return error("Invalid verification status");
    worker.status = body.status;
    worker.verificationReason = body.status === "rejected" || body.status === "suspended" ? String(body.reason || "").slice(0, 300) : "";
    if (body.status === "verified") worker.available = true;
    if (body.status === "rejected" || body.status === "suspended") worker.available = false;
    saveDb(db);
    return NextResponse.json({ worker });
  }

  if (action === "profile") {
    if (user.role !== "worker") return error("Only workers can update profiles", 403);
    const worker = db.workers.find((item: any) => item.id === user.workerId);
    if (!worker) return error("Worker profile not found", 404);
    if (body.rate !== undefined) {
      const rate = Number(body.rate);
      if (!Number.isFinite(rate) || rate < 1 || rate > 5000) return error("Rate must be between 1 and 5000");
      worker.rate = rate;
    }
    if (body.available !== undefined) worker.available = worker.status === "verified" ? Boolean(body.available) : false;
    if (body.bio !== undefined) worker.bio = String(body.bio).slice(0, 400);
    saveDb(db);
    return NextResponse.json({ worker });
  }

  if (action === "config") {
    if (user.role !== "admin") return error("Only admins can configure rates", 403);
    const rates = [body.welfare, body.insurance, body.emergencySurcharge].map(Number);
    if (rates.some((value) => !Number.isFinite(value))) return error("All configuration values must be valid numbers");
    db.cfg.welfare = Math.max(0, Math.min(50, Number(body.welfare)));
    db.cfg.insurance = Math.max(0, Math.min(50, Number(body.insurance)));
    db.cfg.emergencySurcharge = Math.max(0, Math.min(300, Number(body.emergencySurcharge)));
    saveDb(db);
    return NextResponse.json({ cfg: db.cfg });
  }

  if (action === "catalog") {
    if (user.role !== "admin") return error("Only admins can manage the catalog", 403);
    const name = String(body.name || "").trim();
    if (!name || name.length > 80) return error("Enter a name between 1 and 80 characters");
    if (body.kind === "service") {
      if (body.operation === "add") {
        if (!db.services.includes(name)) db.services.push(name);
      } else if (body.operation === "remove") {
        if (db.workers.some((worker: any) => worker.skill === name)) return error("This service is assigned to workers and cannot be removed");
        db.services = db.services.filter((service: string) => service !== name);
      } else return error("Unsupported catalog operation");
    } else if (body.kind === "cooperative") {
      if (body.operation === "add") {
        if (!db.coops.includes(name)) db.coops.push(name);
      } else if (body.operation === "remove") {
        if (db.workers.some((worker: any) => worker.coop === name)) return error("This cooperative has members and cannot be removed");
        db.coops = db.coops.filter((coop: string) => coop !== name);
      } else return error("Unsupported catalog operation");
    } else return error("Choose a service or cooperative");
    saveDb(db);
    return NextResponse.json({ services: db.services, coops: db.coops });
  }

  return error("Unknown action");
}
