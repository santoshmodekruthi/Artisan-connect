export type CoopWorker = {
  id: string;
  name: string;
  skill: string;
  coop: string;
  area: string;
  lat: number;
  lng: number;
  rate: number;
  rating: number;
  jobs: number;
  experience: number;
  available: boolean;
  status: string;
  bio: string;
  phone?: string;
};

export type CoopBooking = {
  id: string;
  customerId: string;
  workerId: string;
  skill: string;
  area: string;
  type: "scheduled" | "emergency";
  status: "pending" | "accepted" | "assigned" | "in_progress" | "completed" | "rejected" | "cancelled";
  amount: number;
  date: string;
  note: string;
  emergency: boolean;
  history: { status: string; at: string }[];
  paid: boolean;
};

export type CoopPayment = {
  id: string;
  bookingId: string;
  workerId: string;
  gross: number;
  welfare: number;
  insurance: number;
  net: number;
  method: string;
  status: string;
  createdAt: string;
  service?: string;
  customerName?: string;
};

export function getSession() {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem("coop-demo-session") || "null") as { user: any } | null;
  } catch {
    return null;
  }
}

export async function coopGet() {
  const response = await fetch("/api/coop", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not load the cooperative data");
  return response.json();
}

export async function coopPost(action: string, data: Record<string, unknown> = {}) {
  const response = await fetch("/api/coop", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, ...data }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed");
  return result;
}
