export type CoopRole = "user" | "vendor" | "admin";
export type CoopLang = "en" | "te" | "hi";

export type ServiceCategoryId =
  | "electrician"
  | "plumber"
  | "carpenter"
  | "caregiver"
  | "painter"
  | "appliance_repair";

export type BookingStatus =
  | "pending"
  | "accepted"
  | "worker_assigned"
  | "on_the_way"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected";

export type VerificationStatus = "pending" | "verified" | "rejected";

export interface CoopUserAccount {
  id: string;
  role: CoopRole;
  fullName: string;
  phone: string;
  email: string;
  password: string; // TEMPORARY mock auth only — replace with Supabase Auth in production
  address: string;
  city: string;
  state: string;
  pinCode?: string;
  preferredLanguage: CoopLang;
  vendorId?: string;
  createdAt: string;
}

export interface VendorServiceItem {
  id: string;
  vendorId: string;
  category: ServiceCategoryId;
  title: string;
  price: number;
  description: string;
  image?: string;
  available: boolean;
  isProduct?: boolean;
  updatedAt: string;
}

export interface CoopVendor {
  id: string;
  ownerUserId: string;
  ownerName: string;
  shopName: string;
  phone: string;
  altPhone?: string;
  email: string;
  primaryCategory: ServiceCategoryId;
  skills: string[];
  experienceYears: number;
  address: string;
  locationArea: string;
  city: string;
  state: string;
  pinCode: string;
  lat: number;
  lng: number;
  workingHours: string;
  startingPrice: number;
  available: boolean;
  verificationStatus: VerificationStatus;
  profileImage: string;
  shopImages: string[];
  description: string;
  rating: number;
  reviewCount: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CoopBooking {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  vendorId: string;
  vendorName: string;
  shopName: string;
  serviceId?: string;
  serviceTitle: string;
  category: ServiceCategoryId;
  price: number;
  address: string;
  preferredDate: string;
  preferredTime: string;
  instructions: string;
  isEmergency: boolean;
  status: BookingStatus;
  reviewed: boolean;
  history: { status: BookingStatus; at: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface CoopReview {
  id: string;
  bookingId: string;
  vendorId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface WelfareLedgerEntry {
  id: string;
  bookingId: string;
  vendorId: string;
  vendorName: string;
  serviceTitle: string;
  grossAmount: number;
  cooperativeFee: number; // e.g. 4%
  welfareContribution: number; // e.g. 2%
  insuranceContribution: number; // e.g. 2%
  netPayable: number;
  isDemo: boolean;
  createdAt: string;
}

export interface CoopAnnouncement {
  id: string;
  title: string;
  message: string;
  audience: "all" | "users" | "vendors";
  createdAt: string;
}

export interface CoopStoreState {
  version: number;
  users: CoopUserAccount[];
  vendors: CoopVendor[];
  services: VendorServiceItem[];
  bookings: CoopBooking[];
  reviews: CoopReview[];
  ledger: WelfareLedgerEntry[];
  announcements: CoopAnnouncement[];
}

export interface CoopSession {
  userId: string;
  role: CoopRole;
  rememberMe: boolean;
  loggedInAt: string;
}

export interface ServiceCategoryMeta {
  id: ServiceCategoryId;
  label: Record<CoopLang, string>;
  description: Record<CoopLang, string>;
  image: string;
  avgStartPrice: number;
}
