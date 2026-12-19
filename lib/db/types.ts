export type UserRole = "customer" | "vendor" | "admin";
export type SupportedLang = "en" | "te" | "hi";
export type VendorStatus = "pending" | "approved" | "rejected";
export type OrderStatus = "placed" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled";
export type EnquiryStatus = "new" | "replied" | "closed";
export type ReportStatus = "open" | "reviewed" | "removed" | "dismissed";

export interface UserRecord {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  mobile: string;
  passwordHash: string;
  state: string;
  district: string;
  city: string;
  preferredLanguage: SupportedLang;
  vendorId?: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  mobile: string;
  state: string;
  district: string;
  city: string;
  preferredLanguage: SupportedLang;
  vendorId?: string;
  createdAt: string;
}

export interface VendorRecord {
  id: string;
  userId: string;
  artisanName: string;
  shopName: string;
  email: string;
  mobile: string;
  consentPublicPhone: boolean;
  state: string;
  district: string;
  city: string;
  fullAddress: string;
  category: string;
  description: string;
  profilePhoto: string;
  yearsOfExperience: number;
  status: VendorStatus;
  isDemo: boolean;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  nameTe: string;
  nameHi: string;
  description: string;
  image: string;
}

export interface ProductRecord {
  id: string;
  vendorId: string;
  title: string;
  description: string;
  category: string;
  categorySlug: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  state: string;
  district: string;
  city: string;
  contactNumber: string;
  consentPublicPhone: boolean;
  images: string[];
  materials: string[];
  heritageStory: string;
  dimensions?: string;
  weight?: string;
  shippingDays: number;
  available: boolean;
  isPublished: boolean;
  isDemo: boolean;
  rating: number;
  reviewCount: number;
  keywords: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductWithVendor extends ProductRecord {
  vendor: {
    id: string;
    artisanName: string;
    shopName: string;
    state: string;
    district: string;
    city: string;
    category: string;
    profilePhoto: string;
    yearsOfExperience: number;
    status: VendorStatus;
    isDemo: boolean;
    rating: number;
    reviewCount: number;
    mobile?: string;
    consentPublicPhone: boolean;
  };
}

export interface OrderItem {
  productId: string;
  vendorId: string;
  title: string;
  image: string;
  price: number;
  quantity: number;
}

export interface OrderRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  customerAddress: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: "COD" | "DEMO_UPI";
  paymentStatus: "pending" | "demo_paid";
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  vendorId: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface WishlistRecord {
  id: string;
  customerId: string;
  productId: string;
  createdAt: string;
}

export interface EnquiryRecord {
  id: string;
  productId?: string;
  productTitle?: string;
  vendorId: string;
  customerId?: string;
  customerName: string;
  customerMobile: string;
  message: string;
  status: EnquiryStatus;
  reply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReportRecord {
  id: string;
  productId: string;
  productTitle: string;
  vendorId: string;
  reporterId?: string;
  reporterName: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityRecord {
  id: string;
  type: "user_registered" | "vendor_registered" | "vendor_approved" | "vendor_rejected" | "product_created" | "product_removed" | "order_placed" | "report_created" | "enquiry_created";
  summary: string;
  actorName: string;
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  users: UserRecord[];
  vendors: VendorRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
  reviews: ReviewRecord[];
  wishlists: WishlistRecord[];
  enquiries: EnquiryRecord[];
  reports: ReportRecord[];
  activity: ActivityRecord[];
}
