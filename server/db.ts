import mongoose, { Schema } from "mongoose";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { User, Product, Order, Message, Coupon, Review, Notification, WishlistItem, Session, CouponUsage, AuditLog, PushSubscription, Advertisement, PaymentRecord, OfferRedemption, AdminInvitation } from "../src/types";
import { normalizePhoneE164 } from "../src/utils/phone";

export interface AdminInvitationRecord extends AdminInvitation {
  tokenHash: string;
}

// Check if MongoDB URI is available
export const MONGODB_URI = (process.env.MONGODB_URI || "").trim().replace(/^["']|["']$/g, "");
export let isMongo = false;

// Databases Paths for fallback
const DB_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "database.json");

interface DBStructure {
  users: User[];
  passwords: Record<string, string>; // userId -> hashed_password
  products: Product[];
  orders: Order[];
  messages: Message[];
  newsletter: string[];
  coupons: Coupon[];
  marquee: string;
  marqueeSpeed?: number;
  reviews?: Review[];
  notifications?: Notification[];
  wishlist?: WishlistItem[];
  sessions?: Session[];
  couponUsages?: CouponUsage[];
  auditLogs?: AuditLog[];
  pushSubscriptions?: PushSubscription[];
  advertisements?: Advertisement[];
  paymentRecords?: PaymentRecord[];
  offerRedemptions?: OfferRedemption[];
  adminInvitations?: AdminInvitationRecord[];
}

// Default Production Admin Account
const INITIAL_ADMIN_USER: User = {
  id: "u_admin_prod_1",
  name: "JANUZEN Production Admin",
  email: "admin@januzen.com",
  phone: "+91 9876543210",
  address: "JANUZEN Corporate HQ, Hyderabad - 500055",
  role: "admin",
  image: "",
  securityQuestion: "What is the corporate registration code?",
  securityAnswer: "januzen2005"
};
const INITIAL_ADMIN_PASS_HASH = "$2a$12$e8y.Kx/dG7U1K4R8PzKq1eXqW4O1K.gY8K1v7E1xO/8Q3u1j8k1Z2";

// Default Seed Data
const INITIAL_PRODUCTS: Product[] = [
  {
    id: "s1",
    name: "Double A A4 Copy Paper 80gsm",
    description: "Premium smooth copy sheets engineered for high-speed printer execution. Smear-resistant, high brightness level, superb opacity.",
    price: 320.00,
    category: "Office Paper",
    shop: "stationery",
    stock: 250,
    image: "https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=600&auto=format&fit=crop",
    tags: ["Printer Grade", "A4 Premium", "Anti-jam Fibres"],
    featured: true,
    isActive: true
  },
  {
    id: "s2",
    name: "Luxurious Matte Black Fountain Pen",
    description: "Full metal chassis, classic nib, and ink converter kit. Elegantly weighted barrel ensuring fatigue-free journaling cycles.",
    price: 1850.00,
    category: "Writing Instruments",
    shop: "stationery",
    stock: 18,
    image: "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=600&auto=format&fit=crop",
    tags: ["Luxury Writing", "Elegance Pen", "Refillable Nib"],
    featured: true,
    isActive: true
  },
  {
    id: "s3",
    name: "Retractable Gel Ink Pens (12 Color Set)",
    description: "Vibrant gel dye colors, 0.5mm extra fine tips, smearless fast drying fluid ink. Soft cushioned visual grip sections.",
    price: 450.00,
    category: "Writing Instruments",
    shop: "stationery",
    stock: 90,
    image: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&auto=format&fit=crop",
    tags: ["Smear Free", "Fine point", "Journaling Colors"],
    featured: false,
    isActive: true
  },
  {
    id: "s4",
    name: "Classic Hardcover Dot Grid Journal",
    description: "Thick 120gsm inkproof paper, expandible back folder, flat ribbon marker, elastic binding strap. Sturdy elegant leatherette.",
    price: 699.00,
    category: "Notebooks & Diaries",
    shop: "stationery",
    stock: 75,
    image: "https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&auto=format&fit=crop",
    tags: ["Dot Grid", "Journaling Ink", "Threadbound Flat"],
    featured: true,
    isActive: true
  },
  {
    id: "s5",
    name: "Leatherbound Executive Weekly Planner",
    description: "Premium diary detailing weekly slots, monthly goal spreads, project logs, and reference tracking, with luxury gold-edged sheets.",
    price: 1249.00,
    category: "Notebooks & Diaries",
    shop: "stationery",
    stock: 40,
    image: "https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&auto=format&fit=crop",
    tags: ["Executive", "Agenda", "Organized Life"],
    featured: false,
    isActive: true
  },
  {
    id: "s6",
    name: "Expanding Document Accordion Wallet",
    description: "13 tab separate internal pockets, colored divider bookmarks, elastic file clasp. Safe heavy-duty poly construction.",
    price: 349.00,
    category: "Organizers & Files",
    shop: "stationery",
    stock: 80,
    image: "https://images.unsplash.com/photo-1531346878377-a5be20888e57?w=600&auto=format&fit=crop",
    tags: ["Tax Folder", "Filing Systems", "Accordion Poly"],
    featured: false,
    isActive: true
  },
  {
    id: "s7",
    name: "All-in-one Wire Mesh Desk Organizer Suite",
    description: "Includes letter sorting slots, pencil cups, paper clip bowls, dynamic memo box, and utility drawers in durable black finish.",
    price: 850.00,
    category: "Organizers & Files",
    shop: "stationery",
    stock: 25,
    image: "https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&auto=format&fit=crop",
    tags: ["Tidy Desk", "Workspace Mesh", "Pencil Sorting"],
    featured: true,
    isActive: true
  },
  {
    id: "s8",
    name: "Premium Professional Watercolor Paint Set",
    description: "36 deeply saturated half pans, metal palette case, blending brush, luxury canvas mixing zones. Pure intense organic pigments.",
    price: 2200.00,
    category: "Art Supplies",
    shop: "stationery",
    stock: 15,
    image: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=600&auto=format&fit=crop",
    tags: ["Artist Grade", "Watercolors", "Travel Paint Case"],
    featured: true,
    isActive: true
  },
  {
    id: "l1",
    name: "Levra Premium Microfiber Cleaning Cloths (6-Pack)",
    description: "Ultra-soft, highly absorbent microfiber cloths perfect for household dust-busting, surface polishing, and screen cleaning without scratching.",
    price: 349.00,
    category: "Cleaning Supplies",
    shop: "levra",
    stock: 150,
    image: "https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=600&auto=format&fit=crop",
    tags: ["Microfiber", "Scratch-Free", "Dusting Essentials"],
    featured: true,
    isActive: true
  },
  {
    id: "l2",
    name: "Levra Eco-Friendly Bamboo Kitchen Cutting Board Set",
    description: "3-piece organic bamboo cutting boards with juice grooves. Highly durable, knife-friendly surfaces for hygienic food prep.",
    price: 899.00,
    category: "Kitchen Essentials",
    shop: "levra",
    stock: 65,
    image: "https://images.unsplash.com/photo-1594385208974-2e75f9d8a84a?w=600&auto=format&fit=crop",
    tags: ["Eco-friendly", "Bamboo", "Kitchen Tools"],
    featured: true,
    isActive: true
  },
  {
    id: "l3",
    name: "Levra Natural Lavender Air Purifying Gel",
    description: "Long-lasting solid gel odor eliminator infused with organic lavender essential oils. Keeps living rooms, kitchens, and closets smelling fresh.",
    price: 180.00,
    category: "Home Essentials",
    shop: "levra",
    stock: 200,
    image: "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=600&auto=format&fit=crop",
    tags: ["Air Freshener", "Lavender Oil", "Odor Eliminator"],
    featured: false,
    isActive: true
  },
  {
    id: "l4",
    name: "Levra Ergonomic Memory Foam Seat Cushion",
    description: "Premium memory foam seat support contoured to relieve hip and back fatigue. Ideal for office chairs, home workspace, and car seats.",
    price: 1499.00,
    category: "Home Essentials",
    shop: "levra",
    stock: 45,
    image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=600&auto=format&fit=crop",
    tags: ["Memory Foam", "Posture Support", "Ergonomic Comfort"],
    featured: true,
    isActive: true
  },
  {
    id: "l5",
    name: "Levra Organic Aloe Vera Hydrating Hand Wash",
    description: "Gentle daily hand cleanser enriched with real aloe vera extracts and chamomile. Keeps hands clean, hydrated, and soft.",
    price: 120.00,
    category: "Personal Daily-use Items",
    shop: "levra",
    stock: 300,
    image: "https://images.unsplash.com/photo-1608248597279-f99d160bfcbc?w=600&auto=format&fit=crop",
    tags: ["Aloe Vera", "Gentle Cleanse", "Moisturizing Wash"],
    featured: false,
    isActive: true
  },
  {
    id: "l6",
    name: "Levra Stainless Steel Chef Knife Set",
    description: "High-carbon stainless steel knife set with ergonomic grip handles and protective covers for precision cutting and slicing.",
    price: 1799.00,
    category: "Kitchen Essentials",
    shop: "levra",
    stock: 35,
    image: "https://images.unsplash.com/photo-1593618998160-e34014e67546?w=600&auto=format&fit=crop",
    tags: ["Chef Knife", "Stainless Steel", "Kitchen Essentials"],
    featured: true,
    isActive: true
  }
];

// Mongoose Mongodb Schema Rules
const UserSchema = new Schema({
  id: { type: String, required: true, unique: true },
  supabaseUid: { type: String, unique: true, sparse: true, index: true },
  firebaseUid: { type: String, unique: true, sparse: true, index: true },
  name: { type: String, required: true, maxlength: 100 },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    validate: {
      validator: function(v: string) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      },
      message: "Invalid email format"
    }
  },
  emailVerified: { type: Boolean, default: false },
  phone: { type: String, default: "", maxlength: 20 },
  phoneVerified: { type: Boolean, default: false },
  role: { type: String, enum: ["customer", "admin", "superadmin"], default: "customer" },
  accountStatus: {
    type: String,
    enum: ["active", "pending_phone_verification", "suspended"],
    default: "active",
    index: true
  },
  authProviders: { type: [String], default: [] },
  legacyAccount: { type: Boolean, default: false },
  signupBonusAwardedAt: { type: String },
  welcomeOfferRedeemedAt: { type: String },
  address: { type: String, default: "", maxlength: 500 },
  passwordHash: { type: String, default: "" },
  image: {
    type: String,
    default: "",
    validate: {
      validator: function(v: string) {
        if (!v) return true;
        return /^(https?:\/\/|\/)/i.test(v) && !/base64|data:/i.test(v);
      },
      message: "User image must be a valid URL and cannot contain base64 binary stream."
    }
  },
  securityQuestion: { type: String, default: "", maxlength: 200 },
  securityAnswer: { type: String, default: "", maxlength: 200 },
  createdAt: { type: String },
  updatedAt: { type: String }
});

// Enforce strictly ONE verified account per normalized E.164 phone number,
// while allowing legacy unverified records with empty/unverified phones during migration.
UserSchema.index(
  { phone: 1 },
  {
    unique: true,
    name: "unique_verified_phone_idx",
    partialFilterExpression: {
      phoneVerified: true,
      phone: { $type: "string", $gt: "" }
    }
  }
);

const OfferRedemptionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  offerKey: { type: String, required: true, index: true },
  phoneNormalized: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  orderId: { type: String },
  createdAt: { type: String, required: true },
  metadata: { type: Schema.Types.Mixed }
});

// Guarantee strictly one redemption per offerKey per verified phone number.
OfferRedemptionSchema.index(
  { offerKey: 1, phoneNormalized: 1 },
  { unique: true, name: "unique_offer_per_phone_idx" }
);

const AdminInvitationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  email: { type: String, required: true, lowercase: true, index: true },
  phone: { type: String, required: true, index: true },
  role: { type: String, enum: ["admin", "superadmin"], required: true },
  tokenHash: { type: String, required: true, unique: true, index: true },
  invitedBy: { type: String, required: true },
  invitedByEmail: { type: String, default: "" },
  status: { type: String, enum: ["pending", "accepted", "revoked", "expired"], default: "pending", index: true },
  expiresAt: { type: String, required: true },
  createdAt: { type: String, required: true },
  acceptedAt: { type: String },
  acceptedByUserId: { type: String },
  revokedAt: { type: String },
  revokedBy: { type: String }
});

const ProductSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true, maxlength: 200 },
  description: { type: String, required: true, maxlength: 2000 },
  price: { type: Number, required: true, min: 0 },
  mrp: { type: Number, min: 0 },
  category: { type: String, required: true, maxlength: 100, index: true },
  shop: { type: String, enum: ["stationery", "levra"], required: true, index: true },
  stock: { type: Number, required: true, min: 0 },
  stockQuantity: { type: Number, min: 0 },
  lowStockThreshold: { type: Number, default: 5, min: 0 },
  stockStatus: { type: String, enum: ["in_stock", "low_stock", "out_of_stock"] },
  brand: { type: String, default: "JANUZEN" },
  sku: { type: String, index: true, sparse: true },
  subcategory: { type: String, default: "" },
  discountPrice: { type: Number, default: 0 },
  unit: { type: String, default: "pc" },
  pricePerPiece: { type: Number, default: 0 },
  piecesPerUnit: { type: Number, default: 1 },
  totalUnitsAvailable: { type: Number, default: 0 },
  image: {
    type: String,
    required: true,
    validate: {
      validator: function(v: string) {
        return /^(https?:\/\/|\/)/i.test(v) && !/base64|data:/i.test(v);
      },
      message: "Product image must be a valid URL and cannot contain base64 binary stream."
    }
  },
  tags: [String],
  featured: { type: Boolean, default: false, index: true },
  isActive: { type: Boolean, default: true, index: true },
  seasonalBadge: { type: String, default: "" },
  rewardSettings: { type: Schema.Types.Mixed },
});

const OrderSchema = new Schema({
  id: { type: String, required: true, unique: true },
  orderId: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  userName: { type: String, required: true, maxlength: 100 },
  userEmail: { type: String, required: true },
  items: { type: Schema.Types.Mixed, required: true },
  shippingAddress: { type: Schema.Types.Mixed, required: true },
  totals: { type: Schema.Types.Mixed, required: true },
  deliveryOTP: { type: String },
  status: {
    type: String,
    enum: ["Pending", "Dispatched", "Delivered", "Cancelled", "placed", "confirmed", "processing", "dispatched", "out_for_delivery", "delivered", "cancelled", "returned"],
    default: "Pending",
    index: true
  },
  statusHistory: { type: Schema.Types.Mixed, default: [] },
  paymentMethod: { type: String, default: "Cash on Delivery", maxlength: 100 },
  createdAt: { type: String, required: true, index: true },
  invoiceEmailSent: { type: Boolean, default: false },
  rewardsSummary: { type: Schema.Types.Mixed }
});

const WishlistSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  productId: { type: String, required: true, index: true },
  productType: { type: String, enum: ["stationery", "levra"], required: true },
  addedAt: { type: String, required: true }
});

const MessageSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true, maxlength: 100 },
  email: { type: String, required: true },
  subject: { type: String, required: true, maxlength: 200 },
  shop: { type: String, default: "general" },
  message: { type: String, required: true, maxlength: 2000 },
  isRead: { type: Boolean, default: false, index: true },
  createdAt: { type: String, required: true, index: true },
});

const NewsletterSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
});

const ReviewSchema = new Schema({
  id: { type: String, required: true, unique: true },
  productId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  userName: { type: String, required: true, maxlength: 100 },
  userImage: { type: String, default: "" },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, maxlength: 1000 },
  createdAt: { type: String, required: true }
});

const NotificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true, maxlength: 150 },
  content: { type: String, required: true, maxlength: 1000 },
  isRead: { type: Boolean, default: false, index: true },
  createdAt: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

const SessionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  userName: { type: String, required: true },
  userEmail: { type: String, required: true },
  token: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

const CouponUsageSchema = new Schema({
  id: { type: String, required: true, unique: true },
  couponId: { type: String, required: true, index: true },
  couponCode: { type: String, required: true },
  userId: { type: String, required: true, index: true },
  orderId: { type: String, required: true },
  redeemedAt: { type: Date, default: Date.now, index: { expires: 180 * 24 * 60 * 60 } } // auto-expires in 180 days
});

const AuditLogSchema = new Schema({
  id: { type: String, required: true, unique: true },
  targetId: { type: String, required: true },
  targetType: { type: String, enum: ["user", "product"], required: true },
  purgedBy: { type: String, required: true },
  timestamp: { type: String, required: true },
  counts: { type: Schema.Types.Mixed, required: true }
});

const PushSubscriptionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, index: true },
  endpoint: { type: String, required: true, unique: true, index: true },
  fcmToken: { type: String, index: true },
  type: { type: String, default: "vapid" },
  deviceInfo: { type: String },
  keys: {
    p256dh: { type: String },
    auth: { type: String }
  },
  createdAt: { type: String, required: true },
  updatedAt: { type: String }
});

const AdvertisementSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true, maxlength: 60 },
  body: { type: String, required: true, maxlength: 150 },
  imageUrl: { type: String },
  linkUrl: { type: String },
  sentAt: { type: String, required: true },
  scheduledFor: { type: String },
  status: { type: String, enum: ["sent", "scheduled", "failed"], required: true },
  recipientCount: { type: Number, default: 0 },
  expiresAt: { type: String, required: true, index: true }
});

const PaymentRecordSchema = new Schema({
  id: { type: String, required: true, unique: true },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String, index: true },
  razorpaySignature: { type: String },
  orderId: { type: String, index: true },
  userId: { type: String, required: true, index: true },
  userName: { type: String },
  userEmail: { type: String },
  amount: { type: Number, required: true },
  currency: { type: String, default: "INR" },
  paymentMethod: { type: String },
  status: { type: String, required: true, index: true },
  verificationStatus: { type: String, required: true },
  refundStatus: { type: String, default: "None" },
  timestamp: { type: String, required: true },
  failureReason: { type: String },
  webhookEvents: { type: Array, default: [] },
  retryCount: { type: Number, default: 0 },
  debitedButUnconfirmed: { type: Boolean, default: false }
});

// Create Mongoose models with any cast to prevent strict TypeScript query schema checking
export const MongoUser = (mongoose.models.User || mongoose.model("User", UserSchema)) as any;
export const MongoProduct = (mongoose.models.Product || mongoose.model("Product", ProductSchema)) as any;
export const MongoOrder = (mongoose.models.Order || mongoose.model("Order", OrderSchema)) as any;
export const MongoMessage = (mongoose.models.Message || mongoose.model("Message", MessageSchema)) as any;
export const MongoNewsletter = (mongoose.models.Newsletter || mongoose.model("Newsletter", NewsletterSchema)) as any;
export const MongoReview = (mongoose.models.Review || mongoose.model("Review", ReviewSchema)) as any;
export const MongoNotification = (mongoose.models.Notification || mongoose.model("Notification", NotificationSchema)) as any;
export const MongoWishlist = (mongoose.models.Wishlist || mongoose.model("Wishlist", WishlistSchema)) as any;
export const MongoSession = (mongoose.models.Session || mongoose.model("Session", SessionSchema)) as any;
export const MongoCouponUsage = (mongoose.models.CouponUsage || mongoose.model("CouponUsage", CouponUsageSchema)) as any;
export const MongoAuditLog = (mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema)) as any;
export const MongoPushSubscription = (mongoose.models.PushSubscription || mongoose.model("PushSubscription", PushSubscriptionSchema)) as any;
export const MongoAdvertisement = (mongoose.models.Advertisement || mongoose.model("Advertisement", AdvertisementSchema)) as any;
export const MongoPaymentRecord = (mongoose.models.PaymentRecord || mongoose.model("PaymentRecord", PaymentRecordSchema)) as any;
export const MongoOfferRedemption = (mongoose.models.OfferRedemption || mongoose.model("OfferRedemption", OfferRedemptionSchema)) as any;
export const MongoAdminInvitation = (mongoose.models.AdminInvitation || mongoose.model("AdminInvitation", AdminInvitationSchema)) as any;

// Custom validation error shape to match Mongoose ValidationError structure
export class SchemaValidationError extends Error {
  errors: Record<string, { message: string }>;
  name = "ValidationError";
  constructor(errors: Record<string, string>) {
    super("Validation failed");
    this.errors = {};
    for (const [key, msg] of Object.entries(errors)) {
      this.errors[key] = { message: msg };
    }
  }
}

// Global rigid schema validator to run on both Mongo (pre-validation) and JSON fallback writes
export function validateModelData(modelName: string, data: any) {
  const errors: Record<string, string> = {};

  if (modelName === "User") {
    if (!data.id) errors.id = "User ID is required";
    if (!data.name) errors.name = "Name is required";
    else if (data.name.length > 100) errors.name = "Name exceeds limit of 100 characters";
    
    if (!data.email) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = "Invalid email format";

    if (data.phone && data.phone.length > 20) errors.phone = "Phone number exceeds 20 characters";
    if (data.address && data.address.length > 500) errors.address = "Address exceeds 500 characters";
    if (data.role && !["customer", "admin", "superadmin"].includes(data.role)) errors.role = "Role is invalid";
    
    if (data.image) {
      if (!/^(https?:\/\/|\/)/i.test(data.image) || /base64|data:/i.test(data.image)) {
        errors.image = "User image must be a valid URL and cannot contain base64 binary stream.";
      }
    }
  }

  if (modelName === "Product") {
    if (!data.id) errors.id = "Product ID is required";
    if (!data.name) errors.name = "Product name is required";
    else if (data.name.length > 200) errors.name = "Product name exceeds 200 characters";

    if (!data.description) errors.description = "Product description is required";
    else if (data.description.length > 2000) errors.description = "Product description exceeds 2000 characters";

    if (data.price === undefined || data.price < 0) errors.price = "Price must be a positive number";
    if (!data.category) errors.category = "Category is required";
    else if (data.category.length > 100) errors.category = "Category exceeds 100 characters";

    if (!data.shop || !["stationery", "levra"].includes(data.shop)) errors.shop = "Shop must be stationery or levra";
    if (data.stock === undefined || data.stock < 0) errors.stock = "Stock must be a non-negative number";

    if (!data.image) errors.image = "Product image is required";
    else if (!/^(https?:\/\/|\/)/i.test(data.image) || /base64|data:/i.test(data.image)) {
      errors.image = "Product image must be a valid URL and cannot contain base64 binary stream.";
    }
  }

  if (modelName === "Order") {
    if (!data.id) errors.id = "Order ID is required";
    if (!data.orderId) errors.orderId = "Order display ID is required";
    if (!data.userId) errors.userId = "User ID is required";
    if (!data.userName) errors.userName = "User name is required";
    if (data.userName && data.userName.length > 100) errors.userName = "User name exceeds 100 characters";
    if (!data.userEmail) errors.userEmail = "User email is required";
    if (!data.items || !Array.isArray(data.items) || data.items.length === 0) errors.items = "Order items list is required";
    if (!data.shippingAddress) errors.shippingAddress = "Shipping address is required";
    if (!data.totals) errors.totals = "Totals calculation is required";
    if (data.status && !["Pending", "Dispatched", "Delivered", "Cancelled", "placed", "confirmed", "processing", "dispatched", "out_for_delivery", "delivered", "cancelled", "returned"].includes(data.status)) {
      errors.status = "Invalid order status value";
    }
  }

  if (modelName === "Review") {
    if (!data.id) errors.id = "Review ID is required";
    if (!data.productId) errors.productId = "Product ID is required";
    if (!data.userId) errors.userId = "User ID is required";
    if (!data.userName) errors.userName = "User name is required";
    else if (data.userName.length > 100) errors.userName = "User name exceeds 100 characters";
    if (data.rating === undefined || data.rating < 1 || data.rating > 5) errors.rating = "Rating must be an integer between 1 and 5";
    if (!data.comment) errors.comment = "Review comment is required";
    else if (data.comment.length > 1000) errors.comment = "Review comment exceeds 1000 characters";
  }

  if (modelName === "Notification") {
    if (!data.id) errors.id = "Notification ID is required";
    if (!data.userId) errors.userId = "User ID target is required";
    if (!data.title) errors.title = "Notification title is required";
    else if (data.title.length > 150) errors.title = "Notification title exceeds 150 characters";
    if (!data.content) errors.content = "Notification content is required";
    else if (data.content.length > 1000) errors.content = "Notification content exceeds 1000 characters";
    if (!data.expiresAt) errors.expiresAt = "Notification expiry time (expiresAt) is required";
  }

  if (modelName === "Session") {
    if (!data.id) errors.id = "Session ID is required";
    if (!data.userId) errors.userId = "User ID is required";
    if (!data.token) errors.token = "Token is required";
    if (!data.expiresAt) errors.expiresAt = "ExpiresAt is required";
  }

  if (modelName === "Coupon") {
    if (!data.code) errors.code = "Coupon code is required";
    if (data.discountType && !["percentage", "fixed"].includes(data.discountType)) errors.discountType = "Discount type is invalid";
    if (data.discountValue === undefined || data.discountValue < 0) errors.discountValue = "Discount value must be a positive number";
  }

  if (Object.keys(errors).length > 0) {
    throw new SchemaValidationError(errors);
  }
}

// JSON DB Fallback implementation
let localDBCache: DBStructure | null = null;

export function loadLocalDB(): DBStructure {
  if (localDBCache) return localDBCache;

  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const db: DBStructure = {
        users: [INITIAL_ADMIN_USER],
        passwords: { [INITIAL_ADMIN_USER.id]: INITIAL_ADMIN_PASS_HASH },
        products: INITIAL_PRODUCTS,
        orders: [],
        messages: [],
        newsletter: [],
        coupons: [
          { id: "c1", code: "JANUZEN10", discountType: "percentage", discountValue: 10, minBasketValue: 500, isActive: true },
          { id: "c2", code: "FIRST50", discountType: "fixed", discountValue: 50, minBasketValue: 200, isActive: true },
          { id: "c3", code: "RUPEE100", discountType: "fixed", discountValue: 100, minBasketValue: 1000, isActive: true }
        ],
        marquee: "🇮🇳 Authorized Corporate Logistics. High-opacity copypaper, luxury stationery, and verified home living essentials. Enjoy Free Secure Freight Delivery on all basket orders above ₹1000!",
        reviews: [],
        notifications: [],
        wishlist: [],
        sessions: [],
        couponUsages: [],
        auditLogs: [],
        pushSubscriptions: [],
        advertisements: [],
        paymentRecords: [],
        offerRedemptions: [],
        adminInvitations: []
      };
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
      localDBCache = db;
      return db;
    } else {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      const parsed = JSON.parse(data);
      let dirty = false;

      // Ensure arrays and default objects are initialized without wiping existing data
      if (!parsed.messages) { parsed.messages = []; dirty = true; }
      if (!parsed.reviews) { parsed.reviews = []; dirty = true; }
      if (!parsed.notifications) { parsed.notifications = []; dirty = true; }
      if (!parsed.orders) { parsed.orders = []; dirty = true; }
      if (!parsed.sessions) { parsed.sessions = []; dirty = true; }
      if (!parsed.wishlist) { parsed.wishlist = []; dirty = true; }
      if (!parsed.couponUsages) { parsed.couponUsages = []; dirty = true; }
      if (!parsed.auditLogs) { parsed.auditLogs = []; dirty = true; }
      if (!parsed.advertisements) { parsed.advertisements = []; dirty = true; }
      if (!parsed.paymentRecords) { parsed.paymentRecords = []; dirty = true; }
      if (!parsed.offerRedemptions) { parsed.offerRedemptions = []; dirty = true; }
      if (!parsed.adminInvitations) { parsed.adminInvitations = []; dirty = true; }
      if (!parsed.users || parsed.users.length === 0) {
        parsed.users = [INITIAL_ADMIN_USER];
        parsed.passwords = parsed.passwords || {};
        parsed.passwords[INITIAL_ADMIN_USER.id] = INITIAL_ADMIN_PASS_HASH;
        dirty = true;
      }
      if (!parsed.wishlist) { parsed.wishlist = []; dirty = true; }
      if (!parsed.sessions) { parsed.sessions = []; dirty = true; }
      if (!parsed.couponUsages) { parsed.couponUsages = []; dirty = true; }
      if (!parsed.auditLogs) { parsed.auditLogs = []; dirty = true; }
      if (!parsed.pushSubscriptions) { parsed.pushSubscriptions = []; dirty = true; }
      if (!parsed.advertisements) { parsed.advertisements = []; dirty = true; }
      if (!parsed.paymentRecords) { parsed.paymentRecords = []; dirty = true; }

      // CRITICAL: Purge any legacy medicines, medical items, and zenora products
      const initialCount = (parsed.products || []).length;
      parsed.products = (parsed.products || []).filter((p: any) => {
        if (!p || !p.shop) return false;
        if (p.shop !== "stationery" && p.shop !== "levra") return false;
        if (p.category && ["Prescriptions", "Over-the-Counter", "Medical Devices", "First Aid", "Wellness & Vitamins"].includes(p.category)) return false;
        return true;
      });

      if (parsed.products.length !== initialCount) {
        dirty = true;
      }

      // If no valid products exist or only stationery exists, ensure seed products are present
      const hasLevra = parsed.products.some((p: any) => p.shop === "levra");
      if (!hasLevra) {
        const levraSeeds = INITIAL_PRODUCTS.filter(p => p.shop === "levra");
        parsed.products.push(...levraSeeds);
        dirty = true;
      }

      let productsDirty = false;
      parsed.products = (parsed.products || []).map((p: any) => {
        let updated = false;
        if (p.stockQuantity === undefined) { p.stockQuantity = p.stock; updated = true; }
        if (p.lowStockThreshold === undefined) { p.lowStockThreshold = 5; updated = true; }
        if (p.stockStatus === undefined) {
          const threshold = p.lowStockThreshold || 5;
          p.stockStatus = p.stock === 0 ? "out_of_stock" : (p.stock <= threshold ? "low_stock" : "in_stock");
          updated = true;
        }
        if (p.brand === undefined) { p.brand = "JANUZEN"; updated = true; }
        if (p.piecesPerUnit === undefined) { p.piecesPerUnit = 1; updated = true; }
        if (p.totalUnitsAvailable === undefined) { p.totalUnitsAvailable = p.stock; updated = true; }
        if (p.pricePerPiece === undefined) { p.pricePerPiece = p.price; updated = true; }
        if (updated) productsDirty = true;
        return p;
      });
      if (productsDirty) {
        dirty = true;
      }
      if (!parsed.reviews) {
        parsed.reviews = [];
        dirty = true;
      }
      if (!parsed.notifications) {
        parsed.notifications = [];
        dirty = true;
      }
      if (!parsed.coupons) {
        parsed.coupons = [
          { id: "c1", code: "JANUZEN10", discountType: "percentage", discountValue: 10, minBasketValue: 500, isActive: true },
          { id: "c2", code: "FIRST50", discountType: "fixed", discountValue: 50, minBasketValue: 200, isActive: true },
          { id: "c3", code: "RUPEE100", discountType: "fixed", discountValue: 100, minBasketValue: 1000, isActive: true }
        ];
        dirty = true;
      }
      if (parsed.marquee === undefined || parsed.marquee.includes("Pharmacy") || parsed.marquee.includes("healthcare")) {
        parsed.marquee = "🇮🇳 Authorized Corporate Logistics. High-opacity copypaper, luxury stationery, and verified home living essentials. Enjoy Free Secure Freight Delivery on all basket orders above ₹1000!";
        dirty = true;
      }
      if (parsed.marqueeSpeed === undefined) {
        parsed.marqueeSpeed = 30;
        dirty = true;
      }
      if (dirty) {
        fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), "utf-8");
      }
      localDBCache = parsed;
      return parsed;
    }
  } catch (error) {
    console.error("Critical: Failed to read/write JSON database file:", error);
    return { users: [], passwords: {}, products: [], orders: [], messages: [], newsletter: [], coupons: [], marquee: "", marqueeSpeed: 30, reviews: [], notifications: [], wishlist: [], sessions: [], couponUsages: [], auditLogs: [] };
  }
}

export function saveLocalDB(db: DBStructure): void {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
    localDBCache = db;
  } catch (e) {
    console.error("Critical: Failed to write JSON database file:", e);
  }
}

// Global Database initialization & seeding for MongoDB if active
export async function connectAndSeedDB() {
  if (MONGODB_URI) {
    try {
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
      isMongo = true;

      // Clean out any legacy non-stationery / non-levra products from MongoDB
      await MongoProduct.deleteMany({ shop: { $nin: ["stationery", "levra"] } });

      // Seed core credentials & starter products if they do not exist
      const userCount = await MongoUser.countDocuments();
      if (userCount === 0) {
        await MongoUser.create([INITIAL_ADMIN_USER]);
      }
      const prodCount = await MongoProduct.countDocuments();
      if (prodCount === 0) {
        await MongoProduct.create(INITIAL_PRODUCTS);
      }
    } catch (e: any) {
      isMongo = false;
      loadLocalDB();
    }
  } else {
    isMongo = false;
    loadLocalDB();
  }
}

// Database Abstraction API exposing async CRUD interfaces
export const dbClient = {
  // Reset / dev seeding
  resetDB: async (): Promise<void> => {
    if (isMongo) {
      await MongoUser.deleteMany({ role: { $nin: ["admin", "superadmin"] } });
      const adminCount = await MongoUser.countDocuments({ role: { $in: ["admin", "superadmin"] } });
      if (adminCount === 0) {
        await MongoUser.create([INITIAL_ADMIN_USER]);
      }
      await MongoProduct.deleteMany({});
      await MongoProduct.create(INITIAL_PRODUCTS);
      await MongoOrder.deleteMany({});
      await MongoMessage.deleteMany({});
      await MongoNewsletter.deleteMany({});
      await MongoReview.deleteMany({});
      await MongoNotification.deleteMany({});
      await MongoWishlist.deleteMany({});
      await MongoSession.deleteMany({});
      await MongoCouponUsage.deleteMany({});
      await MongoAuditLog.deleteMany({});
      await MongoPushSubscription.deleteMany({});
      await MongoAdvertisement.deleteMany({});
      await MongoPaymentRecord.deleteMany({});
    } else {
      if (fs.existsSync(DB_FILE)) {
        fs.unlinkSync(DB_FILE);
      }
      localDBCache = null;
      loadLocalDB();
    }
  },

  // Users Auth Methods
  getUsers: async (): Promise<User[]> => {
    if (isMongo) {
      return MongoUser.find().lean() as any;
    } else {
      return loadLocalDB().users;
    }
  },

  getUserByEmail: async (email: string): Promise<User | null> => {
    if (isMongo) {
      return MongoUser.findOne({ email: email.toLowerCase() }).lean() as any;
    } else {
      const uArr = loadLocalDB().users;
      return uArr.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
    }
  },

  getUserById: async (id: string): Promise<User | null> => {
    if (isMongo) {
      return MongoUser.findOne({ id }).lean() as any;
    } else {
      const uArr = loadLocalDB().users;
      return uArr.find(u => u.id === id) || null;
    }
  },

  getUserBySupabaseUid: async (supabaseUid: string): Promise<User | null> => {
    if (!supabaseUid) return null;
    if (isMongo) {
      return MongoUser.findOne({ supabaseUid }).lean() as any;
    } else {
      const uArr = loadLocalDB().users;
      return uArr.find(u => u.supabaseUid === supabaseUid) || null;
    }
  },

  getUserByFirebaseUid: async (firebaseUid: string): Promise<User | null> => {
    if (!firebaseUid) return null;
    if (isMongo) {
      return MongoUser.findOne({ firebaseUid }).lean() as any;
    } else {
      const uArr = loadLocalDB().users;
      return uArr.find(u => u.firebaseUid === firebaseUid) || null;
    }
  },

  getUserByPhone: async (phone: string, verifiedOnly = true): Promise<User | null> => {
    const normalized = normalizePhoneE164(phone);
    if (!normalized) return null;
    if (isMongo) {
      const query: any = { phone: normalized };
      if (verifiedOnly) query.phoneVerified = true;
      return MongoUser.findOne(query).lean() as any;
    } else {
      const uArr = loadLocalDB().users;
      return (
        uArr.find(u => {
          const uNorm = normalizePhoneE164(u.phone);
          if (uNorm !== normalized) return false;
          return verifiedOnly ? u.phoneVerified === true : true;
        }) || null
      );
    }
  },

  getUserPasswordHash: async (userId: string): Promise<string | null> => {
    if (isMongo) {
      const uDoc = await MongoUser.findOne({ id: userId }).select("passwordHash").lean() as any;
      return uDoc ? uDoc.passwordHash : null;
    } else {
      return loadLocalDB().passwords[userId] || null;
    }
  },

  createUser: async (user: User, passwordHash: string): Promise<User> => {
    if (isMongo) {
      const doc = await MongoUser.create({
        ...user,
        passwordHash
      });
      return doc.toObject() as any;
    } else {
      const db = loadLocalDB();
      db.users.push(user);
      db.passwords[user.id] = passwordHash;
      saveLocalDB(db);
      return user;
    }
  },

  /**
   * Creates a Supabase-authenticated MongoDB user profile while enforcing uniqueness
   * for supabaseUid, email, and verified E.164 phone number across both Mongo and JSON fallback.
   */
  createAuthUser: async (user: User): Promise<User> => {
    const now = new Date().toISOString();
    const normalizedPhone = user.phone ? normalizePhoneE164(user.phone) : "";
    const record: User = {
      ...user,
      email: user.email.toLowerCase().trim(),
      phone: normalizedPhone,
      role: user.role === "superadmin" ? "superadmin" : user.role === "admin" ? "admin" : "customer",
      accountStatus: user.accountStatus || (user.phoneVerified ? "active" : "pending_phone_verification"),
      createdAt: user.createdAt || now,
      updatedAt: now
    };
    validateModelData("User", record);

    if (isMongo) {
      try {
        const doc = await MongoUser.create({
          ...record,
          passwordHash: ""
        });
        const obj = doc.toObject() as any;
        delete obj.passwordHash;
        delete obj.securityAnswer;
        return obj;
      } catch (err: any) {
        if (err?.code === 11000) {
          const dupErr: any = new Error("Duplicate account identity detected.");
          dupErr.code = 11000;
          dupErr.keyPattern = err.keyPattern || {};
          throw dupErr;
        }
        throw err;
      }
    } else {
      const db = loadLocalDB();
      if (record.supabaseUid && db.users.some(u => u.supabaseUid === record.supabaseUid)) {
        const dupErr: any = new Error("Supabase UID already registered.");
        dupErr.code = 11000;
        dupErr.keyPattern = { supabaseUid: 1 };
        throw dupErr;
      }
      if (record.firebaseUid && db.users.some(u => u.firebaseUid === record.firebaseUid)) {
        const dupErr: any = new Error("Legacy UID already registered.");
        dupErr.code = 11000;
        dupErr.keyPattern = { firebaseUid: 1 };
        throw dupErr;
      }
      if (db.users.some(u => u.email.toLowerCase() === record.email)) {
        const dupErr: any = new Error("Email already registered.");
        dupErr.code = 11000;
        dupErr.keyPattern = { email: 1 };
        throw dupErr;
      }
      if (
        record.phoneVerified &&
        normalizedPhone &&
        db.users.some(u => u.phoneVerified && normalizePhoneE164(u.phone) === normalizedPhone)
      ) {
        const dupErr: any = new Error("Mobile number already registered.");
        dupErr.code = 11000;
        dupErr.keyPattern = { phone: 1 };
        throw dupErr;
      }
      db.users.push(record);
      saveLocalDB(db);
      return record;
    }
  },

  /**
   * Atomically updates/links Supabase identity fields onto an existing MongoDB user record,
   * preserving its exact `id`, orders, addresses, loyalty points, and role.
   */
  linkAuthToUser: async (userId: string, updates: Partial<User>): Promise<User | null> => {
    const safeUpdates: any = { ...updates, updatedAt: new Date().toISOString() };
    if (safeUpdates.phone !== undefined && safeUpdates.phone !== "") {
      safeUpdates.phone = normalizePhoneE164(safeUpdates.phone);
    }

    if (isMongo) {
      try {
        const updated = await MongoUser.findOneAndUpdate(
          { id: userId },
          { $set: safeUpdates },
          { returnDocument: "after" }
        )
          .select("-passwordHash -securityAnswer")
          .lean();
        return updated as any;
      } catch (err: any) {
        if (err?.code === 11000) {
          const dupErr: any = new Error("Identity already linked to another account.");
          dupErr.code = 11000;
          dupErr.keyPattern = err.keyPattern || {};
          throw dupErr;
        }
        throw err;
      }
    } else {
      const db = loadLocalDB();
      const idx = db.users.findIndex(u => u.id === userId);
      if (idx === -1) return null;

      if (
        safeUpdates.supabaseUid &&
        db.users.some(u => u.id !== userId && u.supabaseUid === safeUpdates.supabaseUid)
      ) {
        const dupErr: any = new Error("Supabase UID already linked.");
        dupErr.code = 11000;
        dupErr.keyPattern = { supabaseUid: 1 };
        throw dupErr;
      }

      if (
        safeUpdates.firebaseUid &&
        db.users.some(u => u.id !== userId && u.firebaseUid === safeUpdates.firebaseUid)
      ) {
        const dupErr: any = new Error("Legacy UID already linked.");
        dupErr.code = 11000;
        dupErr.keyPattern = { firebaseUid: 1 };
        throw dupErr;
      }

      const willBeVerified =
        safeUpdates.phoneVerified !== undefined ? safeUpdates.phoneVerified : db.users[idx].phoneVerified;
      const targetPhone =
        safeUpdates.phone !== undefined ? safeUpdates.phone : normalizePhoneE164(db.users[idx].phone);

      if (
        willBeVerified &&
        targetPhone &&
        db.users.some(
          u => u.id !== userId && u.phoneVerified && normalizePhoneE164(u.phone) === targetPhone
        )
      ) {
        const dupErr: any = new Error("Mobile number already linked to another account.");
        dupErr.code = 11000;
        dupErr.keyPattern = { phone: 1 };
        throw dupErr;
      }

      db.users[idx] = { ...db.users[idx], ...safeUpdates };
      saveLocalDB(db);
      return db.users[idx];
    }
  },

  hasOfferRedemption: async (offerKey: string, phone: string): Promise<boolean> => {
    const phoneNormalized = normalizePhoneE164(phone);
    if (!offerKey || !phoneNormalized) return false;
    if (isMongo) {
      const found = await MongoOfferRedemption.findOne({ offerKey, phoneNormalized }).select("id").lean();
      return !!found;
    } else {
      const list = loadLocalDB().offerRedemptions || [];
      return list.some(r => r.offerKey === offerKey && r.phoneNormalized === phoneNormalized);
    }
  },

  /**
   * Atomically reserves a per-verified-phone offer benefit (signup bonus, first-order promo, etc.).
   * Protected by a unique compound index ({ offerKey, phoneNormalized }) in MongoDB
   * and synchronous check-and-write in JSON fallback.
   */
  claimOfferRedemptionAtomic: async (input: {
    offerKey: string;
    phone: string;
    userId: string;
    orderId?: string;
    metadata?: Record<string, any>;
  }): Promise<{ claimed: boolean; alreadyRedeemed: boolean; record?: OfferRedemption }> => {
    const phoneNormalized = normalizePhoneE164(input.phone);
    if (!input.offerKey || !phoneNormalized) {
      return { claimed: false, alreadyRedeemed: false };
    }

    const record: OfferRedemption = {
      id: `or_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      offerKey: input.offerKey,
      phoneNormalized,
      userId: input.userId,
      orderId: input.orderId,
      createdAt: new Date().toISOString(),
      metadata: input.metadata
    };

    if (isMongo) {
      try {
        await MongoOfferRedemption.create(record);
        return { claimed: true, alreadyRedeemed: false, record };
      } catch (err: any) {
        if (err?.code === 11000) {
          return { claimed: false, alreadyRedeemed: true };
        }
        throw err;
      }
    } else {
      const db = loadLocalDB();
      if (!db.offerRedemptions) db.offerRedemptions = [];
      const exists = db.offerRedemptions.some(
        r => r.offerKey === record.offerKey && r.phoneNormalized === phoneNormalized
      );
      if (exists) {
        return { claimed: false, alreadyRedeemed: true };
      }
      db.offerRedemptions.push(record);
      saveLocalDB(db);
      return { claimed: true, alreadyRedeemed: false, record };
    }
  },

  releaseOfferRedemption: async (offerKey: string, phone: string): Promise<void> => {
    const phoneNormalized = normalizePhoneE164(phone);
    if (!offerKey || !phoneNormalized) return;
    if (isMongo) {
      await MongoOfferRedemption.deleteOne({ offerKey, phoneNormalized });
    } else {
      const db = loadLocalDB();
      if (!db.offerRedemptions) return;
      db.offerRedemptions = db.offerRedemptions.filter(
        r => !(r.offerKey === offerKey && r.phoneNormalized === phoneNormalized)
      );
      saveLocalDB(db);
    }
  },

  countActiveSuperadmins: async (): Promise<number> => {
    if (isMongo) {
      return MongoUser.countDocuments({
        role: "superadmin",
        accountStatus: "active",
        phoneVerified: true
      });
    } else {
      const db = loadLocalDB();
      return db.users.filter(
        u => u.role === "superadmin" && u.accountStatus === "active" && u.phoneVerified === true
      ).length;
    }
  },

  createAdminInvitation: async (record: AdminInvitationRecord): Promise<AdminInvitation> => {
    const clean: AdminInvitationRecord = {
      ...record,
      email: record.email.toLowerCase().trim(),
      phone: normalizePhoneE164(record.phone),
      role: record.role === "superadmin" ? "superadmin" : "admin",
      status: "pending"
    };
    if (isMongo) {
      await MongoAdminInvitation.create(clean);
    } else {
      const db = loadLocalDB();
      if (!db.adminInvitations) db.adminInvitations = [];
      db.adminInvitations.unshift(clean);
      saveLocalDB(db);
    }
    const { tokenHash: _hidden, ...safe } = clean;
    return safe;
  },

  getAdminInvitations: async (): Promise<AdminInvitation[]> => {
    const nowMs = Date.now();
    const mapSafe = (r: any): AdminInvitation => {
      const copy = { ...r };
      delete copy.tokenHash;
      delete copy._id;
      delete copy.__v;
      if (copy.status === "pending" && new Date(copy.expiresAt).getTime() <= nowMs) {
        copy.status = "expired";
      }
      return copy as AdminInvitation;
    };
    if (isMongo) {
      const list = await MongoAdminInvitation.find({}).sort({ createdAt: -1 }).lean();
      return list.map(mapSafe);
    } else {
      const list = loadLocalDB().adminInvitations || [];
      return list.map(mapSafe);
    }
  },

  getAdminInvitationByTokenHash: async (tokenHash: string): Promise<AdminInvitationRecord | null> => {
    if (!tokenHash) return null;
    if (isMongo) {
      return MongoAdminInvitation.findOne({ tokenHash }).lean() as any;
    } else {
      const list = loadLocalDB().adminInvitations || [];
      return list.find(i => i.tokenHash === tokenHash) || null;
    }
  },

  acceptAdminInvitationAtomic: async (tokenHash: string, acceptedByUserId: string): Promise<AdminInvitationRecord | null> => {
    const nowIso = new Date().toISOString();
    if (isMongo) {
      const updated = await MongoAdminInvitation.findOneAndUpdate(
        { tokenHash, status: "pending", expiresAt: { $gt: nowIso } },
        { $set: { status: "accepted", acceptedAt: nowIso, acceptedByUserId } },
        { returnDocument: "after" }
      ).lean();
      return updated as any;
    } else {
      const db = loadLocalDB();
      if (!db.adminInvitations) return null;
      const idx = db.adminInvitations.findIndex(
        i => i.tokenHash === tokenHash && i.status === "pending" && new Date(i.expiresAt).getTime() > Date.now()
      );
      if (idx === -1) return null;
      db.adminInvitations[idx] = {
        ...db.adminInvitations[idx],
        status: "accepted",
        acceptedAt: nowIso,
        acceptedByUserId
      };
      saveLocalDB(db);
      return db.adminInvitations[idx];
    }
  },

  revokeAdminInvitation: async (id: string, revokedBy: string): Promise<AdminInvitation | null> => {
    const nowIso = new Date().toISOString();
    if (isMongo) {
      const updated = await MongoAdminInvitation.findOneAndUpdate(
        { id, status: "pending" },
        { $set: { status: "revoked", revokedAt: nowIso, revokedBy } },
        { returnDocument: "after" }
      )
        .select("-tokenHash")
        .lean();
      return updated as any;
    } else {
      const db = loadLocalDB();
      if (!db.adminInvitations) return null;
      const idx = db.adminInvitations.findIndex(i => i.id === id && i.status === "pending");
      if (idx === -1) return null;
      db.adminInvitations[idx] = {
        ...db.adminInvitations[idx],
        status: "revoked",
        revokedAt: nowIso,
        revokedBy
      };
      saveLocalDB(db);
      const { tokenHash: _hidden, ...safe } = db.adminInvitations[idx];
      return safe;
    }
  },

  updateUser: async (userId: string, updates: Partial<User>, newPasswordHash?: string): Promise<User | null> => {
    if (isMongo) {
      const updateData: any = { ...updates, updatedAt: new Date().toISOString() };
      if (newPasswordHash) {
        updateData.passwordHash = newPasswordHash;
      }
      const updated = await MongoUser.findOneAndUpdate(
        { id: userId },
        { $set: updateData },
        { returnDocument: 'after' }
      ).lean();
      return updated as any;
    } else {
      const db = loadLocalDB();
      const idx = db.users.findIndex(u => u.id === userId);
      if (idx === -1) return null;
      db.users[idx] = { ...db.users[idx], ...updates, updatedAt: new Date().toISOString() };
      if (newPasswordHash) {
        db.passwords[userId] = newPasswordHash;
      }
      saveLocalDB(db);
      return db.users[idx];
    }
  },

  resetUserPassword: async (email: string, newPasswordHash: string): Promise<boolean> => {
    if (isMongo) {
      const res = await MongoUser.updateOne(
        { email: email.toLowerCase() },
        { $set: { passwordHash: newPasswordHash } }
      );
      return res.modifiedCount > 0;
    } else {
      const db = loadLocalDB();
      const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (!user) return false;
      db.passwords[user.id] = newPasswordHash;
      saveLocalDB(db);
      return true;
    }
  },

  // Products Methods
  getProducts: async (filters: { shop?: string; category?: string; featured?: boolean; search?: string; includeInactive?: boolean } = {}): Promise<Product[]> => {
    if (isMongo) {
      const mQuery: any = {};
      
      if (!filters.includeInactive) {
        mQuery.isActive = true;
      }
      if (filters.shop) {
        mQuery.shop = filters.shop;
      }
      if (filters.category) {
        mQuery.category = { $regex: new RegExp("^" + filters.category + "$", "i") };
      }
      if (filters.featured !== undefined) {
        mQuery.featured = filters.featured;
      }
      if (filters.search) {
        const keyword = { $regex: new RegExp(filters.search, "i") };
        mQuery.$or = [
          { name: keyword },
          { description: keyword },
          { category: keyword },
          { tags: keyword }
        ];
      }

      return MongoProduct.find(mQuery).lean() as any;
    } else {
      let items = loadLocalDB().products;
      if (!filters.includeInactive) {
        items = items.filter(p => p.isActive);
      }
      if (filters.shop) {
        items = items.filter(p => p.shop === filters.shop);
      }
      if (filters.category) {
        items = items.filter(p => p.category.toLowerCase() === filters.category!.toLowerCase());
      }
      if (filters.featured !== undefined) {
        items = items.filter(p => p.featured === filters.featured);
      }
      if (filters.search) {
        const query = filters.search.toLowerCase();
        items = items.filter(
          p => p.name.toLowerCase().includes(query) || 
               p.description.toLowerCase().includes(query) ||
               p.tags.some(t => t.toLowerCase().includes(query)) ||
               p.category.toLowerCase().includes(query)
        );
      }
      return items;
    }
  },

  getProductById: async (id: string, includeInactive = false): Promise<Product | null> => {
    if (isMongo) {
      const query: any = { id };
      if (!includeInactive) query.isActive = true;
      return MongoProduct.findOne(query).lean() as any;
    } else {
      const item = loadLocalDB().products.find(p => p.id === id);
      if (!item) return null;
      if (!includeInactive && !item.isActive) return null;
      return item;
    }
  },

  createProduct: async (product: Product): Promise<Product> => {
    product.stockQuantity = product.stock;
    const thresh = product.lowStockThreshold !== undefined ? product.lowStockThreshold : 5;
    product.stockStatus = product.stock === 0 ? "out_of_stock" : (product.stock <= thresh ? "low_stock" : "in_stock");
    if (isMongo) {
      const doc = await MongoProduct.create(product);
      return doc.toObject() as any;
    } else {
      const db = loadLocalDB();
      db.products.push(product);
      saveLocalDB(db);
      return product;
    }
  },

  updateProduct: async (id: string, updates: Partial<Product>): Promise<Product | null> => {
    if (updates.stock !== undefined) {
      updates.stockQuantity = updates.stock;
      const thresh = updates.lowStockThreshold !== undefined ? updates.lowStockThreshold : 5;
      updates.stockStatus = updates.stock === 0 ? "out_of_stock" : (updates.stock <= thresh ? "low_stock" : "in_stock");
    }
    if (isMongo) {
      const doc = await MongoProduct.findOneAndUpdate({ id }, { $set: updates }, { returnDocument: 'after' }).lean() as any;
      return doc;
    } else {
      const db = loadLocalDB();
      const idx = db.products.findIndex(p => p.id === id);
      if (idx === -1) return null;
      db.products[idx] = { ...db.products[idx], ...updates };
      saveLocalDB(db);
      return db.products[idx];
    }
  },

  bulkUpsertProducts: async (products: Partial<Product>[]): Promise<{ createdCount: number; updatedCount: number; totalProcessed: number; errors: Array<{ row: number; error: string }> }> => {
    let createdCount = 0;
    let updatedCount = 0;
    const errors: Array<{ row: number; error: string }> = [];

    const prepareProduct = (p: Partial<Product>, index: number): Product => {
      const id = p.id || (p.sku ? "p_sku_" + String(p.sku).replace(/[^a-zA-Z0-9_-]/g, "_") : "p_" + Date.now() + "_" + index + "_" + Math.floor(Math.random() * 1000));
      const stock = p.stock !== undefined && !isNaN(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0;
      const lowStockThreshold = p.lowStockThreshold !== undefined ? Number(p.lowStockThreshold) : 5;
      const stockStatus = stock === 0 ? "out_of_stock" : (stock <= lowStockThreshold ? "low_stock" : "in_stock");
      
      return {
        id,
        sku: p.sku ? String(p.sku).trim() : undefined,
        name: p.name ? String(p.name).trim() : "Unnamed Product",
        description: p.description ? String(p.description).trim() : "",
        price: p.price !== undefined ? Number(p.price) : 0,
        discountPrice: p.discountPrice !== undefined ? Number(p.discountPrice) : 0,
        category: p.category ? String(p.category).trim() : "General",
        subcategory: p.subcategory ? String(p.subcategory).trim() : "",
        shop: (p.shop as any) || "stationery",
        stock,
        stockQuantity: stock,
        lowStockThreshold,
        stockStatus,
        brand: p.brand ? String(p.brand).trim() : "JANUZEN",
        unit: p.unit ? String(p.unit).trim() : "pc",
        pricePerPiece: p.pricePerPiece !== undefined ? Number(p.pricePerPiece) : (p.price !== undefined ? Number(p.price) : 0),
        piecesPerUnit: p.piecesPerUnit !== undefined ? Number(p.piecesPerUnit) : 1,
        totalUnitsAvailable: p.totalUnitsAvailable !== undefined ? Number(p.totalUnitsAvailable) : stock,
        image: p.image ? String(p.image).trim() : "https://images.unsplash.com/photo-1517842645767-c639042777db?w=600&auto=format&fit=crop",
        tags: Array.isArray(p.tags) ? p.tags : (p.tags ? String(p.tags).split(",").map(t => t.trim()) : []),
        featured: !!p.featured,
        isActive: p.isActive !== undefined ? !!p.isActive : true,
        seasonalBadge: typeof p.seasonalBadge === "string" ? p.seasonalBadge : ""
      };
    };

    if (isMongo) {
      const skus = products.map(p => p.sku).filter(Boolean) as string[];
      const ids = products.map(p => p.id).filter(Boolean) as string[];

      const filterConditions: any[] = [];
      if (skus.length > 0) filterConditions.push({ sku: { $in: skus } });
      if (ids.length > 0) filterConditions.push({ id: { $in: ids } });

      let existingSkuSet = new Set<string>();
      let existingIdSet = new Set<string>();

      if (filterConditions.length > 0) {
        const existingDocs = await MongoProduct.find({ $or: filterConditions }).select("sku id").lean();
        existingSkuSet = new Set(existingDocs.map((d: any) => d.sku).filter(Boolean));
        existingIdSet = new Set(existingDocs.map((d: any) => d.id));
      }

      const bulkOps: any[] = [];

      products.forEach((pRaw, idx) => {
        const p = prepareProduct(pRaw, idx);
        const isUpdate = (p.sku && existingSkuSet.has(p.sku)) || existingIdSet.has(p.id);
        
        if (isUpdate) {
          updatedCount++;
        } else {
          createdCount++;
        }

        const filterQuery: any = p.sku ? { sku: p.sku } : { id: p.id };

        bulkOps.push({
          updateOne: {
            filter: filterQuery,
            update: { $set: p },
            upsert: true
          }
        });
      });

      if (bulkOps.length > 0) {
        await MongoProduct.bulkWrite(bulkOps, { ordered: false });
      }
    } else {
      const db = loadLocalDB();
      
      products.forEach((pRaw, idx) => {
        const p = prepareProduct(pRaw, idx);
        let existingIdx = -1;
        
        if (p.sku) {
          existingIdx = db.products.findIndex(existing => existing.sku && existing.sku.trim().toLowerCase() === p.sku!.toLowerCase());
        }
        if (existingIdx === -1 && p.id) {
          existingIdx = db.products.findIndex(existing => existing.id === p.id);
        }

        if (existingIdx > -1) {
          db.products[existingIdx] = { ...db.products[existingIdx], ...p };
          updatedCount++;
        } else {
          db.products.push(p);
          createdCount++;
        }
      });

      saveLocalDB(db);
    }

    return {
      createdCount,
      updatedCount,
      totalProcessed: products.length,
      errors
    };
  },

  // Orders Methods
  getOrders: async (userId?: string): Promise<Order[]> => {
    if (isMongo) {
      const query = userId ? { userId } : {};
      return MongoOrder.find(query).sort({ createdAt: -1 }).lean() as any;
    } else {
      const orderList = loadLocalDB().orders;
      if (userId) {
        return orderList.filter(o => o.userId === userId);
      }
      return orderList;
    }
  },

  getOrderById: async (id: string): Promise<Order | null> => {
    if (isMongo) {
      const doc = await MongoOrder.findOne({ id }).lean() as any;
      return doc;
    } else {
      const db = loadLocalDB();
      const order = db.orders.find(o => o.id === id);
      return (order as any) || null;
    }
  },

  createOrder: async (order: Order): Promise<Order> => {
    if (!order.statusHistory || order.statusHistory.length === 0) {
      order.statusHistory = [
        {
          status: "placed",
          timestamp: new Date().toISOString(),
          note: "Order has been successfully placed."
        }
      ];
    }
    if (isMongo) {
      const doc = await MongoOrder.create(order);
      return doc.toObject() as any;
    } else {
      const db = loadLocalDB();
      db.orders.unshift(order);
      saveLocalDB(db);
      return order;
    }
  },

  updateOrderStatus: async (id: string, status: string, note?: string): Promise<Order | null> => {
    if (isMongo) {
      const orderDoc = await MongoOrder.findOne({ id });
      if (!orderDoc) return null;
      const order = orderDoc.toObject() as any;
      
      let stockAdjusted = order.stockAdjusted || false;
      const history = order.statusHistory || [];
      
      history.push({
        status,
        timestamp: new Date().toISOString(),
        note: note || `Order status updated to ${status}`
      });

      let hasStatusOverflow = false;
      if (history.length > 20) {
        hasStatusOverflow = true;
      }

      // Stock adjustment logic
      if (status.toLowerCase() === "confirmed" && !stockAdjusted) {
        for (const item of order.items || []) {
          const p = await MongoProduct.findOne({ id: item.productId });
          if (p) {
            const newStock = Math.max(0, p.stock - item.quantity);
            await MongoProduct.updateOne({ id: item.productId }, { 
              $set: { 
                stock: newStock,
                stockQuantity: newStock,
                stockStatus: newStock === 0 ? "out_of_stock" : (newStock <= (p.lowStockThreshold || 5) ? "low_stock" : "in_stock")
              }
            });
          }
        }
        stockAdjusted = true;
      } else if (status.toLowerCase() === "cancelled" && stockAdjusted) {
        for (const item of order.items || []) {
          const p = await MongoProduct.findOne({ id: item.productId });
          if (p) {
            const newStock = p.stock + item.quantity;
            await MongoProduct.updateOne({ id: item.productId }, { 
              $set: { 
                stock: newStock,
                stockQuantity: newStock,
                stockStatus: newStock === 0 ? "out_of_stock" : (newStock <= (p.lowStockThreshold || 5) ? "low_stock" : "in_stock")
              }
            });
          }
        }
        stockAdjusted = false;
      }

      const doc = await MongoOrder.findOneAndUpdate(
        { id },
        { $set: { status, statusHistory: history, stockAdjusted, hasStatusOverflow } },
        { returnDocument: 'after' }
      ).lean() as any;

      if (["delivered", "cancelled", "returned"].includes(status.toLowerCase())) {
        try {
          const { TrackingService } = await import("./services/trackingService");
          await TrackingService.deleteTracking(id);
        } catch (error) {
          console.error("Error cleaning up tracking model on order complete:", error);
        }
      }

      return doc;
    } else {
      const db = loadLocalDB();
      const idx = db.orders.findIndex(o => o.id === id);
      if (idx === -1) return null;
      const order = db.orders[idx] as any;
      
      let stockAdjusted = order.stockAdjusted || false;
      const history = order.statusHistory || [];
      
      history.push({
        status,
        timestamp: new Date().toISOString(),
        note: note || `Order status updated to ${status}`
      });

      let hasStatusOverflow = false;
      if (history.length > 20) {
        hasStatusOverflow = true;
      }

      // Stock adjustment logic
      if (status.toLowerCase() === "confirmed" && !stockAdjusted) {
        for (const item of order.items || []) {
          const pIdx = db.products.findIndex(p => p.id === item.productId);
          if (pIdx > -1) {
            const p = db.products[pIdx];
            const newStock = Math.max(0, p.stock - item.quantity);
            p.stock = newStock;
            p.stockQuantity = newStock;
            p.stockStatus = newStock === 0 ? "out_of_stock" : (newStock <= (p.lowStockThreshold || 5) ? "low_stock" : "in_stock");
          }
        }
        stockAdjusted = true;
      } else if (status.toLowerCase() === "cancelled" && stockAdjusted) {
        for (const item of order.items || []) {
          const pIdx = db.products.findIndex(p => p.id === item.productId);
          if (pIdx > -1) {
            const p = db.products[pIdx];
            const newStock = p.stock + item.quantity;
            p.stock = newStock;
            p.stockQuantity = newStock;
            p.stockStatus = newStock === 0 ? "out_of_stock" : (newStock <= (p.lowStockThreshold || 5) ? "low_stock" : "in_stock");
          }
        }
        stockAdjusted = false;
      }

      order.status = status as any;
      order.statusHistory = history;
      order.stockAdjusted = stockAdjusted;
      order.hasStatusOverflow = hasStatusOverflow;
      saveLocalDB(db);

      if (["delivered", "cancelled", "returned"].includes(status.toLowerCase())) {
        try {
          const { TrackingService } = await import("./services/trackingService");
          await TrackingService.deleteTracking(id);
        } catch (error) {
          console.error("Error cleaning up tracking store on order complete:", error);
        }
      }

      return order;
    }
  },

  updateOrderInvoiceEmailSent: async (id: string, sent = true): Promise<void> => {
    if (isMongo) {
      await MongoOrder.updateOne({ id }, { $set: { invoiceEmailSent: sent } });
    } else {
      const db = loadLocalDB();
      const idx = db.orders.findIndex(o => o.id === id);
      if (idx > -1) {
        (db.orders[idx] as any).invoiceEmailSent = sent;
        saveLocalDB(db);
      }
    }
  },

  // Messages Methods
  getMessages: async (): Promise<Message[]> => {
    if (isMongo) {
      return MongoMessage.find().sort({ createdAt: -1 }).lean() as any;
    } else {
      return loadLocalDB().messages;
    }
  },

  createMessage: async (msg: Message): Promise<Message> => {
    if (isMongo) {
      const doc = await MongoMessage.create(msg);
      return doc.toObject() as any;
    } else {
      const db = loadLocalDB();
      db.messages.unshift(msg);
      saveLocalDB(db);
      return msg;
    }
  },

  markMessageRead: async (id: string): Promise<Message | null> => {
    if (isMongo) {
      const doc = await MongoMessage.findOneAndUpdate({ id }, { $set: { isRead: true } }, { returnDocument: 'after' }).lean() as any;
      return doc;
    } else {
      const db = loadLocalDB();
      const idx = db.messages.findIndex(m => m.id === id);
      if (idx === -1) return null;
      db.messages[idx].isRead = true;
      saveLocalDB(db);
      return db.messages[idx];
    }
  },

  deleteMessage: async (id: string): Promise<boolean> => {
    if (isMongo) {
      const res = await MongoMessage.deleteOne({ id });
      return res.deletedCount > 0;
    } else {
      const db = loadLocalDB();
      const initialLength = db.messages.length;
      db.messages = db.messages.filter(m => m.id !== id);
      if (db.messages.length !== initialLength) {
        saveLocalDB(db);
        return true;
      }
      return false;
    }
  },

  // Newsletter Methods
  addNewsletter: async (email: string): Promise<boolean> => {
    const lowEmail = email.toLowerCase();
    if (isMongo) {
      try {
        await MongoNewsletter.create({ email: lowEmail });
        return true;
      } catch (err: any) {
        // duplicate key or other error
        if (err.code === 11000) return false; // already exists
        throw err;
      }
    } else {
      const db = loadLocalDB();
      if (db.newsletter.includes(lowEmail)) {
        return false;
      }
      db.newsletter.push(lowEmail);
      saveLocalDB(db);
      return true;
    }
  },

  getNewsletter: async (): Promise<string[]> => {
    if (isMongo) {
      const docs = await MongoNewsletter.find().lean() as any[];
      return docs.map(d => d.email);
    } else {
      return loadLocalDB().newsletter;
    }
  },

  decrementProductStock: async (productId: string, quantity: number): Promise<boolean> => {
    if (isMongo) {
      const res = await MongoProduct.updateOne(
        { id: productId, stock: { $geq: quantity } as any },
        { $inc: { stock: -quantity } }
      );
      return res.modifiedCount > 0;
    } else {
      const db = loadLocalDB();
      const p = db.products.find(prod => prod.id === productId);
      if (p && p.stock >= quantity) {
        p.stock -= quantity;
        saveLocalDB(db);
        return true;
      }
      return false;
    }
  },

  getCoupons: async (): Promise<Coupon[]> => {
    const db = loadLocalDB();
    return db.coupons || [];
  },

  createCoupon: async (coupon: Coupon): Promise<Coupon> => {
    const db = loadLocalDB();
    if (!db.coupons) db.coupons = [];
    db.coupons.push(coupon);
    saveLocalDB(db);
    return coupon;
  },

  updateCoupon: async (id: string, updates: Partial<Coupon>): Promise<Coupon | null> => {
    const db = loadLocalDB();
    if (!db.coupons) db.coupons = [];
    const idx = db.coupons.findIndex(c => c.id === id);
    if (idx === -1) return null;
    db.coupons[idx] = { ...db.coupons[idx], ...updates };
    saveLocalDB(db);
    return db.coupons[idx];
  },

  deleteCoupon: async (id: string): Promise<boolean> => {
    const db = loadLocalDB();
    if (!db.coupons) db.coupons = [];
    const initialLength = db.coupons.length;
    db.coupons = db.coupons.filter(c => c.id !== id);
    if (db.coupons.length !== initialLength) {
      saveLocalDB(db);
      return true;
    }
    return false;
  },

  getMarquee: async (): Promise<string> => {
    const db = loadLocalDB();
    return db.marquee || "";
  },

  updateMarquee: async (text: string): Promise<string> => {
    const db = loadLocalDB();
    db.marquee = text;
    saveLocalDB(db);
    return text;
  },

  getMarqueeSpeed: async (): Promise<number> => {
    const db = loadLocalDB();
    return db.marqueeSpeed !== undefined ? db.marqueeSpeed : 30;
  },

  updateMarqueeSpeed: async (speed: number): Promise<number> => {
    const db = loadLocalDB();
    db.marqueeSpeed = speed;
    saveLocalDB(db);
    return speed;
  },

  // Reviews Methods
  getReviews: async (productId?: string): Promise<Review[]> => {
    if (isMongo) {
      const q = productId ? { productId } : {};
      return MongoReview.find(q).sort({ createdAt: -1 }).lean() as any;
    } else {
      const db = loadLocalDB();
      const list = db.reviews || [];
      if (productId) {
        return list.filter(r => r.productId === productId);
      }
      return list;
    }
  },

  createReview: async (review: Review): Promise<Review> => {
    if (isMongo) {
      const doc = await MongoReview.create(review);
      return doc.toObject() as any;
    } else {
      const db = loadLocalDB();
      if (!db.reviews) db.reviews = [];
      db.reviews.unshift(review);
      saveLocalDB(db);
      return review;
    }
  },

  deleteReview: async (id: string): Promise<boolean> => {
    if (isMongo) {
      const res = await MongoReview.deleteOne({ id });
      return res.deletedCount > 0;
    } else {
      const db = loadLocalDB();
      if (!db.reviews) db.reviews = [];
      const len = db.reviews.length;
      db.reviews = db.reviews.filter(r => r.id !== id);
      if (db.reviews.length !== len) {
        saveLocalDB(db);
        return true;
      }
      return false;
    }
  },

  // Notifications Methods
  getNotifications: async (userId: string): Promise<Notification[]> => {
    if (isMongo) {
      return MongoNotification.find({ $or: [{ userId }, { userId: "all" }] })
        .sort({ createdAt: -1 })
        .limit(4)
        .lean() as any;
    } else {
      const db = loadLocalDB();
      const list = db.notifications || [];
      return list
        .filter(n => n.userId === userId || n.userId === "all")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 4);
    }
  },

  createNotification: async (notif: Notification): Promise<Notification> => {
    // 14 days default unread TTL for optimized MongoDB storage
    const fourteenDays = 14 * 24 * 60 * 60 * 1000;
    const expiry = new Date(Date.now() + fourteenDays);
    notif.expiresAt = expiry.toISOString();

    validateModelData("Notification", notif);

    if (isMongo) {
      const existing = await MongoNotification.findOne({ id: notif.id });
      if (existing) {
        Object.assign(existing, notif);
        existing.expiresAt = expiry;
        await existing.save();
        return existing.toObject() as any;
      }

      const doc = await MongoNotification.create({
        ...notif,
        expiresAt: expiry // convert to real Date object for Mongoose TTL index
      });

      // Optimize storage: Keep only the 4 most recent notifications for this specific customer
      if (notif.userId !== "all") {
        const userNotifs = await MongoNotification.find({ userId: notif.userId })
          .sort({ createdAt: -1 })
          .select("id")
          .lean();
        if (userNotifs.length > 4) {
          const idsToDelete = userNotifs.slice(4).map((n: any) => n.id);
          await MongoNotification.deleteMany({ id: { $in: idsToDelete } });
        }
      }

      return doc.toObject() as any;
    } else {
      const db = loadLocalDB();
      if (!db.notifications) db.notifications = [];
      const idx = db.notifications.findIndex(n => n.id === notif.id);
      if (idx !== -1) {
        db.notifications[idx] = { ...db.notifications[idx], ...notif };
      } else {
        db.notifications.unshift(notif);
      }

      // Optimize storage: Keep only the 4 most recent notifications for this specific customer
      if (notif.userId !== "all") {
        let count = 0;
        db.notifications = db.notifications.filter(n => {
          if (n.userId === notif.userId) {
            count++;
            return count <= 4;
          }
          return true;
        });
      }

      saveLocalDB(db);
      return notif;
    }
  },

  markNotificationRead: async (id: string): Promise<boolean> => {
    // 3 days read TTL for optimized MongoDB storage
    const threeDays = 3 * 24 * 60 * 60 * 1000;
    const expiry = new Date(Date.now() + threeDays);

    if (isMongo) {
      const res = await MongoNotification.updateOne({ id }, { $set: { isRead: true, expiresAt: expiry } });
      return res.modifiedCount > 0;
    } else {
      const db = loadLocalDB();
      if (!db.notifications) db.notifications = [];
      const item = db.notifications.find(n => n.id === id);
      if (item) {
        item.isRead = true;
        item.expiresAt = expiry.toISOString();
        saveLocalDB(db);
        return true;
      }
      return false;
    }
  },

  getWishlist: async (userId: string): Promise<WishlistItem[]> => {
    if (isMongo) {
      return MongoWishlist.find({ userId }).sort({ addedAt: -1 }).lean() as any;
    } else {
      const db = loadLocalDB();
      const list = db.wishlist || [];
      return list.filter(w => w.userId === userId);
    }
  },

  toggleWishlistItem: async (userId: string, productId: string, productType: 'stationery' | 'levra'): Promise<{ added: boolean; item?: WishlistItem }> => {
    if (isMongo) {
      const existing = await MongoWishlist.findOne({ userId, productId });
      if (existing) {
        await MongoWishlist.deleteOne({ id: existing.id });
        return { added: false };
      } else {
        const item: WishlistItem = {
          id: "w_" + Math.random().toString(36).substring(2, 11),
          userId,
          productId,
          productType,
          addedAt: new Date().toISOString()
        };
        await MongoWishlist.create(item);
        return { added: true, item };
      }
    } else {
      const db = loadLocalDB();
      if (!db.wishlist) db.wishlist = [];
      const idx = db.wishlist.findIndex(w => w.userId === userId && w.productId === productId);
      if (idx > -1) {
        db.wishlist.splice(idx, 1);
        saveLocalDB(db);
        return { added: false };
      } else {
        const item: WishlistItem = {
          id: "w_" + Math.random().toString(36).substring(2, 11),
          userId,
          productId,
          productType,
          addedAt: new Date().toISOString()
        };
        db.wishlist.push(item);
        saveLocalDB(db);
        return { added: true, item };
      }
    }
  },

  deleteUserWithData: async (userId: string): Promise<boolean> => {
    const res = await dbClient.purgeUser(userId);
    return res && !res.dryRun && res.counts.users > 0;
  },

  purgeUser: async (userId: string, options?: { dryRun?: boolean; purgedBy?: string }): Promise<any> => {
    const dryRun = options?.dryRun ?? false;
    const purgedBy = options?.purgedBy ?? "system";

    // 1. Gather Counts
    let counts = {
      users: 0,
      notifications: 0,
      wishlist: 0,
      reviews: 0,
      orders: 0,
      sessions: 0
    };

    if (isMongo) {
      counts.users = await MongoUser.countDocuments({ id: userId });
      counts.notifications = await MongoNotification.countDocuments({ userId });
      counts.wishlist = await MongoWishlist.countDocuments({ userId });
      counts.reviews = await MongoReview.countDocuments({ userId });
      counts.orders = await MongoOrder.countDocuments({ userId });
      counts.sessions = await MongoSession.countDocuments({ userId });
    } else {
      const db = loadLocalDB();
      counts.users = db.users.filter(u => u.id === userId).length;
      counts.notifications = (db.notifications || []).filter(n => n.userId === userId).length;
      counts.wishlist = (db.wishlist || []).filter(w => w.userId === userId).length;
      counts.reviews = (db.reviews || []).filter(r => r.userId === userId).length;
      counts.orders = db.orders.filter(o => o.userId === userId).length;
      counts.sessions = (db.sessions || []).filter(s => s.userId === userId).length;
    }

    if (dryRun) {
      return {
        dryRun: true,
        targetId: userId,
        targetType: "user",
        counts
      };
    }

    // 2. Perform Cascade Deletion
    if (isMongo) {
      let session: any = null;
      try {
        session = await mongoose.startSession();
        session.startTransaction();
        
        await MongoUser.deleteOne({ id: userId }).session(session);
        await MongoNotification.deleteMany({ userId }).session(session);
        await MongoWishlist.deleteMany({ userId }).session(session);
        await MongoReview.deleteMany({ userId }).session(session);
        await MongoOrder.deleteMany({ userId }).session(session);
        await MongoSession.deleteMany({ userId }).session(session);

        await session.commitTransaction();
      } catch (err: any) {
        if (session) {
          try { await session.abortTransaction(); } catch {}
        }
        if (err.message && (err.message.includes("transaction") || err.message.includes("session") || err.message.includes("replica set"))) {
          try {
            await MongoUser.deleteOne({ id: userId });
            await MongoNotification.deleteMany({ userId });
            await MongoWishlist.deleteMany({ userId });
            await MongoReview.deleteMany({ userId });
            await MongoOrder.deleteMany({ userId });
            await MongoSession.deleteMany({ userId });
          } catch (fbErr) {
            console.error(`🔴 CRITICAL CASCADE PURGE FAILURE for user id ${userId}:`, fbErr);
            throw fbErr;
          }
        } else {
          console.error(`🔴 Transaction cascade abort for user id ${userId}:`, err);
          throw err;
        }
      } finally {
        if (session) {
          session.endSession();
        }
      }

      // Add audit log
      await MongoAuditLog.create({
        id: "audit-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
        targetId: userId,
        targetType: "user",
        purgedBy,
        timestamp: new Date().toISOString(),
        counts
      });

    } else {
      // JSON DB Fallback path - Defined order with file-write locks (atomic load & save)
      try {
        const db = loadLocalDB();
        
        // Delete children first
        if (db.notifications) db.notifications = db.notifications.filter(n => n.userId !== userId);
        if (db.wishlist) db.wishlist = db.wishlist.filter(w => w.userId !== userId);
        if (db.reviews) db.reviews = db.reviews.filter(r => r.userId !== userId);
        db.orders = db.orders.filter(o => o.userId !== userId);
        if (db.sessions) db.sessions = db.sessions.filter(s => s.userId !== userId);
        
        // Parent last
        db.users = db.users.filter(u => u.id !== userId);
        delete db.passwords[userId];

        // Audit Log
        if (!db.auditLogs) db.auditLogs = [];
        db.auditLogs.push({
          id: "audit-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
          targetId: userId,
          targetType: "user",
          purgedBy,
          timestamp: new Date().toISOString(),
          counts
        });

        saveLocalDB(db);
      } catch (err) {
        console.error(`🔴 Fallback JSON CASCADE PURGE FAILURE for user id ${userId}:`, err);
        throw err;
      }
    }

    return {
      dryRun: false,
      targetId: userId,
      targetType: "user",
      counts
    };
  },

  purgeProduct: async (productId: string, options?: { dryRun?: boolean; purgedBy?: string }): Promise<any> => {
    const dryRun = options?.dryRun ?? false;
    const purgedBy = options?.purgedBy ?? "system";

    // 1. Gather Counts
    let counts = {
      products: 0,
      reviews: 0,
      wishlist: 0
    };

    if (isMongo) {
      counts.products = await MongoProduct.countDocuments({ id: productId });
      counts.reviews = await MongoReview.countDocuments({ productId });
      counts.wishlist = await MongoWishlist.countDocuments({ productId });
    } else {
      const db = loadLocalDB();
      counts.products = db.products.filter(p => p.id === productId).length;
      counts.reviews = (db.reviews || []).filter(r => r.productId === productId).length;
      counts.wishlist = (db.wishlist || []).filter(w => w.productId === productId).length;
    }

    if (dryRun) {
      return {
        dryRun: true,
        targetId: productId,
        targetType: "product",
        counts
      };
    }

    // 2. Perform Cascade Deletion
    if (isMongo) {
      let session: any = null;
      try {
        session = await mongoose.startSession();
        session.startTransaction();
        
        await MongoProduct.deleteOne({ id: productId }).session(session);
        await MongoReview.deleteMany({ productId }).session(session);
        await MongoWishlist.deleteMany({ productId }).session(session);

        await session.commitTransaction();
      } catch (err: any) {
        if (session) {
          try { await session.abortTransaction(); } catch {}
        }
        if (err.message && (err.message.includes("transaction") || err.message.includes("session") || err.message.includes("replica set"))) {
          try {
            await MongoProduct.deleteOne({ id: productId });
            await MongoReview.deleteMany({ productId });
            await MongoWishlist.deleteMany({ productId });
          } catch (fbErr) {
            console.error(`🔴 CRITICAL PRODUCT CASCADE PURGE FAILURE for product id ${productId}:`, fbErr);
            throw fbErr;
          }
        } else {
          console.error(`🔴 Transaction cascade abort for product id ${productId}:`, err);
          throw err;
        }
      } finally {
        if (session) {
          session.endSession();
        }
      }

      // Add audit log
      await MongoAuditLog.create({
        id: "audit-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
        targetId: productId,
        targetType: "product",
        purgedBy,
        timestamp: new Date().toISOString(),
        counts
      });

    } else {
      try {
        const db = loadLocalDB();
        
        // Children first
        if (db.reviews) db.reviews = db.reviews.filter(r => r.productId !== productId);
        if (db.wishlist) db.wishlist = db.wishlist.filter(w => w.productId !== productId);
        
        // Parent last
        db.products = db.products.filter(p => p.id !== productId);

        // Audit Log
        if (!db.auditLogs) db.auditLogs = [];
        db.auditLogs.push({
          id: "audit-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
          targetId: productId,
          targetType: "product",
          purgedBy,
          timestamp: new Date().toISOString(),
          counts
        });

        saveLocalDB(db);
      } catch (err) {
        console.error(`🔴 Fallback JSON PRODUCT CASCADE PURGE FAILURE for product id ${productId}:`, err);
        throw err;
      }
    }

    return {
      dryRun: false,
      targetId: productId,
      targetType: "product",
      counts
    };
  },

  createSession: async (userId: string, userName: string, userEmail: string, token: string): Promise<any> => {
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(Date.now() + sevenDays);
    const sessionDoc = {
      id: "sess-" + Date.now() + "-" + Math.random().toString(36).substr(2, 9),
      userId,
      userName,
      userEmail,
      token,
      createdAt: new Date(),
      expiresAt: expiresAt
    };

    validateModelData("Session", sessionDoc);

    if (isMongo) {
      await MongoSession.create(sessionDoc);
    } else {
      const db = loadLocalDB();
      if (!db.sessions) db.sessions = [];
      db.sessions.push({
        ...sessionDoc,
        createdAt: sessionDoc.createdAt.toISOString() as any,
        expiresAt: sessionDoc.expiresAt.toISOString() as any
      });
      saveLocalDB(db);
    }
    return sessionDoc;
  },

  getAuditLogs: async (): Promise<any[]> => {
    if (isMongo) {
      return MongoAuditLog.find().sort({ timestamp: -1 }).lean() as any;
    } else {
      return (loadLocalDB().auditLogs || []).slice().reverse();
    }
  },

  getStorageUsage: async (): Promise<any> => {
    let totalSize = 0;
    let indexSize = 0;
    const breakdown = [];
    const dbCap = 536870912; // 512MB in bytes

    if (isMongo) {
      try {
        const dbStats = await mongoose.connection.db.command({ dbStats: 1 });
        totalSize = dbStats.dataSize || dbStats.storageSize || 0;
        indexSize = dbStats.indexSize || 0;
      } catch (e) {
        totalSize = 0;
      }

      const list = [
        { name: "Users", model: MongoUser },
        { name: "Products", model: MongoProduct },
        { name: "Orders", model: MongoOrder },
        { name: "Wishlist", model: MongoWishlist },
        { name: "Messages", model: MongoMessage },
        { name: "Newsletter", model: MongoNewsletter },
        { name: "Reviews", model: MongoReview },
        { name: "Notifications", model: MongoNotification },
        { name: "Sessions", model: MongoSession },
        { name: "CouponUsages", model: MongoCouponUsage },
        { name: "AuditLogs", model: MongoAuditLog }
      ];

      let calculatedTotal = 0;
      for (const col of list) {
        try {
          const count = await col.model.countDocuments();
          let size = count * 512; // 0.5KB standard estimate
          if (col.name === "Products" || col.name === "Orders") size = count * 1024; // 1KB estimate
          calculatedTotal += size;
          breakdown.push({
            name: col.name,
            count,
            sizeBytes: size,
            growthPattern: ["Notifications", "Sessions", "AuditLogs", "CouponUsages"].includes(col.name) 
              ? "Grows per event (unbounded)" 
              : "Grows per entity (stable)"
          });
        } catch (err) {
          breakdown.push({ name: col.name, count: 0, sizeBytes: 0, growthPattern: "unknown" });
        }
      }
      if (totalSize === 0) totalSize = calculatedTotal;
    } else {
      const fs = require("fs");
      if (fs.existsSync(DB_FILE)) {
        const statsFile = fs.statSync(DB_FILE);
        totalSize = statsFile.size;
      } else {
        totalSize = 0;
      }
      indexSize = 0;

      const db = loadLocalDB();
      const list = [
        { name: "Users", data: db.users || [] },
        { name: "Products", data: db.products || [] },
        { name: "Orders", data: db.orders || [] },
        { name: "Wishlist", data: db.wishlist || [] },
        { name: "Messages", data: db.messages || [] },
        { name: "Newsletter", data: db.newsletter || [] },
        { name: "Reviews", data: db.reviews || [] },
        { name: "Notifications", data: db.notifications || [] },
        { name: "Sessions", data: db.sessions || [] },
        { name: "CouponUsages", data: db.couponUsages || [] },
        { name: "AuditLogs", data: db.auditLogs || [] }
      ];

      for (const col of list) {
        const sizeBytes = Buffer.byteLength(JSON.stringify(col.data), "utf-8");
        breakdown.push({
          name: col.name,
          count: col.data.length,
          sizeBytes,
          growthPattern: ["Notifications", "Sessions", "AuditLogs", "CouponUsages"].includes(col.name) 
            ? "Grows per event (unbounded)" 
            : "Grows per entity (stable)"
        });
      }
    }

    const percentOfCap = Math.round((totalSize / dbCap) * 10000) / 100;
    return {
      databaseMode: isMongo ? "MongoDB Connected Cluster" : "Local JSON Offline Database",
      totalSizeBytes: totalSize,
      indexSizeBytes: indexSize,
      limitBytes: dbCap,
      percentOfCap,
      breakdown
    };
  },

  runStorageRetention: async (): Promise<{ notificationPurged: number, sessionPurged: number, couponUsagePurged: number }> => {
    let notificationPurged = 0;
    let sessionPurged = 0;
    let couponUsagePurged = 0;

    const now = new Date();

    if (isMongo) {
      const notifRes = await MongoNotification.deleteMany({ expiresAt: { $lte: now } });
      const sessRes = await MongoSession.deleteMany({ expiresAt: { $lte: now } });
      
      const oneEightyDaysAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
      const couponRes = await MongoCouponUsage.deleteMany({ redeemedAt: { $lte: oneEightyDaysAgo } });

      notificationPurged = notifRes.deletedCount || 0;
      sessionPurged = sessRes.deletedCount || 0;
      couponUsagePurged = couponRes.deletedCount || 0;
    } else {
      const db = loadLocalDB();
      const initialNotifLen = (db.notifications || []).length;
      const initialSessLen = (db.sessions || []).length;
      const initialCouponLen = (db.couponUsages || []).length;

      db.notifications = (db.notifications || []).filter(n => {
        const expiry = n.expiresAt ? new Date(n.expiresAt) : null;
        return !expiry || expiry > now;
      });

      db.sessions = (db.sessions || []).filter(s => {
        const expiry = s.expiresAt ? new Date(s.expiresAt) : null;
        return !expiry || expiry > now;
      });

      const oneEightyDaysAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
      db.couponUsages = (db.couponUsages || []).filter(c => {
        const redeemed = c.redeemedAt ? new Date(c.redeemedAt) : null;
        return !redeemed || redeemed > oneEightyDaysAgo;
      });

      notificationPurged = initialNotifLen - db.notifications.length;
      sessionPurged = initialSessLen - db.sessions.length;
      couponUsagePurged = initialCouponLen - db.couponUsages.length;

      saveLocalDB(db);
    }

    try {
      await dbClient.deleteExpiredAdvertisements();
    } catch (e) {
      console.error("[RETENTION] Failed to clean expired advertisements:", e);
    }

    return {
      notificationPurged,
      sessionPurged,
      couponUsagePurged
    };
  },

  saveSubscription: async (sub: PushSubscription): Promise<PushSubscription> => {
    if (isMongo) {
      await MongoPushSubscription.findOneAndUpdate(
        { endpoint: sub.endpoint },
        sub,
        { upsert: true, returnDocument: "after" }
      );
      return sub;
    } else {
      const db = loadLocalDB();
      if (!db.pushSubscriptions) db.pushSubscriptions = [];
      const idx = db.pushSubscriptions.findIndex(s => s.endpoint === sub.endpoint);
      if (idx > -1) {
        db.pushSubscriptions[idx] = sub;
      } else {
        db.pushSubscriptions.push(sub);
      }
      saveLocalDB(db);
      return sub;
    }
  },

  getAllSubscriptions: async (): Promise<PushSubscription[]> => {
    if (isMongo) {
      return await MongoPushSubscription.find({});
    } else {
      const db = loadLocalDB();
      return db.pushSubscriptions || [];
    }
  },

  deleteSubscription: async (endpoint: string): Promise<boolean> => {
    if (isMongo) {
      const res = await MongoPushSubscription.deleteOne({ endpoint });
      return (res.deletedCount || 0) > 0;
    } else {
      const db = loadLocalDB();
      if (!db.pushSubscriptions) db.pushSubscriptions = [];
      const initialLen = db.pushSubscriptions.length;
      db.pushSubscriptions = db.pushSubscriptions.filter(s => s.endpoint !== endpoint);
      saveLocalDB(db);
      return initialLen > db.pushSubscriptions.length;
    }
  },

  deleteSubscriptionByToken: async (token: string): Promise<boolean> => {
    if (isMongo) {
      const res = await MongoPushSubscription.deleteMany({ $or: [{ endpoint: token }, { fcmToken: token }] });
      return (res.deletedCount || 0) > 0;
    } else {
      const db = loadLocalDB();
      if (!db.pushSubscriptions) db.pushSubscriptions = [];
      const initialLen = db.pushSubscriptions.length;
      db.pushSubscriptions = db.pushSubscriptions.filter(s => s.endpoint !== token && s.fcmToken !== token);
      saveLocalDB(db);
      return initialLen > db.pushSubscriptions.length;
    }
  },

  updateSubscriptionToken: async (oldToken: string, newToken: string, userId?: string, deviceInfo?: string): Promise<boolean> => {
    const updatedAt = new Date().toISOString();
    if (isMongo) {
      const res = await MongoPushSubscription.findOneAndUpdate(
        { $or: [{ endpoint: oldToken }, { fcmToken: oldToken }] },
        { endpoint: newToken, fcmToken: newToken, type: "fcm", updatedAt, ...(userId ? { userId } : {}), ...(deviceInfo ? { deviceInfo } : {}) },
        { returnDocument: "after" }
      );
      if (!res) {
        // If not found, insert a new record
        await MongoPushSubscription.create({
          id: Math.random().toString(36).substring(2, 11),
          userId: userId || "anonymous",
          endpoint: newToken,
          fcmToken: newToken,
          type: "fcm",
          deviceInfo: deviceInfo || "Web Client",
          createdAt: updatedAt,
          updatedAt
        });
      }
      return true;
    } else {
      const db = loadLocalDB();
      if (!db.pushSubscriptions) db.pushSubscriptions = [];
      const idx = db.pushSubscriptions.findIndex(s => s.endpoint === oldToken || s.fcmToken === oldToken);
      if (idx > -1) {
        db.pushSubscriptions[idx].endpoint = newToken;
        db.pushSubscriptions[idx].fcmToken = newToken;
        db.pushSubscriptions[idx].type = "fcm";
        db.pushSubscriptions[idx].updatedAt = updatedAt;
        if (userId) db.pushSubscriptions[idx].userId = userId;
        if (deviceInfo) db.pushSubscriptions[idx].deviceInfo = deviceInfo;
      } else {
        db.pushSubscriptions.push({
          id: Math.random().toString(36).substring(2, 11),
          userId: userId || "anonymous",
          endpoint: newToken,
          fcmToken: newToken,
          type: "fcm",
          deviceInfo: deviceInfo || "Web Client",
          createdAt: updatedAt,
          updatedAt
        });
      }
      saveLocalDB(db);
      return true;
    }
  },

  createAdvertisement: async (ad: Advertisement): Promise<Advertisement> => {
    if (isMongo) {
      const newAd = new MongoAdvertisement(ad);
      await newAd.save();
      return ad;
    } else {
      const db = loadLocalDB();
      if (!db.advertisements) db.advertisements = [];
      db.advertisements.push(ad);
      saveLocalDB(db);
      return ad;
    }
  },

  getActiveAdvertisements: async (): Promise<Advertisement[]> => {
    if (isMongo) {
      return await MongoAdvertisement.find({}).sort({ sentAt: -1 });
    } else {
      const db = loadLocalDB();
      const ads = db.advertisements || [];
      return [...ads].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
    }
  },

  deleteExpiredAdvertisements: async (): Promise<number> => {
    const now = new Date().toISOString();
    if (isMongo) {
      const res = await MongoAdvertisement.deleteMany({ expiresAt: { $lte: now } });
      return res.deletedCount || 0;
    } else {
      const db = loadLocalDB();
      if (!db.advertisements) db.advertisements = [];
      const initialLen = db.advertisements.length;
      db.advertisements = db.advertisements.filter(ad => ad.expiresAt > now);
      const deletedCount = initialLen - db.advertisements.length;
      if (deletedCount > 0) {
        saveLocalDB(db);
      }
      return deletedCount;
    }
  },

  createPaymentRecord: async (record: PaymentRecord): Promise<PaymentRecord> => {
    if (isMongo) {
      const newRec = new MongoPaymentRecord(record);
      await newRec.save();
      return record;
    } else {
      const db = loadLocalDB();
      if (!db.paymentRecords) db.paymentRecords = [];
      db.paymentRecords.push(record);
      saveLocalDB(db);
      return record;
    }
  },

  getPaymentRecordById: async (id: string): Promise<PaymentRecord | null> => {
    if (isMongo) {
      return await MongoPaymentRecord.findOne({ id }).lean() as any;
    } else {
      const db = loadLocalDB();
      const list = db.paymentRecords || [];
      return list.find(r => r.id === id) || null;
    }
  },

  getPaymentRecordByRazorpayOrderId: async (razorpayOrderId: string): Promise<PaymentRecord | null> => {
    if (isMongo) {
      return await MongoPaymentRecord.findOne({ razorpayOrderId }).lean() as any;
    } else {
      const db = loadLocalDB();
      const list = db.paymentRecords || [];
      return list.find(r => r.razorpayOrderId === razorpayOrderId) || null;
    }
  },

  getPaymentRecordsByUserId: async (userId: string): Promise<PaymentRecord[]> => {
    if (isMongo) {
      return await MongoPaymentRecord.find({ userId }).sort({ timestamp: -1 }).lean() as any;
    } else {
      const db = loadLocalDB();
      const list = db.paymentRecords || [];
      return list.filter(r => r.userId === userId).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    }
  },

  updatePaymentRecord: async (id: string, updates: Partial<PaymentRecord>): Promise<PaymentRecord | null> => {
    if (isMongo) {
      return await MongoPaymentRecord.findOneAndUpdate({ id }, { $set: updates }, { returnDocument: "after" }).lean() as any;
    } else {
      const db = loadLocalDB();
      if (!db.paymentRecords) db.paymentRecords = [];
      const idx = db.paymentRecords.findIndex(r => r.id === id);
      if (idx === -1) return null;
      db.paymentRecords[idx] = { ...db.paymentRecords[idx], ...updates };
      saveLocalDB(db);
      return db.paymentRecords[idx];
    }
  }
};
