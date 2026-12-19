import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { createSeedDatabase } from "./seed";
import type { ActivityRecord, DatabaseSchema, ProductRecord, ProductWithVendor, VendorRecord } from "./types";

const DB_PATH = process.env.ARTISAN_DB_PATH
  ? path.resolve(process.env.ARTISAN_DB_PATH)
  : path.join(process.cwd(), "data", "artisan-db.json");

let writeQueue: Promise<unknown> = Promise.resolve();

export function getDbMode(): "mongodb" | "json-local" {
  return process.env.MONGODB_URI ? "mongodb" : "json-local";
}

function ensureDbFile(): DatabaseSchema {
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.products)) {
      throw new Error("Invalid DB schema");
    }
    return parsed;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code && code !== "ENOENT") {
      console.error("[db] Error reading DB file, recreating from seed:", error);
    }
    const seed = createSeedDatabase();
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(seed, null, 2), "utf8");
    fs.renameSync(tmpPath, DB_PATH);
    return seed;
  }
}

export async function readDb(): Promise<DatabaseSchema> {
  return ensureDbFile();
}

export async function mutateDb<T>(fn: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    const db = ensureDbFile();
    const result = await fn(db);
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmpPath, DB_PATH);
    return result;
  };
  const task = writeQueue.then(run, run);
  writeQueue = task.catch(() => {});
  return task;
}

export function logActivity(db: DatabaseSchema, type: ActivityRecord["type"], summary: string, actorName: string): void {
  db.activity.unshift({
    id: `act-${randomUUID().slice(0, 8)}`,
    type,
    summary,
    actorName,
    createdAt: new Date().toISOString(),
  });
  if (db.activity.length > 100) db.activity = db.activity.slice(0, 100);
}

export function toPublicVendor(vendor: VendorRecord, includePrivate = false) {
  if (includePrivate) return vendor;
  return {
    id: vendor.id,
    artisanName: vendor.artisanName,
    shopName: vendor.shopName,
    state: vendor.state,
    district: vendor.district,
    city: vendor.city,
    category: vendor.category,
    description: vendor.description,
    profilePhoto: vendor.profilePhoto,
    yearsOfExperience: vendor.yearsOfExperience,
    status: vendor.status,
    isDemo: vendor.isDemo,
    rating: vendor.rating,
    reviewCount: vendor.reviewCount,
    consentPublicPhone: vendor.consentPublicPhone,
    ...(vendor.consentPublicPhone ? { mobile: vendor.mobile } : {}),
    createdAt: vendor.createdAt,
  };
}

export function attachVendor(product: ProductRecord, vendors: VendorRecord[]): ProductWithVendor | null {
  const vendor = vendors.find((v) => v.id === product.vendorId);
  if (!vendor) return null;
  const exposePhone = Boolean(product.consentPublicPhone && vendor.consentPublicPhone);
  return {
    ...product,
    contactNumber: exposePhone ? product.contactNumber || vendor.mobile : "",
    vendor: {
      id: vendor.id,
      artisanName: vendor.artisanName,
      shopName: vendor.shopName,
      state: vendor.state,
      district: vendor.district,
      city: vendor.city,
      category: vendor.category,
      profilePhoto: vendor.profilePhoto,
      yearsOfExperience: vendor.yearsOfExperience,
      status: vendor.status,
      isDemo: vendor.isDemo,
      rating: vendor.rating,
      reviewCount: vendor.reviewCount,
      consentPublicPhone: vendor.consentPublicPhone,
      ...(vendor.consentPublicPhone ? { mobile: vendor.mobile } : {}),
    },
  };
}

export interface ProductFilter {
  q?: string;
  category?: string;
  state?: string;
  district?: string;
  vendorId?: string;
  minPrice?: number;
  maxPrice?: number;
  availableOnly?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
  includeUnpublished?: boolean;
}

// Multilingual synonym expansion so English, Telugu & Hindi queries match the real catalog!
const SYNONYM_GROUPS: string[][] = [
  ["bag", "bags", "tote", "sling", "jute", "బ్యాగ్", "బ్యాగులు", "హ్యాండ్ మేడ్ బ్యాగ్స్", "बैग", "थैला", "झोला"],
  ["pot", "pots", "clay", "matka", "terracotta", "pottery", "matti", "kunda", "మట్టి", "కుండ", "కుండలు", "మట్టి కుండలు", "मिट्टी", "बर्तन", "मटका", "कुम्हार"],
  ["toy", "toys", "doll", "kondapalli", "బొమ్మ", "బొమ్మలు", "కొండపల్లి", "खिलौने", "खिलौना"],
  ["wood", "wooden", "carved", "elephant", "rosewood", "teak", "చెక్క", "ఏనుగు", "लकड़ी", "हाथी"],
  ["jewellery", "jewelry", "necklace", "earring", "earrings", "ఆభరణాలు", "నెక్లెస్", "आभूषण", "हार", "गहने"],
  ["handloom", "saree", "stole", "dupatta", "silk", "textile", "banarasi", "చేనేత", "చీర", "వస్త్రాలు", "हथकरघा", "साड़ी", "दुपट्टा", "कपड़ा"],
  ["painting", "paintings", "art", "madhubani", "mithila", "చిత్రం", "చిత్రాలు", "పెయింటింగ్", "चित्र", "पेंटिंग", "मधुबनी"],
  ["bamboo", "cane", "basket", "baskets", "వెదురు", "బుట్ట", "बांस", "टोकरी"],
  ["decor", "cushion", "vase", "wall", "అలంకరణ", "सजावट"],
  ["eco", "coconut", "sustainable", "green", "zero waste", "పర్యావరణ", "కొబ్బరి", "पर्यावरण"],
];

function expandQueryTerms(raw: string): string[] {
  const q = raw.toLowerCase().trim();
  if (!q) return [];
  const terms = new Set<string>([q]);
  for (const token of q.split(/\s+/).filter((t) => t.length >= 2)) {
    terms.add(token);
  }
  // Remove common filler words
  const fillers = new Set(["show", "me", "find", "want", "need", "buy", "some", "handmade", "hand", "made", "for", "the", "near", "in", "నాకు", "కావాలి", "చూపించు", "मुझे", "चाहिए", "दिखाओ"]);
  const meaningful = Array.from(terms).filter((t) => !fillers.has(t));
  const expanded = new Set<string>(meaningful.length ? meaningful : Array.from(terms));
  for (const group of SYNONYM_GROUPS) {
    if (group.some((kw) => q.includes(kw) || meaningful.some((m) => kw.includes(m) || m.includes(kw)))) {
      for (const kw of group) expanded.add(kw);
    }
  }
  return Array.from(expanded);
}

export function queryProducts(db: DatabaseSchema, filter: ProductFilter): ProductWithVendor[] {
  const terms = filter.q ? expandQueryTerms(filter.q) : [];
  const catFilter = (filter.category || "").toLowerCase().trim();
  const stateFilter = (filter.state || "").toLowerCase().trim();
  const districtFilter = (filter.district || "").toLowerCase().trim();

  const matches = db.products
    .filter((product) => {
      if (!filter.includeUnpublished && !product.isPublished) return false;
      if (filter.vendorId && product.vendorId !== filter.vendorId) return false;
      if (filter.availableOnly && (!product.available || product.stock <= 0)) return false;
      if (typeof filter.minPrice === "number" && product.price < filter.minPrice) return false;
      if (typeof filter.maxPrice === "number" && product.price > filter.maxPrice) return false;
      if (catFilter && catFilter !== "all") {
        if (product.categorySlug !== catFilter && !product.category.toLowerCase().includes(catFilter)) return false;
      }
      if (stateFilter && stateFilter !== "all" && !product.state.toLowerCase().includes(stateFilter)) return false;
      if (districtFilter && districtFilter !== "all" && !product.district.toLowerCase().includes(districtFilter) && !product.city.toLowerCase().includes(districtFilter)) return false;

      if (terms.length > 0) {
        const vendor = db.vendors.find((v) => v.id === product.vendorId);
        const haystack = [
          product.title,
          product.description,
          product.category,
          product.categorySlug,
          product.state,
          product.district,
          product.city,
          ...(product.materials || []),
          ...(product.keywords || []),
          vendor?.artisanName || "",
          vendor?.shopName || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!terms.some((term) => haystack.includes(term))) return false;
      }
      return true;
    })
    .map((product) => attachVendor(product, db.vendors))
    .filter((item): item is ProductWithVendor => item !== null);

  switch (filter.sort) {
    case "price_asc":
      matches.sort((a, b) => a.price - b.price);
      break;
    case "price_desc":
      matches.sort((a, b) => b.price - a.price);
      break;
    case "rating":
      matches.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
      break;
    default:
      matches.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  }
  return matches;
}

export function makeId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}
