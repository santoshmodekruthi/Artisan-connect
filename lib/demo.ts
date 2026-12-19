import type { User } from "firebase/auth";
import type { Order } from "@/lib/mockData";

// Artisan accounts created before this moment keep the demo orders and demo catalog;
// accounts created later start with empty orders and products.
export const DEMO_DATA_CUTOFF = Date.parse("2026-11-30T20:05:00Z");

export function hasDemoData(user: { metadata?: { creationTime?: string }; createdAt?: string } | null): boolean {
  const created = Date.parse(user?.metadata?.creationTime ?? user?.createdAt ?? "");
  return Number.isFinite(created) && created < DEMO_DATA_CUTOFF;
}

// Display-only: these never exist in Firestore, so status changes on them stay in the page.
export const demoOrders: Order[] = [
  {
    id: "ORD-2401",
    productId: "p1",
    artisanId: "a1",
    status: "ordered",
    deliveryType: "Hyperlocal Delivery",
    deliveryDistanceKm: 4.3,
    deliveryFee: 65,
    totalAmount: 1955,
    createdAt: "Jun 23, 2026",
    productName: "Blue Glazed Terracotta Vase",
    artisanName: "Meera Kumhar",
    buyerName: "Ananya Rao",
  },
  {
    id: "ORD-2398",
    productId: "p4",
    artisanId: "a2",
    status: "being_made",
    deliveryType: "Click & Collect",
    pickupPin: "7321",
    pickupAddress: "Banaras Looms, Godowlia, Varanasi, Uttar Pradesh 221001",
    pickupCoordinates: "25.3176, 82.9739",
    totalAmount: 2490,
    createdAt: "Jun 21, 2026",
    productName: "Banarasi Cotton Silk Stole",
    artisanName: "Rafiq Ansari",
    buyerName: "Rohan Mehta",
  },
  {
    id: "ORD-2388",
    productId: "p8",
    artisanId: "a3",
    status: "packed",
    deliveryType: "Hyperlocal Delivery",
    deliveryDistanceKm: 6.8,
    deliveryFee: 102,
    totalAmount: 1045,
    createdAt: "Jun 19, 2026",
    productName: "Madder Red Block Print Tote",
    artisanName: "Kavita Chhipa",
    buyerName: "Priya Nair",
  },
  {
    id: "ORD-2377",
    productId: "p16",
    artisanId: "a6",
    status: "out_for_delivery",
    deliveryType: "Hyperlocal Delivery",
    deliveryDistanceKm: 2.9,
    deliveryFee: 44,
    totalAmount: 2955,
    createdAt: "Jun 16, 2026",
    productName: "Kutch Leather Sling Bag",
    artisanName: "Imran Qureshi",
    buyerName: "Karthik Reddy",
  },
  {
    id: "ORD-2355",
    productId: "p10",
    artisanId: "a4",
    status: "completed",
    deliveryType: "Click & Collect",
    pickupPin: "8462",
    pickupAddress: "Mithila Lines Studio, Madhubani, Bihar 847211",
    pickupCoordinates: "26.3469, 86.0715",
    totalAmount: 3200,
    createdAt: "Jun 10, 2026",
    productName: "Madhubani Fish Painting",
    artisanName: "Sita Jha",
    buyerName: "Sneha Iyer",
  },
];

const demoOrderIds = new Set(demoOrders.map((order) => order.id));
export const isDemoOrder = (orderId: string) => demoOrderIds.has(orderId);
