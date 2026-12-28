export type AccountStatus = "active" | "pending_phone_verification" | "suspended";
export type UserRole = "customer" | "admin" | "superadmin";

export function isAdminRole(role?: string | null): boolean {
  return role === "admin" || role === "superadmin";
}

export function isSuperadminRole(role?: string | null): boolean {
  return role === "superadmin";
}

export interface User {
  id: string;
  supabaseUid?: string;
  firebaseUid?: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  phone?: string;
  phoneVerified?: boolean;
  role: UserRole;
  accountStatus?: AccountStatus;
  authProviders?: string[];
  legacyAccount?: boolean;
  signupBonusAwardedAt?: string;
  welcomeOfferRedeemedAt?: string;
  address?: string;
  image?: string;
  securityQuestion?: string;
  securityAnswer?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminInvitation {
  id: string;
  email: string;
  phone: string;
  role: "admin" | "superadmin";
  invitedBy: string;
  invitedByEmail?: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: string;
  createdAt: string;
  acceptedAt?: string;
  acceptedByUserId?: string;
  revokedAt?: string;
  revokedBy?: string;
}

export interface ProductOption {
  name: string;
  price: number;
}

export type SeasonalBadgeType =
  | ""
  | "Christmas Pick"
  | "Holiday Special"
  | "Perfect Gift"
  | "Festive Collection";

export interface SantaOffer {
  id: string;
  message: string;
  badge?: string;
  ctaLabel?: string;
  targetPage?: "stationery" | "levra" | "home" | "contact";
  active: boolean;
}

export interface SeasonalConfig {
  christmasMode: boolean;
  snowfallEnabled: boolean;
  festiveDecorationsEnabled: boolean;
  christmasHeroEnabled: boolean;
  festiveCursorEnabled: boolean;
  peekingSantaEnabled: boolean;
  santaOffers: SantaOffer[];
}

export type RewardCalculationBasis = "mrp" | "selling_price" | "actual_paid";
export type RewardRateType = "per_100" | "per_1" | "fixed" | "percentage";
export type RewardRoundingPolicy = "floor" | "round" | "ceil";

export interface ProductRewardSettings {
  enabled?: boolean;
  explicitlyExcluded?: boolean;
  basis?: RewardCalculationBasis | "";
  rateType?: RewardRateType | "";
  rateValue?: number;
  fixedPoints?: number;
  maxPointsPerProduct?: number | null;
}

export interface CategoryRewardRule {
  category: string;
  shop?: "stationery" | "levra" | "all";
  enabled: boolean;
  explicitlyExcluded: boolean;
  basis?: RewardCalculationBasis | "";
  rateType?: RewardRateType | "";
  rateValue?: number;
  fixedPoints?: number;
  maxPointsPerProduct?: number | null;
}

export interface RewardsConfig {
  enabled: boolean;
  defaultBasis: RewardCalculationBasis;
  defaultRateType: RewardRateType;
  defaultRateValue: number;
  defaultFixedPoints: number;
  roundingPolicy: RewardRoundingPolicy;
  minEligiblePurchaseAmount: number;
  maxPointsPerProduct: number | null;
  maxPointsPerOrder: number | null;
  pointValueInr: number;
  redemptionEnabled: boolean;
  maxRedemptionPercentOfOrder: number;
  minPointsToRedeem: number;
  excludedCategories: string[];
  categoryRules: CategoryRewardRule[];
}

export interface RewardLineBreakdown {
  productId: string;
  productName: string;
  category: string;
  shop: "stationery" | "levra";
  quantity: number;
  mrpUnit: number;
  sellingUnit: number;
  lineMrpTotal: number;
  lineSellingTotal: number;
  allocatedCouponDiscount: number;
  allocatedRedeemedDiscount: number;
  eligibleAmount: number;
  basisUsed: RewardCalculationBasis;
  rateTypeUsed: RewardRateType;
  rateValueUsed: number;
  fixedPointsUsed: number;
  roundingPolicy: RewardRoundingPolicy;
  ruleSource: "mandatory_exclusion" | "product_override" | "category_rule" | "global_default" | "program_disabled";
  excluded: boolean;
  exclusionReason?: string;
  rawPoints: number;
  pointsBeforeOrderCap: number;
  earnedPoints: number;
  maxProductCapApplied: boolean;
}

export interface OrderRewardsSummary {
  programEnabled: boolean;
  eligibleSubtotal: number;
  excludedSubtotal: number;
  minEligiblePurchaseAmount: number;
  belowMinPurchase: boolean;
  totalPointsBeforeOrderCap: number;
  orderCapApplied: boolean;
  maxPointsPerOrder: number | null;
  totalEarnedPoints: number;
  redeemedPoints: number;
  loyaltyDiscountInr: number;
  maxRedeemablePoints: number;
  pointValueInr: number;
  roundingPolicy: RewardRoundingPolicy;
  basisBreakdown: Record<RewardCalculationBasis, number>;
  eligibleItems: RewardLineBreakdown[];
  excludedItems: RewardLineBreakdown[];
  lines: RewardLineBreakdown[];
  calculatedAt?: string;
}

export interface RewardTransaction {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  orderId?: string;
  orderCode?: string;
  type: "earn" | "redeem" | "reversal" | "adjustment";
  points: number;
  balanceAfter: number;
  description: string;
  idempotencyKey?: string;
  createdAt: string;
  metadata?: {
    ruleSnapshot?: Partial<RewardsConfig>;
    pointValueInr?: number;
    basisBreakdown?: Record<RewardCalculationBasis, number>;
    loyaltyDiscountInr?: number;
    lineItems?: RewardLineBreakdown[];
    orderTotal?: number;
    couponDiscount?: number;
  };
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  mrp?: number;
  category: string;
  shop: 'stationery' | 'levra';
  stock: number;
  stockQuantity?: number;
  lowStockThreshold?: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  image: string;
  tags: string[];
  featured: boolean;
  isActive: boolean;
  options?: ProductOption[];
  brand?: string;
  pricePerPiece?: number;
  piecesPerUnit?: number;
  totalUnitsAvailable?: number;
  sku?: string;
  subcategory?: string;
  discountPrice?: number;
  unit?: string;
  seasonalBadge?: SeasonalBadgeType;
  rewardSettings?: ProductRewardSettings;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  mrp?: number;
  quantity: number;
  image: string;
  shop: 'stationery' | 'levra';
  selectedOption?: ProductOption;
}

export interface ShippingAddress {
  fullName: string;
  addressLine: string;
  city: string;
  postalCode: string;
  phone: string;
}

export interface OrderTotals {
  subtotal: number;
  discount?: number;
  loyaltyDiscount?: number;
  redeemedPoints?: number;
  shipping: number;
  tax: number;
  total: number;
}

export interface OrderStatusLog {
  status: string;
  timestamp: string;
  note?: string;
}

export interface Order {
  id: string;
  orderId: string;
  userId: string;
  userName: string;
  userEmail: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  totals: OrderTotals;
  status: 'Pending' | 'Dispatched' | 'Delivered' | 'Cancelled' | 'placed' | 'confirmed' | 'processing' | 'dispatched' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned';
  statusHistory?: OrderStatusLog[];
  paymentMethod: string;
  createdAt: string;
  hasStatusOverflow?: boolean;
  deliveryOTP?: string;
  invoiceEmailSent?: boolean;
  rewardsSummary?: OrderRewardsSummary;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  productType: 'stationery' | 'levra';
  addedAt: string;
}

export interface Message {
  id: string;
  name: string;
  email: string;
  subject: string;
  shop: 'stationery' | 'levra' | 'general';
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minBasketValue: number;
  isActive: boolean;
  firstOrderOnly?: boolean;
  onePerPhone?: boolean;
}

export interface OfferRedemption {
  id: string;
  offerKey: string;
  phoneNormalized: string;
  userId: string;
  orderId?: string;
  createdAt: string;
  metadata?: Record<string, any>;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  userImage?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  expiresAt?: string;
}

export interface Session {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  token: string;
  createdAt: string;
  expiresAt: string;
}

export interface CouponUsage {
  id: string;
  couponId: string;
  couponCode: string;
  userId: string;
  orderId: string;
  redeemedAt: string;
}

export interface AuditLog {
  id: string;
  targetId: string;
  targetType: "user" | "product";
  purgedBy: string;
  timestamp: string;
  counts: Record<string, number>;
}

export interface PushSubscription {
  id: string;
  userId?: string;        // optional — works for both logged-in and anonymous visitors
  endpoint: string;       // Push URL or FCM Registration Token
  fcmToken?: string;      // Explicit FCM Token string
  type?: "vapid" | "fcm"; // Discriminator between Web Push and FCM
  deviceInfo?: string;    // Client user agent / device info
  keys?: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface Advertisement {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  linkUrl?: string;        // where clicking the notification takes the user
  sentAt: string;          // when it was actually pushed out
  scheduledFor?: string;   // if scheduled, when it should fire
  status: "sent" | "scheduled" | "failed";
  recipientCount: number;
  expiresAt: string;       // sentAt/scheduledFor + 48 hours — for auto-cleanup
}

export interface PaymentRecord {
  id: string; // internal payment record ID, e.g. "pay_rec_" + Date.now()
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  orderId?: string; // internal JANUZEN order ID
  userId: string;
  userName?: string;
  userEmail?: string;
  amount: number;
  currency: string;
  paymentMethod?: string; // "card" | "upi" | "netbanking" | "wallet" | "emi" | "paylater" | "cod" | string
  status: "Created" | "Pending" | "Authorized" | "Captured" | "Processing" | "Success" | "Failed" | "Cancelled" | "Expired" | "Refunded" | "Partially Refunded" | "Disputed" | string;
  verificationStatus: "Verified" | "Unverified" | "Failed" | "Pending_Confirmation" | "COD_Confirmed" | string;
  refundStatus?: "None" | "Initiated" | "Processed" | "Failed" | string;
  timestamp: string;
  failureReason?: string;
  webhookEvents?: Array<{ event: string; timestamp: string; payload?: any }>;
  retryCount?: number;
  debitedButUnconfirmed?: boolean;
}


