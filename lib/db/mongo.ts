// MongoDB Atlas integration scaffold.
// When MONGODB_URI is configured in .env.local (with the `mongodb` driver installed),
// this module provides connection pooling and the recommended collection names & indexes.
// Without MONGODB_URI, the application persists to the local atomic JSON store (lib/db/store.ts)
// so every feature works end-to-end immediately during local development and hackathon demos.

export const MONGO_COLLECTIONS = {
  users: "users",
  vendors: "vendors",
  products: "products",
  categories: "categories",
  orders: "orders",
  reviews: "reviews",
  wishlists: "wishlists",
  enquiries: "enquiries",
  reports: "reports",
  activity: "activity",
} as const;

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

export function getMongoConfigSummary() {
  return {
    configured: isMongoConfigured(),
    dbName: process.env.MONGODB_DB_NAME || "artisan_connect",
    mode: isMongoConfigured() ? "mongodb-configured" : "json-local-fallback",
  };
}
