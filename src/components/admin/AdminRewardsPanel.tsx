import React from "react";
import {
  Award,
  Calculator,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type {
  CategoryRewardRule,
  Product,
  RewardCalculationBasis,
  RewardRateType,
  RewardRoundingPolicy,
  RewardsConfig,
  RewardTransaction,
} from "../../types";
import {
  BASIS_LABELS,
  RATE_TYPE_LABELS,
  ROUNDING_LABELS,
  RULE_SOURCE_LABELS,
  calculateOrderRewards,
  formatRuleSummary,
  normalizeCategoryKey,
  sanitizeRewardsConfig,
} from "../../utils/rewards";

interface AdminRewardsPanelProps {
  token: string;
  products: Product[];
  rewardsConfig: RewardsConfig;
  onChangeRewardsConfig: (next: RewardsConfig) => void;
  onSaveRewardsConfig: (next: RewardsConfig) => Promise<void> | void;
}

interface ReportResponse {
  config: RewardsConfig;
  report: {
    totals: {
      totalEarned: number;
      totalRedeemed: number;
      totalReversed: number;
      outstandingPoints: number;
      activeHolders: number;
      pointValueInr: number;
      totalRedemptionCostInr: number;
      outstandingLiabilityInr: number;
      totalTransactions: number;
    };
    basisTotals: Record<RewardCalculationBasis, number>;
    byCategory: Array<{
      category: string;
      shop: string;
      pointsEarned: number;
      itemsCount: number;
      eligibleValue: number;
    }>;
    byProduct: Array<{
      productId: string;
      productName: string;
      category: string;
      shop: string;
      pointsEarned: number;
      unitsSold: number;
      mrpBasisPts: number;
      sellingBasisPts: number;
      actualPaidBasisPts: number;
    }>;
    recentTransactions: RewardTransaction[];
  };
}

export default function AdminRewardsPanel({
  token,
  products,
  rewardsConfig,
  onChangeRewardsConfig,
  onSaveRewardsConfig,
}: AdminRewardsPanelProps) {
  const [subTab, setSubTab] = React.useState<"policy" | "categories" | "calculator" | "report">("policy");
  const [saving, setSaving] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState("");

  // Category exclusion input
  const [newExcludedCat, setNewExcludedCat] = React.useState("");
  const [newRuleCategory, setNewRuleCategory] = React.useState("");
  const [newRuleShop, setNewRuleShop] = React.useState<"all" | "stationery" | "levra">("all");

  // Interactive Calculator / Simulator states
  const [simProductId, setSimProductId] = React.useState("");
  const [simMrp, setSimMrp] = React.useState("200");
  const [simSelling, setSimSelling] = React.useState("160");
  const [simDiscount, setSimDiscount] = React.useState("10");
  const [simQty, setSimQty] = React.useState("1");
  const [simBasis, setSimBasis] = React.useState<RewardCalculationBasis>(rewardsConfig.defaultBasis);
  const [simRateType, setSimRateType] = React.useState<RewardRateType>(rewardsConfig.defaultRateType);
  const [simRateValue, setSimRateValue] = React.useState(String(rewardsConfig.defaultRateValue));
  const [simFixedPoints, setSimFixedPoints] = React.useState(String(rewardsConfig.defaultFixedPoints));
  const [simRounding, setSimRounding] = React.useState<RewardRoundingPolicy>(rewardsConfig.roundingPolicy);

  // Reporting states
  const [reportData, setReportData] = React.useState<ReportResponse["report"] | null>(null);
  const [reportLoading, setReportLoading] = React.useState(false);
  const [reportError, setReportError] = React.useState("");

  // Unique catalog categories for quick rule creation
  const knownCategories = React.useMemo(() => {
    const map = new Map<string, { category: string; shop: "stationery" | "levra" }>();
    for (const p of products) {
      if (!p.category) continue;
      const key = `${p.shop}::${normalizeCategoryKey(p.category)}`;
      if (!map.has(key)) map.set(key, { category: p.category, shop: p.shop });
    }
    return Array.from(map.values()).sort((a, b) => a.category.localeCompare(b.category));
  }, [products]);

  const fetchReport = React.useCallback(async () => {
    if (!token) return;
    setReportLoading(true);
    setReportError("");
    try {
      const res = await fetch("/api/admin/rewards/report", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load rewards report.");
      const data: ReportResponse = await res.json();
      setReportData(data.report);
    } catch (err: any) {
      setReportError(err?.message || "Unable to fetch rewards report.");
    } finally {
      setReportLoading(false);
    }
  }, [token]);

  React.useEffect(() => {
    if (subTab === "report") {
      fetchReport();
    }
  }, [subTab, fetchReport]);

  const handleSave = async () => {
    setSaving(true);
    setSaveMessage("");
    try {
      const sanitized = sanitizeRewardsConfig(rewardsConfig);
      onChangeRewardsConfig(sanitized);
      await onSaveRewardsConfig(sanitized);
      setSaveMessage("JANUZEN Rewards policy saved and applied immediately.");
      setTimeout(() => setSaveMessage(""), 4500);
    } catch (err: any) {
      setSaveMessage(err?.message || "Failed to save rewards settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddExcludedCategory = (catName?: string) => {
    const target = (catName ?? newExcludedCat).trim();
    if (!target) return;
    const key = normalizeCategoryKey(target);
    if (rewardsConfig.excludedCategories.some((c) => normalizeCategoryKey(c) === key)) {
      setNewExcludedCat("");
      return;
    }
    onChangeRewardsConfig({
      ...rewardsConfig,
      excludedCategories: [...rewardsConfig.excludedCategories, target],
    });
    setNewExcludedCat("");
  };

  const handleRemoveExcludedCategory = (catName: string) => {
    const key = normalizeCategoryKey(catName);
    onChangeRewardsConfig({
      ...rewardsConfig,
      excludedCategories: rewardsConfig.excludedCategories.filter((c) => normalizeCategoryKey(c) !== key),
    });
  };

  const handleAddCategoryRule = (category: string, shop: "all" | "stationery" | "levra") => {
    const trimmed = category.trim();
    if (!trimmed) return;
    const exists = rewardsConfig.categoryRules.some(
      (r) => r.shop === shop && normalizeCategoryKey(r.category) === normalizeCategoryKey(trimmed)
    );
    if (exists) return;
    const nextRule: CategoryRewardRule = {
      category: trimmed,
      shop,
      enabled: true,
      explicitlyExcluded: false,
      basis: "",
      rateType: "",
      rateValue: undefined,
      fixedPoints: undefined,
      maxPointsPerProduct: null,
    };
    onChangeRewardsConfig({
      ...rewardsConfig,
      categoryRules: [...rewardsConfig.categoryRules, nextRule],
    });
    setNewRuleCategory("");
  };

  const updateCategoryRule = (idx: number, patch: Partial<CategoryRewardRule>) => {
    const nextRules = rewardsConfig.categoryRules.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    onChangeRewardsConfig({ ...rewardsConfig, categoryRules: nextRules });
  };

  const removeCategoryRule = (idx: number) => {
    const nextRules = rewardsConfig.categoryRules.filter((_, i) => i !== idx);
    onChangeRewardsConfig({ ...rewardsConfig, categoryRules: nextRules });
  };

  // When picking a real product in simulator, auto-fill pricing
  const handleSelectSimProduct = (pid: string) => {
    setSimProductId(pid);
    const prod = products.find((p) => p.id === pid);
    if (!prod) return;
    const effectiveSell =
      prod.discountPrice && prod.discountPrice > 0 && prod.discountPrice < prod.price
        ? prod.discountPrice
        : prod.price;
    const effectiveMrp = prod.mrp && prod.mrp > 0 ? Math.max(prod.mrp, effectiveSell) : prod.price;
    setSimMrp(String(effectiveMrp));
    setSimSelling(String(effectiveSell));
    setSimDiscount("0");
  };

  // Live simulation preview using the exact same shared engine used by the server
  const selectedSimProduct = products.find((p) => p.id === simProductId);
  const simConfig = React.useMemo<RewardsConfig>(() => {
    return sanitizeRewardsConfig({
      ...rewardsConfig,
      defaultBasis: simBasis,
      defaultRateType: simRateType,
      defaultRateValue: Number(simRateValue) || 0,
      defaultFixedPoints: Number(simFixedPoints) || 0,
      roundingPolicy: simRounding,
    });
  }, [rewardsConfig, simBasis, simRateType, simRateValue, simFixedPoints, simRounding]);

  const simResult = React.useMemo(() => {
    const mrpNum = Math.max(0, Number(simMrp) || 0);
    const sellNum = Math.max(0, Number(simSelling) || 0);
    const discNum = Math.max(0, Number(simDiscount) || 0);
    const qtyNum = Math.max(1, Math.floor(Number(simQty) || 1));

    const prod = selectedSimProduct || {
      id: "sim_preview",
      name: "Sample Product",
      category: "Preview",
      shop: "stationery" as const,
      price: sellNum,
      mrp: mrpNum,
    };

    return calculateOrderRewards({
      items: [
        {
          product: prod,
          quantity: qtyNum,
          overrideMrpUnit: mrpNum,
          overrideSellingUnit: sellNum,
        },
      ],
      config: simConfig,
      couponDiscountInr: discNum,
    });
  }, [selectedSimProduct, simMrp, simSelling, simDiscount, simQty, simConfig]);

  const simLine = simResult.lines[0];

  const inputClass =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-[#182A3A] focus:border-[#245B7A] focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tabs */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#E5A63B]">
              JANUZEN REWARDS ENGINE
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#182A3A] flex items-center gap-2 mt-0.5">
              <Award className="h-5 w-5 text-[#245B7A]" />
              MRP-Based Loyalty Point Controls
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Priority hierarchy: Mandatory Exclusions → Product Overrides → Category Rules → Global Default.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#182A3A] px-4 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-60 transition-colors"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>{saving ? "Saving..." : "Save Rewards Policy"}</span>
            </button>
          </div>
        </div>

        {saveMessage && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
            {saveMessage}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: "policy", label: "Global Policy" },
              { id: "categories", label: "Categories & Exclusions" },
              { id: "calculator", label: "Calculator & Preview" },
              { id: "report", label: "Reporting & Audit Ledger" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                subTab === t.id
                  ? "bg-white text-[#182A3A] shadow-xs"
                  : "text-gray-500 hover:text-[#182A3A]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB 1: GLOBAL POLICY */}
      {subTab === "policy" && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex items-start gap-3 rounded-xl border border-gray-200 bg-slate-50 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={rewardsConfig.enabled}
                onChange={(e) => onChangeRewardsConfig({ ...rewardsConfig, enabled: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#245B7A] cursor-pointer"
              />
              <div>
                <span className="block text-xs font-bold text-[#182A3A]">Enable JANUZEN Rewards</span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  Master switch controlling loyalty points earning across the storefront.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-gray-200 bg-slate-50 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={rewardsConfig.redemptionEnabled}
                onChange={(e) =>
                  onChangeRewardsConfig({ ...rewardsConfig, redemptionEnabled: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-[#245B7A] cursor-pointer"
              />
              <div>
                <span className="block text-xs font-bold text-[#182A3A]">Allow Point Redemption</span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  Customers never earn points on the value paid with redeemed rewards.
                </span>
              </div>
            </label>

            <div className="rounded-xl border border-blue-200/70 bg-blue-50/60 p-4">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#245B7A]">
                Active Default Formula
              </span>
              <p className="mt-1 text-sm font-bold text-[#182A3A]">
                {formatRuleSummary(
                  rewardsConfig.defaultRateType,
                  rewardsConfig.defaultRateValue,
                  rewardsConfig.defaultFixedPoints,
                  rewardsConfig.defaultBasis
                )}
              </p>
              <span className="block text-[11px] text-gray-600 mt-0.5">
                {ROUNDING_LABELS[rewardsConfig.roundingPolicy]}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Reward Calculation Basis
              </label>
              <select
                value={rewardsConfig.defaultBasis}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    defaultBasis: e.target.value as RewardCalculationBasis,
                  })
                }
                className={inputClass}
              >
                <option value="mrp">MRP-Based Calculation</option>
                <option value="selling_price">Selling-Price-Based Calculation</option>
                <option value="actual_paid">Actual Eligible Amount Paid</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Reward Rate Type
              </label>
              <select
                value={rewardsConfig.defaultRateType}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    defaultRateType: e.target.value as RewardRateType,
                  })
                }
                className={inputClass}
              >
                <option value="per_100">Points per ₹100</option>
                <option value="per_1">Points per ₹1</option>
                <option value="percentage">Percentage-based (%)</option>
                <option value="fixed">Fixed Points per Eligible Product</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                {rewardsConfig.defaultRateType === "fixed"
                  ? "Default Fixed Points / Item"
                  : RATE_TYPE_LABELS[rewardsConfig.defaultRateType]}
              </label>
              <input
                type="number"
                step={rewardsConfig.defaultRateType === "fixed" ? "1" : "0.01"}
                min="0"
                value={
                  rewardsConfig.defaultRateType === "fixed"
                    ? rewardsConfig.defaultFixedPoints
                    : rewardsConfig.defaultRateValue
                }
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  if (rewardsConfig.defaultRateType === "fixed") {
                    onChangeRewardsConfig({ ...rewardsConfig, defaultFixedPoints: Math.floor(val) });
                  } else {
                    onChangeRewardsConfig({ ...rewardsConfig, defaultRateValue: val });
                  }
                }}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Rounding Policy
              </label>
              <select
                value={rewardsConfig.roundingPolicy}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    roundingPolicy: e.target.value as RewardRoundingPolicy,
                  })
                }
                className={inputClass}
              >
                <option value="floor">Round Down (Floor) — e.g. 7.5 → 7</option>
                <option value="round">Nearest Whole Point — e.g. 7.5 → 8</option>
                <option value="ceil">Round Up (Ceil) — e.g. 7.1 → 8</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Min. Eligible Purchase (₹)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={rewardsConfig.minEligiblePurchaseAmount}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    minEligiblePurchaseAmount: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Max Points / Product (blank = no cap)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="No limit"
                value={rewardsConfig.maxPointsPerProduct ?? ""}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    maxPointsPerProduct: e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                  })
                }
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Max Points / Order (blank = no cap)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="No limit"
                value={rewardsConfig.maxPointsPerOrder ?? ""}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    maxPointsPerOrder: e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                  })
                }
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Point Redemption Value (₹ per 1 pt)
              </label>
              <input
                type="number"
                min="0.01"
                step="0.05"
                value={rewardsConfig.pointValueInr}
                onChange={(e) =>
                  onChangeRewardsConfig({
                    ...rewardsConfig,
                    pointValueInr: Math.max(0.01, Number(e.target.value) || 1),
                  })
                }
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Min. Points to Redeem / Max % Order
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  step="1"
                  title="Minimum points required to redeem"
                  value={rewardsConfig.minPointsToRedeem}
                  onChange={(e) =>
                    onChangeRewardsConfig({
                      ...rewardsConfig,
                      minPointsToRedeem: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                    })
                  }
                  className={inputClass}
                />
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  title="Max percentage of eligible order payable via points"
                  value={rewardsConfig.maxRedemptionPercentOfOrder}
                  onChange={(e) =>
                    onChangeRewardsConfig({
                      ...rewardsConfig,
                      maxRedemptionPercentOfOrder: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: CATEGORIES & MANDATORY EXCLUSIONS */}
      {subTab === "categories" && (
        <div className="space-y-6">
          {/* Mandatory Excluded Categories */}
          <div className="rounded-2xl border border-red-200 bg-red-50/50 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#182A3A]">Mandatory Excluded Categories</h3>
                <p className="text-xs text-gray-600 mt-0.5">
                  Categories listed here can <strong>never earn or redeem</strong> loyalty points, regardless of global, category, or product-level settings.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Type category name to exclude..."
                value={newExcludedCat}
                onChange={(e) => setNewExcludedCat(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddExcludedCategory();
                  }
                }}
                className="flex-1 min-w-[200px] rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-[#182A3A] focus:border-red-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleAddExcludedCategory()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Exclude Category
              </button>
            </div>

            {knownCategories.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {knownCategories
                  .filter(
                    (kc) =>
                      !rewardsConfig.excludedCategories.some(
                        (ex) => normalizeCategoryKey(ex) === normalizeCategoryKey(kc.category)
                      )
                  )
                  .slice(0, 12)
                  .map((kc) => (
                    <button
                      key={`${kc.shop}-${kc.category}`}
                      type="button"
                      onClick={() => handleAddExcludedCategory(kc.category)}
                      className="cursor-pointer rounded-full border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                    >
                      + {kc.category}
                    </button>
                  ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {rewardsConfig.excludedCategories.length === 0 ? (
                <span className="text-xs text-gray-500">No mandatory category exclusions active.</span>
              ) : (
                rewardsConfig.excludedCategories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white"
                  >
                    <span>{cat}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExcludedCategory(cat)}
                      aria-label={`Remove ${cat} exclusion`}
                      className="cursor-pointer rounded-full p-0.5 hover:bg-white/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Category-Specific Rules */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#182A3A]">Category-Level Reward Rules</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Override global basis, rate, or caps per category. Individual product overrides still take precedence unless a category is mandatorily excluded.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={newRuleShop}
                onChange={(e) => setNewRuleShop(e.target.value as "all" | "stationery" | "levra")}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-[#182A3A]"
              >
                <option value="all">All Divisions</option>
                <option value="stationery">JA Stationery</option>
                <option value="levra">Levra Essentials</option>
              </select>
              <input
                type="text"
                list="januzen-known-categories"
                placeholder="Select or type category..."
                value={newRuleCategory}
                onChange={(e) => setNewRuleCategory(e.target.value)}
                className="flex-1 min-w-[180px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-[#182A3A]"
              />
              <datalist id="januzen-known-categories">
                {Array.from(new Set(knownCategories.map((k) => k.category))).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <button
                type="button"
                onClick={() => handleAddCategoryRule(newRuleCategory, newRuleShop)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#245B7A] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Rule
              </button>
            </div>

            {rewardsConfig.categoryRules.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-xs text-gray-500">
                All eligible categories currently inherit the Global Default policy.
              </div>
            ) : (
              <div className="space-y-3">
                {rewardsConfig.categoryRules.map((rule, idx) => {
                  const lockedByExclusion = rewardsConfig.excludedCategories.some(
                    (c) => normalizeCategoryKey(c) === normalizeCategoryKey(rule.category)
                  );
                  return (
                    <div
                      key={`${rule.shop}-${rule.category}-${idx}`}
                      className={`rounded-xl border p-4 space-y-3 ${
                        rule.explicitlyExcluded || lockedByExclusion
                          ? "border-red-200 bg-red-50/40"
                          : "border-gray-200 bg-slate-50/60"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-bold text-[#182A3A]">{rule.category}</span>
                          <span className="rounded bg-white border border-gray-200 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-600">
                            {rule.shop === "all" ? "All Divisions" : rule.shop === "stationery" ? "JA Stationery" : "Levra"}
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#182A3A]">
                            <input
                              type="checkbox"
                              checked={rule.enabled && !rule.explicitlyExcluded && !lockedByExclusion}
                              disabled={rule.explicitlyExcluded || lockedByExclusion}
                              onChange={(e) => updateCategoryRule(idx, { enabled: e.target.checked })}
                            />
                            Enabled
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-red-700">
                            <input
                              type="checkbox"
                              checked={rule.explicitlyExcluded || lockedByExclusion}
                              disabled={lockedByExclusion}
                              onChange={(e) =>
                                updateCategoryRule(idx, { explicitlyExcluded: e.target.checked })
                              }
                            />
                            Mandatory Exclusion
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCategoryRule(idx)}
                          className="cursor-pointer rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                        <select
                          value={rule.basis || ""}
                          onChange={(e) =>
                            updateCategoryRule(idx, { basis: e.target.value as RewardCalculationBasis | "" })
                          }
                          className={inputClass}
                        >
                          <option value="">Inherit Basis</option>
                          <option value="mrp">MRP-Based</option>
                          <option value="selling_price">Selling Price</option>
                          <option value="actual_paid">Actual Paid</option>
                        </select>
                        <select
                          value={rule.rateType || ""}
                          onChange={(e) =>
                            updateCategoryRule(idx, { rateType: e.target.value as RewardRateType | "" })
                          }
                          className={inputClass}
                        >
                          <option value="">Inherit Rate Type</option>
                          <option value="per_100">Pts / ₹100</option>
                          <option value="per_1">Pts / ₹1</option>
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Fixed Pts</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Rate (inherit)"
                          value={rule.rateValue ?? ""}
                          onChange={(e) =>
                            updateCategoryRule(idx, {
                              rateValue: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="Fixed pts (inherit)"
                          value={rule.fixedPoints ?? ""}
                          onChange={(e) =>
                            updateCategoryRule(idx, {
                              fixedPoints: e.target.value === "" ? undefined : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            })
                          }
                          className={inputClass}
                        />
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="Max pts/product"
                          value={rule.maxPointsPerProduct ?? ""}
                          onChange={(e) =>
                            updateCategoryRule(idx, {
                              maxPointsPerProduct:
                                e.target.value === "" ? null : Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            })
                          }
                          className={inputClass}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: INTERACTIVE CALCULATOR & PRODUCT PREVIEW */}
      {subTab === "calculator" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-[#245B7A]" />
              <div>
                <h3 className="text-sm font-bold text-[#182A3A]">Admin Reward Simulator</h3>
                <p className="text-[11px] text-gray-500">
                  Preview how points calculate before saving rules. Pick any catalog product to test its exact rule hierarchy.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                Preview Existing Product (Optional)
              </label>
              <select
                value={simProductId}
                onChange={(e) => handleSelectSimProduct(e.target.value)}
                className={inputClass}
              >
                <option value="">— Custom Simulation (No Product Override) —</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category} · Selling ₹{p.price}{p.mrp ? ` / MRP ₹${p.mrp}` : ""})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">MRP (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={simMrp}
                  onChange={(e) => setSimMrp(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">Selling Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={simSelling}
                  onChange={(e) => setSimSelling(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={simDiscount}
                  onChange={(e) => setSimDiscount(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">Quantity</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={simQty}
                  onChange={(e) => setSimQty(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">Calculation Basis</label>
                <select
                  value={simBasis}
                  onChange={(e) => setSimBasis(e.target.value as RewardCalculationBasis)}
                  className={inputClass}
                >
                  <option value="mrp">MRP-Based</option>
                  <option value="selling_price">Selling Price-Based</option>
                  <option value="actual_paid">Actual Eligible Paid</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">Rate Type</label>
                <select
                  value={simRateType}
                  onChange={(e) => setSimRateType(e.target.value as RewardRateType)}
                  className={inputClass}
                >
                  <option value="per_100">Points per ₹100</option>
                  <option value="per_1">Points per ₹1</option>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Points / Item</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">
                  {simRateType === "fixed" ? "Fixed Points / Item" : "Reward Rate"}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={simRateType === "fixed" ? simFixedPoints : simRateValue}
                  onChange={(e) =>
                    simRateType === "fixed"
                      ? setSimFixedPoints(e.target.value)
                      : setSimRateValue(e.target.value)
                  }
                  className={inputClass}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase text-gray-500">Rounding Policy</label>
                <select
                  value={simRounding}
                  onChange={(e) => setSimRounding(e.target.value as RewardRoundingPolicy)}
                  className={inputClass}
                >
                  <option value="floor">Round Down (Floor)</option>
                  <option value="round">Nearest Whole Point</option>
                  <option value="ceil">Round Up (Ceil)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#182A3A] text-white p-5 sm:p-6 shadow-md space-y-4">
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#E5A63B]">
              LIVE SIMULATION OUTPUT
            </span>
            <div className="rounded-xl bg-white/10 p-4 text-center">
              <span className="block text-xs text-slate-300">Estimated Points Earned</span>
              <span className="block font-display text-5xl font-extrabold text-[#F0BC58] tabular-nums mt-1">
                {simResult.totalEarnedPoints}
              </span>
              <span className="block text-xs text-slate-300 mt-1">
                Worth ₹{(simResult.totalEarnedPoints * rewardsConfig.pointValueInr).toFixed(2)} in future rewards
              </span>
            </div>

            {simLine && (
              <div className="space-y-2 text-xs text-slate-200 border-t border-white/10 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-400">Rule Source</span>
                  <span className="font-bold text-white">{RULE_SOURCE_LABELS[simLine.ruleSource]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Basis Used</span>
                  <span className="font-bold text-white">{BASIS_LABELS[simLine.basisUsed]}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Eligible Amount</span>
                  <span className="font-mono font-bold text-[#F0BC58]">₹{simLine.eligibleAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Raw Points (Pre-Round)</span>
                  <span className="font-mono">{simLine.rawPoints}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Rounding</span>
                  <span>{ROUNDING_LABELS[simLine.roundingPolicy]}</span>
                </div>
                {simLine.excluded && (
                  <p className="rounded-lg bg-red-500/20 border border-red-400/30 p-2.5 text-[11px] text-red-100">
                    Excluded: {simLine.exclusionReason}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: REPORTING & AUDIT LEDGER */}
      {subTab === "report" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#182A3A] flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#245B7A]" />
              Rewards Performance &amp; Liability Reporting
            </h3>
            <button
              type="button"
              onClick={fetchReport}
              disabled={reportLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-[#182A3A] hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reportLoading ? "animate-spin" : ""}`} />
              Refresh Report
            </button>
          </div>

          {reportError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
              {reportError}
            </div>
          )}

          {reportLoading && !reportData ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#245B7A]" />
              <p className="mt-2 text-xs text-gray-500">Loading immutable rewards ledger report...</p>
            </div>
          ) : (
            reportData && (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <span className="text-[10px] font-bold uppercase text-gray-500">MRP Basis Pts</span>
                    <span className="block font-display text-2xl font-extrabold text-[#245B7A] tabular-nums mt-1">
                      {reportData.basisTotals.mrp}
                    </span>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <span className="text-[10px] font-bold uppercase text-gray-500">Selling Price Pts</span>
                    <span className="block font-display text-2xl font-extrabold text-[#182A3A] tabular-nums mt-1">
                      {reportData.basisTotals.selling_price}
                    </span>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <span className="text-[10px] font-bold uppercase text-gray-500">Actual Paid Pts</span>
                    <span className="block font-display text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                      {reportData.basisTotals.actual_paid}
                    </span>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <span className="text-[10px] font-bold uppercase text-gray-500">Reward Cost</span>
                    <span className="block font-display text-2xl font-extrabold text-rose-600 tabular-nums mt-1">
                      ₹{reportData.totals.totalRedemptionCostInr.toFixed(2)}
                    </span>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 col-span-2 sm:col-span-1">
                    <span className="text-[10px] font-bold uppercase text-amber-800">Outstanding Liability</span>
                    <span className="block font-display text-2xl font-extrabold text-amber-900 tabular-nums mt-1">
                      ₹{reportData.totals.outstandingLiabilityInr.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-amber-700">
                      {reportData.totals.outstandingPoints} pts · {reportData.totals.activeHolders} holders
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {/* By Category */}
                  <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm overflow-x-auto">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-3">
                      Points Earned by Category
                    </h4>
                    {reportData.byCategory.length === 0 ? (
                      <p className="text-xs text-gray-400">No earned reward transactions yet.</p>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-gray-100 text-[10px] uppercase text-gray-500">
                          <tr>
                            <th className="py-2 pr-3">Category</th>
                            <th className="py-2 pr-3">Units</th>
                            <th className="py-2 pr-3">Eligible Value</th>
                            <th className="py-2 text-right">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {reportData.byCategory.map((row) => (
                            <tr key={`${row.shop}-${row.category}`}>
                              <td className="py-2 pr-3 font-semibold text-[#182A3A]">{row.category}</td>
                              <td className="py-2 pr-3 tabular-nums">{row.itemsCount}</td>
                              <td className="py-2 pr-3 tabular-nums">₹{row.eligibleValue.toFixed(2)}</td>
                              <td className="py-2 text-right font-bold text-[#245B7A] tabular-nums">
                                {row.pointsEarned}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* By Product */}
                  <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm overflow-x-auto">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-3">
                      Points Earned by Product
                    </h4>
                    {reportData.byProduct.length === 0 ? (
                      <p className="text-xs text-gray-400">No earned product points recorded yet.</p>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-gray-100 text-[10px] uppercase text-gray-500">
                          <tr>
                            <th className="py-2 pr-3">Product</th>
                            <th className="py-2 pr-3">Qty</th>
                            <th className="py-2 text-right">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {reportData.byProduct.map((row) => (
                            <tr key={row.productId}>
                              <td className="py-2 pr-3">
                                <span className="font-semibold text-[#182A3A] block">{row.productName}</span>
                                <span className="text-[10px] text-gray-500">
                                  MRP: {row.mrpBasisPts} · Sell: {row.sellingBasisPts} · Paid: {row.actualPaidBasisPts}
                                </span>
                              </td>
                              <td className="py-2 pr-3 tabular-nums">{row.unitsSold}</td>
                              <td className="py-2 text-right font-bold text-[#245B7A] tabular-nums">
                                {row.pointsEarned}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                {/* Immutable Audit Ledger */}
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm overflow-x-auto">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600 mb-3">
                    Immutable Loyalty Transaction Ledger ({reportData.totals.totalTransactions} entries)
                  </h4>
                  {reportData.recentTransactions.length === 0 ? (
                    <p className="text-xs text-gray-400">
                      Transactions will appear here automatically with calculation basis &amp; rate snapshots after customer orders.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs min-w-[680px]">
                      <thead className="border-b border-gray-100 text-[10px] uppercase text-gray-500">
                        <tr>
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 pr-3">Order / Type</th>
                          <th className="py-2 pr-3">Description</th>
                          <th className="py-2 pr-3">Basis Snapshot</th>
                          <th className="py-2 text-right">Points</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {reportData.recentTransactions.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-2 pr-3 text-gray-500 whitespace-nowrap">
                              {new Date(tx.createdAt).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2 pr-3">
                              <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#182A3A]">
                                {tx.type}
                              </span>
                              {tx.orderCode && (
                                <span className="block font-mono text-[10px] text-gray-500 mt-0.5">
                                  {tx.orderCode}
                                </span>
                              )}
                            </td>
                            <td className="py-2 pr-3 text-[#182A3A]">{tx.description}</td>
                            <td className="py-2 pr-3 text-[11px] text-gray-500">
                              {tx.metadata?.ruleSnapshot?.defaultBasis
                                ? `${BASIS_LABELS[tx.metadata.ruleSnapshot.defaultBasis]} · ${tx.metadata.ruleSnapshot.defaultRateValue ?? ""} (${tx.metadata.ruleSnapshot.defaultRateType ?? ""})`
                                : "—"}
                            </td>
                            <td
                              className={`py-2 text-right font-mono font-bold tabular-nums ${
                                tx.points >= 0 ? "text-emerald-700" : "text-rose-600"
                              }`}
                            >
                              {tx.points > 0 ? `+${tx.points}` : tx.points}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
