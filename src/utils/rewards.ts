import type {
  CategoryRewardRule,
  OrderRewardsSummary,
  Product,
  ProductRewardSettings,
  RewardCalculationBasis,
  RewardLineBreakdown,
  RewardRateType,
  RewardRoundingPolicy,
  RewardsConfig,
} from "../types";

export const DEFAULT_REWARDS_CONFIG: RewardsConfig = {
  enabled: true,
  defaultBasis: "mrp",
  defaultRateType: "per_100",
  defaultRateValue: 5,
  defaultFixedPoints: 10,
  roundingPolicy: "floor",
  minEligiblePurchaseAmount: 0,
  maxPointsPerProduct: null,
  maxPointsPerOrder: null,
  pointValueInr: 1,
  redemptionEnabled: true,
  maxRedemptionPercentOfOrder: 50,
  minPointsToRedeem: 10,
  excludedCategories: [],
  categoryRules: [],
};

const VALID_BASES = new Set<RewardCalculationBasis>(["mrp", "selling_price", "actual_paid"]);
const VALID_RATE_TYPES = new Set<RewardRateType>(["per_100", "per_1", "fixed", "percentage"]);
const VALID_ROUNDING = new Set<RewardRoundingPolicy>(["floor", "round", "ceil"]);

export const BASIS_LABELS: Record<RewardCalculationBasis, string> = {
  mrp: "MRP-Based",
  selling_price: "Selling Price-Based",
  actual_paid: "Actual Eligible Paid",
};

export const RATE_TYPE_LABELS: Record<RewardRateType, string> = {
  per_100: "Points per ₹100",
  per_1: "Points per ₹1",
  fixed: "Fixed Points / Item",
  percentage: "Percentage (%)",
};

export const ROUNDING_LABELS: Record<RewardRoundingPolicy, string> = {
  floor: "Round Down (Floor)",
  round: "Nearest Whole Point",
  ceil: "Round Up (Ceil)",
};

export const RULE_SOURCE_LABELS: Record<RewardLineBreakdown["ruleSource"], string> = {
  mandatory_exclusion: "Mandatory Exclusion",
  product_override: "Product Override",
  category_rule: "Category Rule",
  global_default: "Global Default",
  program_disabled: "Program Disabled",
};

function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.max(0, Math.round(amount * 100));
}

function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

function toSafeNumber(val: unknown, fallback: number, min = 0, max = 1_000_000): number {
  const num = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function toOptionalCap(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Math.floor(Number(val));
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(1_000_000, num);
}

export function normalizeCategoryKey(category: string): string {
  return String(category || "").trim().toLowerCase();
}

export function sanitizeProductRewardSettings(raw: unknown): ProductRewardSettings | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const input = raw as Record<string, unknown>;
  const basis = VALID_BASES.has(input.basis as RewardCalculationBasis)
    ? (input.basis as RewardCalculationBasis)
    : "";
  const rateType = VALID_RATE_TYPES.has(input.rateType as RewardRateType)
    ? (input.rateType as RewardRateType)
    : "";

  const out: ProductRewardSettings = {};
  if (typeof input.enabled === "boolean") out.enabled = input.enabled;
  if (typeof input.explicitlyExcluded === "boolean") out.explicitlyExcluded = input.explicitlyExcluded;
  if (basis) out.basis = basis;
  if (rateType) out.rateType = rateType;
  if (input.rateValue !== undefined && input.rateValue !== "") {
    out.rateValue = toSafeNumber(input.rateValue, 0, 0, 10000);
  }
  if (input.fixedPoints !== undefined && input.fixedPoints !== "") {
    out.fixedPoints = Math.floor(toSafeNumber(input.fixedPoints, 0, 0, 100000));
  }
  if (input.maxPointsPerProduct !== undefined) {
    out.maxPointsPerProduct = toOptionalCap(input.maxPointsPerProduct);
  }
  return out;
}

export function sanitizeCategoryRewardRule(raw: unknown): CategoryRewardRule | null {
  if (!raw || typeof raw !== "object") return null;
  const input = raw as Record<string, unknown>;
  const category = String(input.category || "").trim().slice(0, 100);
  if (!category) return null;

  const shop =
    input.shop === "stationery" || input.shop === "levra" || input.shop === "all"
      ? input.shop
      : "all";
  const basis = VALID_BASES.has(input.basis as RewardCalculationBasis)
    ? (input.basis as RewardCalculationBasis)
    : "";
  const rateType = VALID_RATE_TYPES.has(input.rateType as RewardRateType)
    ? (input.rateType as RewardRateType)
    : "";

  return {
    category,
    shop,
    enabled: typeof input.enabled === "boolean" ? input.enabled : true,
    explicitlyExcluded: typeof input.explicitlyExcluded === "boolean" ? input.explicitlyExcluded : false,
    basis,
    rateType,
    rateValue:
      input.rateValue !== undefined && input.rateValue !== ""
        ? toSafeNumber(input.rateValue, 0, 0, 10000)
        : undefined,
    fixedPoints:
      input.fixedPoints !== undefined && input.fixedPoints !== ""
        ? Math.floor(toSafeNumber(input.fixedPoints, 0, 0, 100000))
        : undefined,
    maxPointsPerProduct: toOptionalCap(input.maxPointsPerProduct),
  };
}

export function sanitizeRewardsConfig(raw: unknown): RewardsConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_REWARDS_CONFIG,
      excludedCategories: [],
      categoryRules: [],
    };
  }
  const input = raw as Record<string, unknown>;
  const excludedSet = new Set<string>();
  const excludedCategories: string[] = [];
  if (Array.isArray(input.excludedCategories)) {
    for (const c of input.excludedCategories) {
      const trimmed = String(c || "").trim().slice(0, 100);
      const key = normalizeCategoryKey(trimmed);
      if (trimmed && !excludedSet.has(key)) {
        excludedSet.add(key);
        excludedCategories.push(trimmed);
      }
    }
  }

  const seenCats = new Set<string>();
  const categoryRules: CategoryRewardRule[] = [];
  if (Array.isArray(input.categoryRules)) {
    for (const r of input.categoryRules) {
      const sanitized = sanitizeCategoryRewardRule(r);
      if (!sanitized) continue;
      const key = `${sanitized.shop || "all"}::${normalizeCategoryKey(sanitized.category)}`;
      if (seenCats.has(key)) continue;
      seenCats.add(key);
      categoryRules.push(sanitized);
    }
  }

  return {
    enabled: typeof input.enabled === "boolean" ? input.enabled : DEFAULT_REWARDS_CONFIG.enabled,
    defaultBasis: VALID_BASES.has(input.defaultBasis as RewardCalculationBasis)
      ? (input.defaultBasis as RewardCalculationBasis)
      : DEFAULT_REWARDS_CONFIG.defaultBasis,
    defaultRateType: VALID_RATE_TYPES.has(input.defaultRateType as RewardRateType)
      ? (input.defaultRateType as RewardRateType)
      : DEFAULT_REWARDS_CONFIG.defaultRateType,
    defaultRateValue: toSafeNumber(input.defaultRateValue, DEFAULT_REWARDS_CONFIG.defaultRateValue, 0, 10000),
    defaultFixedPoints: Math.floor(
      toSafeNumber(input.defaultFixedPoints, DEFAULT_REWARDS_CONFIG.defaultFixedPoints, 0, 100000)
    ),
    roundingPolicy: VALID_ROUNDING.has(input.roundingPolicy as RewardRoundingPolicy)
      ? (input.roundingPolicy as RewardRoundingPolicy)
      : DEFAULT_REWARDS_CONFIG.roundingPolicy,
    minEligiblePurchaseAmount: toSafeNumber(input.minEligiblePurchaseAmount, 0, 0, 1_000_000),
    maxPointsPerProduct: toOptionalCap(input.maxPointsPerProduct),
    maxPointsPerOrder: toOptionalCap(input.maxPointsPerOrder),
    pointValueInr: toSafeNumber(input.pointValueInr, DEFAULT_REWARDS_CONFIG.pointValueInr, 0.01, 1000),
    redemptionEnabled:
      typeof input.redemptionEnabled === "boolean"
        ? input.redemptionEnabled
        : DEFAULT_REWARDS_CONFIG.redemptionEnabled,
    maxRedemptionPercentOfOrder: toSafeNumber(
      input.maxRedemptionPercentOfOrder,
      DEFAULT_REWARDS_CONFIG.maxRedemptionPercentOfOrder,
      0,
      100
    ),
    minPointsToRedeem: Math.floor(
      toSafeNumber(input.minPointsToRedeem, DEFAULT_REWARDS_CONFIG.minPointsToRedeem, 0, 100000)
    ),
    excludedCategories,
    categoryRules,
  };
}

export function applyRounding(value: number, policy: RewardRoundingPolicy): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  // Tiny epsilon prevents floating artifacts like 7.999999999999999 flooring to 7
  const stabilized = value + 1e-9;
  if (policy === "ceil") return Math.ceil(value - 1e-9);
  if (policy === "round") return Math.round(stabilized);
  return Math.floor(stabilized);
}

export function getAuthoritativeUnitPricing(
  product: Pick<Product, "price" | "mrp" | "discountPrice" | "options">,
  selectedOptionName?: string
): { mrpUnit: number; sellingUnit: number } {
  let sellingUnit =
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price
      ? product.discountPrice
      : product.price;

  if (selectedOptionName && Array.isArray(product.options)) {
    const matchedOpt = product.options.find((opt) => opt.name === selectedOptionName);
    if (matchedOpt && Number.isFinite(matchedOpt.price) && matchedOpt.price >= 0) {
      sellingUnit = matchedOpt.price;
    }
  }

  const rawMrp =
    typeof product.mrp === "number" && Number.isFinite(product.mrp) && product.mrp > 0
      ? product.mrp
      : product.price;
  const mrpUnit = Math.max(rawMrp, sellingUnit);

  return {
    mrpUnit: fromPaise(toPaise(mrpUnit)),
    sellingUnit: fromPaise(toPaise(sellingUnit)),
  };
}

export interface EffectiveRewardRule {
  eligible: boolean;
  ruleSource: RewardLineBreakdown["ruleSource"];
  exclusionReason?: string;
  basis: RewardCalculationBasis;
  rateType: RewardRateType;
  rateValue: number;
  fixedPoints: number;
  maxPointsPerProduct: number | null;
  roundingPolicy: RewardRoundingPolicy;
}

/**
 * Finds the best matching category rule: exact shop + category match wins over shop="all".
 */
export function findCategoryRule(
  config: RewardsConfig,
  category: string,
  shop?: "stationery" | "levra"
): CategoryRewardRule | undefined {
  const catKey = normalizeCategoryKey(category);
  if (!catKey) return undefined;
  const exactShop = config.categoryRules.find(
    (r) => r.shop === shop && normalizeCategoryKey(r.category) === catKey
  );
  if (exactShop) return exactShop;
  return config.categoryRules.find(
    (r) => (!r.shop || r.shop === "all") && normalizeCategoryKey(r.category) === catKey
  );
}

/**
 * Enforces the mandatory 4-tier rule hierarchy:
 * 1. Mandatory product / category exclusions (cannot be overridden)
 * 2. Product-specific reward settings
 * 3. Category-specific reward rule
 * 4. Global default reward configuration
 */
export function resolveEffectiveRewardRule(
  product: Pick<Product, "category" | "shop" | "rewardSettings">,
  config: RewardsConfig
): EffectiveRewardRule {
  const prodSettings = product.rewardSettings;
  const catRule = findCategoryRule(config, product.category, product.shop);
  const catKey = normalizeCategoryKey(product.category);
  const isMandatoryExcludedCategory = config.excludedCategories.some(
    (c) => normalizeCategoryKey(c) === catKey
  );

  // Tier 1: Mandatory exclusions (absolute highest priority — never earn or redeem)
  if (isMandatoryExcludedCategory) {
    return {
      eligible: false,
      ruleSource: "mandatory_exclusion",
      exclusionReason: `Category "${product.category}" is excluded from JANUZEN Rewards`,
      basis: config.defaultBasis,
      rateType: config.defaultRateType,
      rateValue: 0,
      fixedPoints: 0,
      maxPointsPerProduct: null,
      roundingPolicy: config.roundingPolicy,
    };
  }
  if (catRule?.explicitlyExcluded) {
    return {
      eligible: false,
      ruleSource: "mandatory_exclusion",
      exclusionReason: `Category "${product.category}" is explicitly excluded`,
      basis: config.defaultBasis,
      rateType: config.defaultRateType,
      rateValue: 0,
      fixedPoints: 0,
      maxPointsPerProduct: null,
      roundingPolicy: config.roundingPolicy,
    };
  }
  if (prodSettings?.explicitlyExcluded) {
    return {
      eligible: false,
      ruleSource: "mandatory_exclusion",
      exclusionReason: "Product is excluded from loyalty rewards by administrator",
      basis: config.defaultBasis,
      rateType: config.defaultRateType,
      rateValue: 0,
      fixedPoints: 0,
      maxPointsPerProduct: null,
      roundingPolicy: config.roundingPolicy,
    };
  }

  // Program-level master switch
  if (!config.enabled) {
    return {
      eligible: false,
      ruleSource: "program_disabled",
      exclusionReason: "JANUZEN Rewards program is currently paused",
      basis: config.defaultBasis,
      rateType: config.defaultRateType,
      rateValue: 0,
      fixedPoints: 0,
      maxPointsPerProduct: null,
      roundingPolicy: config.roundingPolicy,
    };
  }

  // Check explicit enable/disable flags (Tier 2 product override beats Tier 3 category rule)
  if (prodSettings?.enabled === false) {
    return {
      eligible: false,
      ruleSource: "product_override",
      exclusionReason: "Loyalty rewards disabled for this product",
      basis: config.defaultBasis,
      rateType: config.defaultRateType,
      rateValue: 0,
      fixedPoints: 0,
      maxPointsPerProduct: null,
      roundingPolicy: config.roundingPolicy,
    };
  }
  if (prodSettings?.enabled !== true && catRule && catRule.enabled === false) {
    return {
      eligible: false,
      ruleSource: "category_rule",
      exclusionReason: `Loyalty rewards disabled for category "${product.category}"`,
      basis: config.defaultBasis,
      rateType: config.defaultRateType,
      rateValue: 0,
      fixedPoints: 0,
      maxPointsPerProduct: null,
      roundingPolicy: config.roundingPolicy,
    };
  }

  const hasProductOverride =
    prodSettings &&
    (prodSettings.enabled !== undefined ||
      Boolean(prodSettings.basis) ||
      Boolean(prodSettings.rateType) ||
      prodSettings.rateValue !== undefined ||
      prodSettings.fixedPoints !== undefined ||
      prodSettings.maxPointsPerProduct !== undefined);

  const ruleSource: RewardLineBreakdown["ruleSource"] = hasProductOverride
    ? "product_override"
    : catRule
      ? "category_rule"
      : "global_default";

  const basis: RewardCalculationBasis =
    (prodSettings?.basis && VALID_BASES.has(prodSettings.basis as RewardCalculationBasis)
      ? (prodSettings.basis as RewardCalculationBasis)
      : undefined) ||
    (catRule?.basis && VALID_BASES.has(catRule.basis as RewardCalculationBasis)
      ? (catRule.basis as RewardCalculationBasis)
      : undefined) ||
    config.defaultBasis;

  const rateType: RewardRateType =
    (prodSettings?.rateType && VALID_RATE_TYPES.has(prodSettings.rateType as RewardRateType)
      ? (prodSettings.rateType as RewardRateType)
      : undefined) ||
    (catRule?.rateType && VALID_RATE_TYPES.has(catRule.rateType as RewardRateType)
      ? (catRule.rateType as RewardRateType)
      : undefined) ||
    config.defaultRateType;

  const rateValue =
    prodSettings?.rateValue !== undefined
      ? prodSettings.rateValue
      : catRule?.rateValue !== undefined
        ? catRule.rateValue
        : config.defaultRateValue;

  const fixedPoints =
    prodSettings?.fixedPoints !== undefined
      ? prodSettings.fixedPoints
      : catRule?.fixedPoints !== undefined
        ? catRule.fixedPoints
        : config.defaultFixedPoints;

  const maxPointsPerProduct =
    prodSettings?.maxPointsPerProduct !== undefined
      ? prodSettings.maxPointsPerProduct
      : catRule?.maxPointsPerProduct !== undefined
        ? catRule.maxPointsPerProduct
        : config.maxPointsPerProduct;

  return {
    eligible: true,
    ruleSource,
    basis,
    rateType,
    rateValue,
    fixedPoints,
    maxPointsPerProduct,
    roundingPolicy: config.roundingPolicy,
  };
}

export function computeRawPointsForAmount(
  eligibleAmountInr: number,
  quantity: number,
  rateType: RewardRateType,
  rateValue: number,
  fixedPoints: number
): number {
  const safeAmount = Math.max(0, eligibleAmountInr);
  const safeQty = Math.max(0, Math.floor(quantity));
  if (safeQty === 0) return 0;

  if (rateType === "fixed") {
    return Math.max(0, fixedPoints) * safeQty;
  }
  if (rateType === "per_1") {
    return safeAmount * Math.max(0, rateValue);
  }
  // Both "per_100" and "percentage" compute (eligibleAmount * rateValue) / 100
  return (safeAmount * Math.max(0, rateValue)) / 100;
}

export function formatRuleSummary(
  rateType: RewardRateType,
  rateValue: number,
  fixedPoints: number,
  basis: RewardCalculationBasis
): string {
  const basisLabel =
    basis === "mrp" ? "MRP" : basis === "selling_price" ? "selling price" : "eligible paid";
  if (rateType === "fixed") {
    return `${fixedPoints} pts/item (fixed)`;
  }
  if (rateType === "per_1") {
    return `${rateValue} pts / ₹1 ${basisLabel}`;
  }
  if (rateType === "percentage") {
    return `${rateValue}% of ${basisLabel}`;
  }
  return `${rateValue} pts / ₹100 ${basisLabel}`;
}

export interface RewardOrderInputItem {
  product: Pick<Product, "id" | "name" | "category" | "shop" | "price" | "mrp" | "discountPrice" | "options" | "rewardSettings">;
  quantity: number;
  selectedOptionName?: string;
  // Optional overrides used strictly by admin preview/simulator (never passed from untrusted checkout requests)
  overrideMrpUnit?: number;
  overrideSellingUnit?: number;
}

export interface CalculateOrderRewardsOptions {
  items: RewardOrderInputItem[];
  config: RewardsConfig;
  couponDiscountInr?: number;
  requestedRedeemPoints?: number;
  availableUserPoints?: number;
}

/**
 * Authoritative pure order rewards calculator shared by backend and frontend preview.
 * Uses integer paise arithmetic to guarantee exact decimal handling.
 */
export function calculateOrderRewards(options: CalculateOrderRewardsOptions): OrderRewardsSummary {
  const config = sanitizeRewardsConfig(options.config);
  const couponPaiseTotal = toPaise(options.couponDiscountInr || 0);

  // Step 1: Resolve authoritative pricing & rule hierarchy per line
  const prepared = options.items
    .filter((i) => i && i.product && i.quantity > 0)
    .map((item) => {
      const qty = Math.max(1, Math.floor(item.quantity));
      const auth = getAuthoritativeUnitPricing(item.product, item.selectedOptionName);
      const mrpUnit =
        item.overrideMrpUnit !== undefined && Number.isFinite(item.overrideMrpUnit) && item.overrideMrpUnit > 0
          ? fromPaise(toPaise(item.overrideMrpUnit))
          : auth.mrpUnit;
      const sellingUnit =
        item.overrideSellingUnit !== undefined && Number.isFinite(item.overrideSellingUnit) && item.overrideSellingUnit >= 0
          ? fromPaise(toPaise(item.overrideSellingUnit))
          : auth.sellingUnit;

      const lineMrpPaise = toPaise(mrpUnit) * qty;
      const lineSellingPaise = toPaise(sellingUnit) * qty;
      const rule = resolveEffectiveRewardRule(item.product, config);

      return {
        product: item.product,
        qty,
        mrpUnit,
        sellingUnit,
        lineMrpPaise,
        lineSellingPaise,
        rule,
      };
    });

  const eligibleSellingPaise = prepared.reduce(
    (sum, p) => (p.rule.eligible ? sum + p.lineSellingPaise : sum),
    0
  );
  const excludedSellingPaise = prepared.reduce(
    (sum, p) => (p.rule.eligible ? sum : sum + p.lineSellingPaise),
    0
  );
  const totalSellingPaise = eligibleSellingPaise + excludedSellingPaise;

  // Step 2: Allocate coupon discount proportionally across ALL items (selling price basis)
  let remainingCouponPaise = Math.min(couponPaiseTotal, totalSellingPaise);
  const couponAllocations = prepared.map((p, idx) => {
    if (totalSellingPaise <= 0 || remainingCouponPaise <= 0) return 0;
    const isLast = idx === prepared.length - 1;
    const alloc = isLast
      ? remainingCouponPaise
      : Math.min(
          p.lineSellingPaise,
          Math.floor((couponPaiseTotal * p.lineSellingPaise) / totalSellingPaise)
        );
    remainingCouponPaise -= alloc;
    return alloc;
  });

  // Eligible payable subtotal after coupon (used to enforce max redemption & prevent redeeming on excluded categories!)
  const eligiblePostCouponPaise = prepared.reduce((sum, p, idx) => {
    if (!p.rule.eligible) return sum;
    return sum + Math.max(0, p.lineSellingPaise - couponAllocations[idx]);
  }, 0);

  // Step 3: Calculate redemption bounds (excluded items can NEVER be redeemed against!)
  const pointValPaise = Math.max(1, Math.round(config.pointValueInr * 100));
  const maxRedemptionByPercentPaise = Math.floor(
    (eligiblePostCouponPaise * config.maxRedemptionPercentOfOrder) / 100
  );
  const maxRedeemableByPolicy =
    config.enabled && config.redemptionEnabled && eligiblePostCouponPaise > 0
      ? Math.floor(maxRedemptionByPercentPaise / pointValPaise)
      : 0;

  const userBalance = Math.max(0, Math.floor(options.availableUserPoints || 0));
  const maxRedeemablePoints =
    options.availableUserPoints !== undefined
      ? Math.min(maxRedeemableByPolicy, userBalance)
      : maxRedeemableByPolicy;

  const requestedPts = Math.max(0, Math.floor(options.requestedRedeemPoints || 0));
  const redeemedPoints =
    requestedPts >= config.minPointsToRedeem
      ? Math.min(requestedPts, maxRedeemablePoints)
      : 0;
  const loyaltyDiscountPaise = Math.min(eligiblePostCouponPaise, redeemedPoints * pointValPaise);

  // Allocate redeemed loyalty discount strictly across ELIGIBLE items (so customers never earn on reward discounts)
  let remainingRedeemedPaise = loyaltyDiscountPaise;
  const eligibleIndices = prepared
    .map((p, idx) => (p.rule.eligible ? idx : -1))
    .filter((i) => i >= 0);

  const redeemedAllocations = prepared.map(() => 0);
  eligibleIndices.forEach((lineIdx, pos) => {
    if (eligiblePostCouponPaise <= 0 || remainingRedeemedPaise <= 0) return;
    const linePostCoupon = Math.max(0, prepared[lineIdx].lineSellingPaise - couponAllocations[lineIdx]);
    const isLast = pos === eligibleIndices.length - 1;
    const alloc = isLast
      ? Math.min(linePostCoupon, remainingRedeemedPaise)
      : Math.min(
          linePostCoupon,
          Math.floor((loyaltyDiscountPaise * linePostCoupon) / eligiblePostCouponPaise)
        );
    redeemedAllocations[lineIdx] = alloc;
    remainingRedeemedPaise -= alloc;
  });

  // Step 4: Check minimum eligible purchase amount
  const eligibleSubtotal = fromPaise(eligibleSellingPaise);
  const excludedSubtotal = fromPaise(excludedSellingPaise);
  const belowMinPurchase =
    config.enabled &&
    config.minEligiblePurchaseAmount > 0 &&
    eligiblePostCouponPaise < toPaise(config.minEligiblePurchaseAmount);

  // Step 5: Compute line-level points
  const lines: RewardLineBreakdown[] = prepared.map((p, idx) => {
    const couponAllocPaise = couponAllocations[idx];
    const redeemedAllocPaise = redeemedAllocations[idx];
    const actualPaidPaise = Math.max(0, p.lineSellingPaise - couponAllocPaise - redeemedAllocPaise);

    const basisPaise =
      p.rule.basis === "mrp"
        ? p.lineMrpPaise
        : p.rule.basis === "selling_price"
          ? p.lineSellingPaise
          : actualPaidPaise;

    const eligibleAmount = fromPaise(basisPaise);

    if (!p.rule.eligible) {
      return {
        productId: p.product.id,
        productName: p.product.name,
        category: p.product.category,
        shop: p.product.shop,
        quantity: p.qty,
        mrpUnit: p.mrpUnit,
        sellingUnit: p.sellingUnit,
        lineMrpTotal: fromPaise(p.lineMrpPaise),
        lineSellingTotal: fromPaise(p.lineSellingPaise),
        allocatedCouponDiscount: fromPaise(couponAllocPaise),
        allocatedRedeemedDiscount: fromPaise(redeemedAllocPaise),
        eligibleAmount: 0,
        basisUsed: p.rule.basis,
        rateTypeUsed: p.rule.rateType,
        rateValueUsed: 0,
        fixedPointsUsed: 0,
        roundingPolicy: p.rule.roundingPolicy,
        ruleSource: p.rule.ruleSource,
        excluded: true,
        exclusionReason: p.rule.exclusionReason || "Not eligible for loyalty rewards",
        rawPoints: 0,
        pointsBeforeOrderCap: 0,
        earnedPoints: 0,
        maxProductCapApplied: false,
      };
    }

    if (belowMinPurchase) {
      return {
        productId: p.product.id,
        productName: p.product.name,
        category: p.product.category,
        shop: p.product.shop,
        quantity: p.qty,
        mrpUnit: p.mrpUnit,
        sellingUnit: p.sellingUnit,
        lineMrpTotal: fromPaise(p.lineMrpPaise),
        lineSellingTotal: fromPaise(p.lineSellingPaise),
        allocatedCouponDiscount: fromPaise(couponAllocPaise),
        allocatedRedeemedDiscount: fromPaise(redeemedAllocPaise),
        eligibleAmount,
        basisUsed: p.rule.basis,
        rateTypeUsed: p.rule.rateType,
        rateValueUsed: p.rule.rateValue,
        fixedPointsUsed: p.rule.fixedPoints,
        roundingPolicy: p.rule.roundingPolicy,
        ruleSource: p.rule.ruleSource,
        excluded: true,
        exclusionReason: `Minimum eligible order value of ₹${config.minEligiblePurchaseAmount.toFixed(0)} not met`,
        rawPoints: 0,
        pointsBeforeOrderCap: 0,
        earnedPoints: 0,
        maxProductCapApplied: false,
      };
    }

    const rawPoints = computeRawPointsForAmount(
      eligibleAmount,
      p.qty,
      p.rule.rateType,
      p.rule.rateValue,
      p.rule.fixedPoints
    );
    const roundedPoints = applyRounding(rawPoints, p.rule.roundingPolicy);
    const productCap = p.rule.maxPointsPerProduct;
    const maxProductCapApplied = productCap !== null && roundedPoints > productCap;
    const pointsBeforeOrderCap =
      productCap !== null ? Math.min(roundedPoints, productCap) : roundedPoints;

    return {
      productId: p.product.id,
      productName: p.product.name,
      category: p.product.category,
      shop: p.product.shop,
      quantity: p.qty,
      mrpUnit: p.mrpUnit,
      sellingUnit: p.sellingUnit,
      lineMrpTotal: fromPaise(p.lineMrpPaise),
      lineSellingTotal: fromPaise(p.lineSellingPaise),
      allocatedCouponDiscount: fromPaise(couponAllocPaise),
      allocatedRedeemedDiscount: fromPaise(redeemedAllocPaise),
      eligibleAmount,
      basisUsed: p.rule.basis,
      rateTypeUsed: p.rule.rateType,
      rateValueUsed: p.rule.rateValue,
      fixedPointsUsed: p.rule.fixedPoints,
      roundingPolicy: p.rule.roundingPolicy,
      ruleSource: p.rule.ruleSource,
      excluded: false,
      rawPoints: Math.round(rawPoints * 10000) / 10000,
      pointsBeforeOrderCap,
      earnedPoints: pointsBeforeOrderCap,
      maxProductCapApplied,
    };
  });

  // Step 6: Apply order-level maximum points cap proportionally across earning lines
  const totalPointsBeforeOrderCap = lines.reduce((sum, l) => sum + l.pointsBeforeOrderCap, 0);
  const orderCapApplied =
    config.maxPointsPerOrder !== null && totalPointsBeforeOrderCap > config.maxPointsPerOrder;

  if (orderCapApplied && config.maxPointsPerOrder !== null && totalPointsBeforeOrderCap > 0) {
    let remaining = config.maxPointsPerOrder;
    const earningLines = lines.filter((l) => !l.excluded && l.pointsBeforeOrderCap > 0);
    earningLines.forEach((line, idx) => {
      const isLast = idx === earningLines.length - 1;
      const capped = isLast
        ? Math.min(line.pointsBeforeOrderCap, remaining)
        : Math.min(
            line.pointsBeforeOrderCap,
            Math.floor((config.maxPointsPerOrder! * line.pointsBeforeOrderCap) / totalPointsBeforeOrderCap)
          );
      line.earnedPoints = Math.max(0, capped);
      remaining -= line.earnedPoints;
    });
  }

  const totalEarnedPoints = lines.reduce((sum, l) => sum + l.earnedPoints, 0);
  const basisBreakdown: Record<RewardCalculationBasis, number> = {
    mrp: 0,
    selling_price: 0,
    actual_paid: 0,
  };
  for (const l of lines) {
    if (!l.excluded && l.earnedPoints > 0) {
      basisBreakdown[l.basisUsed] += l.earnedPoints;
    }
  }

  return {
    programEnabled: config.enabled,
    eligibleSubtotal,
    excludedSubtotal,
    minEligiblePurchaseAmount: config.minEligiblePurchaseAmount,
    belowMinPurchase,
    totalPointsBeforeOrderCap,
    orderCapApplied,
    maxPointsPerOrder: config.maxPointsPerOrder,
    totalEarnedPoints,
    redeemedPoints,
    loyaltyDiscountInr: fromPaise(loyaltyDiscountPaise),
    maxRedeemablePoints,
    pointValueInr: config.pointValueInr,
    roundingPolicy: config.roundingPolicy,
    basisBreakdown,
    eligibleItems: lines.filter((l) => !l.excluded),
    excludedItems: lines.filter((l) => l.excluded),
    lines,
    calculatedAt: new Date().toISOString(),
  };
}
