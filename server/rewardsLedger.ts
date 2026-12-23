import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { RewardCalculationBasis, RewardsConfig, RewardTransaction } from "../src/types";

const LEDGER_DIR = path.join(process.cwd(), "data");
const LEDGER_FILE = path.join(LEDGER_DIR, "rewards-ledger.json");

interface LedgerFileData {
  transactions: RewardTransaction[];
}

function readLedgerUnsafe(): LedgerFileData {
  try {
    if (!fs.existsSync(LEDGER_DIR)) {
      fs.mkdirSync(LEDGER_DIR, { recursive: true });
    }
    if (!fs.existsSync(LEDGER_FILE)) {
      fs.writeFileSync(LEDGER_FILE, JSON.stringify({ transactions: [] }, null, 2), "utf-8");
      return { transactions: [] };
    }
    const raw = fs.readFileSync(LEDGER_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return {
      transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
    };
  } catch (err) {
    console.error("[REWARDS LEDGER] Failed reading ledger file:", err);
    return { transactions: [] };
  }
}

function writeLedgerAtomic(data: LedgerFileData): void {
  if (!fs.existsSync(LEDGER_DIR)) {
    fs.mkdirSync(LEDGER_DIR, { recursive: true });
  }
  const tmpFile = `${LEDGER_FILE}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmpFile, LEDGER_FILE);
}

export function getAllRewardTransactions(): RewardTransaction[] {
  return readLedgerUnsafe().transactions;
}

export function getUserRewardBalance(userId: string): number {
  const txs = readLedgerUnsafe().transactions;
  const total = txs
    .filter((t) => t.userId === userId)
    .reduce((sum, t) => sum + (Number.isFinite(t.points) ? t.points : 0), 0);
  return Math.max(0, Math.round(total));
}

export function getUserRewardSummary(userId: string, pointValueInr: number) {
  const txs = readLedgerUnsafe().transactions
    .filter((t) => t.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  let lifetimeEarned = 0;
  let lifetimeRedeemed = 0;
  let lifetimeReversed = 0;
  let balance = 0;

  for (const t of txs) {
    balance += t.points;
    if (t.type === "earn") lifetimeEarned += Math.max(0, t.points);
    else if (t.type === "redeem") lifetimeRedeemed += Math.abs(t.points);
    else if (t.type === "reversal") lifetimeReversed += t.points;
  }

  const safeBalance = Math.max(0, Math.round(balance));
  return {
    balance: safeBalance,
    balanceValueInr: Math.round(safeBalance * pointValueInr * 100) / 100,
    lifetimeEarned,
    lifetimeRedeemed,
    lifetimeReversed,
    transactions: txs.slice(0, 100),
  };
}

export interface AppendTransactionInput {
  userId: string;
  userName?: string;
  userEmail?: string;
  orderId?: string;
  orderCode?: string;
  type: RewardTransaction["type"];
  points: number;
  description: string;
  idempotencyKey?: string;
  metadata?: RewardTransaction["metadata"];
}

/**
 * Appends an immutable entry to the loyalty ledger.
 * Enforces idempotencyKey uniqueness to prevent duplicate reward credits.
 * Never allows a redeem transaction to push a user balance below zero.
 */
export function appendRewardTransaction(
  input: AppendTransactionInput
): { transaction: RewardTransaction; duplicate: boolean } {
  const data = readLedgerUnsafe();

  if (input.idempotencyKey) {
    const existing = data.transactions.find((t) => t.idempotencyKey === input.idempotencyKey);
    if (existing) {
      return { transaction: existing, duplicate: true };
    }
  }

  const currentBalance = data.transactions
    .filter((t) => t.userId === input.userId)
    .reduce((sum, t) => sum + (Number.isFinite(t.points) ? t.points : 0), 0);

  const integerPoints = Math.round(input.points);
  if (input.type === "redeem" && integerPoints < 0 && currentBalance + integerPoints < 0) {
    throw new Error("Insufficient loyalty points balance for redemption.");
  }

  const tx: RewardTransaction = {
    id: `rtx_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    userId: input.userId,
    userName: input.userName,
    userEmail: input.userEmail,
    orderId: input.orderId,
    orderCode: input.orderCode,
    type: input.type,
    points: integerPoints,
    balanceAfter: Math.max(0, Math.round(currentBalance + integerPoints)),
    description: input.description.slice(0, 300),
    idempotencyKey: input.idempotencyKey,
    createdAt: new Date().toISOString(),
    metadata: input.metadata,
  };

  data.transactions.push(tx);
  writeLedgerAtomic(data);
  return { transaction: tx, duplicate: false };
}

export function buildRewardsReport(config: RewardsConfig) {
  const txs = readLedgerUnsafe().transactions;

  const basisTotals: Record<RewardCalculationBasis, number> = {
    mrp: 0,
    selling_price: 0,
    actual_paid: 0,
  };

  const categoryMap = new Map<
    string,
    { category: string; shop: string; pointsEarned: number; itemsCount: number; eligibleValue: number }
  >();
  const productMap = new Map<
    string,
    {
      productId: string;
      productName: string;
      category: string;
      shop: string;
      pointsEarned: number;
      unitsSold: number;
      mrpBasisPts: number;
      sellingBasisPts: number;
      actualPaidBasisPts: number;
    }
  >();

  let totalEarned = 0;
  let totalRedeemed = 0;
  let totalReversed = 0;
  let totalRedemptionCostInr = 0;
  const balancesByUser = new Map<string, number>();

  for (const t of txs) {
    balancesByUser.set(t.userId, (balancesByUser.get(t.userId) || 0) + t.points);

    if (t.type === "earn" && t.points > 0) {
      totalEarned += t.points;
      const basis = t.metadata?.basisBreakdown;
      if (basis) {
        basisTotals.mrp += Number(basis.mrp || 0);
        basisTotals.selling_price += Number(basis.selling_price || 0);
        basisTotals.actual_paid += Number(basis.actual_paid || 0);
      }
      const lineItems = t.metadata?.lineItems || [];
      for (const li of lineItems) {
        if (li.excluded || li.earnedPoints <= 0) continue;
        const catKey = `${li.shop}::${li.category}`;
        const existingCat = categoryMap.get(catKey) || {
          category: li.category,
          shop: li.shop,
          pointsEarned: 0,
          itemsCount: 0,
          eligibleValue: 0,
        };
        existingCat.pointsEarned += li.earnedPoints;
        existingCat.itemsCount += li.quantity;
        existingCat.eligibleValue =
          Math.round((existingCat.eligibleValue + li.eligibleAmount) * 100) / 100;
        categoryMap.set(catKey, existingCat);

        const existingProd = productMap.get(li.productId) || {
          productId: li.productId,
          productName: li.productName,
          category: li.category,
          shop: li.shop,
          pointsEarned: 0,
          unitsSold: 0,
          mrpBasisPts: 0,
          sellingBasisPts: 0,
          actualPaidBasisPts: 0,
        };
        existingProd.pointsEarned += li.earnedPoints;
        existingProd.unitsSold += li.quantity;
        if (li.basisUsed === "mrp") existingProd.mrpBasisPts += li.earnedPoints;
        else if (li.basisUsed === "selling_price") existingProd.sellingBasisPts += li.earnedPoints;
        else existingProd.actualPaidBasisPts += li.earnedPoints;
        productMap.set(li.productId, existingProd);
      }
    } else if (t.type === "redeem") {
      totalRedeemed += Math.abs(t.points);
      const val =
        t.metadata?.loyaltyDiscountInr !== undefined
          ? Number(t.metadata.loyaltyDiscountInr)
          : Math.abs(t.points) * (t.metadata?.pointValueInr ?? config.pointValueInr);
      totalRedemptionCostInr += val;
    } else if (t.type === "reversal") {
      totalReversed += t.points;
    }
  }

  let outstandingPoints = 0;
  let activeHolders = 0;
  for (const bal of balancesByUser.values()) {
    const safe = Math.max(0, Math.round(bal));
    outstandingPoints += safe;
    if (safe > 0) activeHolders += 1;
  }

  const outstandingLiabilityInr =
    Math.round(outstandingPoints * config.pointValueInr * 100) / 100;

  return {
    totals: {
      totalEarned,
      totalRedeemed,
      totalReversed,
      outstandingPoints,
      activeHolders,
      pointValueInr: config.pointValueInr,
      totalRedemptionCostInr: Math.round(totalRedemptionCostInr * 100) / 100,
      outstandingLiabilityInr,
      totalTransactions: txs.length,
    },
    basisTotals,
    byCategory: Array.from(categoryMap.values()).sort((a, b) => b.pointsEarned - a.pointsEarned),
    byProduct: Array.from(productMap.values()).sort((a, b) => b.pointsEarned - a.pointsEarned),
    recentTransactions: [...txs].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, 100),
  };
}
