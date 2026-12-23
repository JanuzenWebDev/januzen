import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { Product, SantaOffer, SeasonalBadgeType, SeasonalConfig } from "../types";
import { cachedFetchJson, invalidateApiCache } from "../lib/apiCache";

export const DEFAULT_SANTA_OFFERS: SantaOffer[] = [
  {
    id: "offer_free_ship",
    badge: "FREE DELIVERY",
    message: "Ho ho ho! Free shipping on orders over ₹1,000 across Hyderabad.",
    ctaLabel: "Shop Now",
    targetPage: "stationery",
    active: true,
  },
  {
    id: "offer_stationery_gifts",
    badge: "GIFT PICKS",
    message: "Thoughtful journals, pens & desk sets ready for Christmas gifting.",
    ctaLabel: "JA Stationery",
    targetPage: "stationery",
    active: true,
  },
  {
    id: "offer_levra_home",
    badge: "HOME ESSENTIALS",
    message: "Warm up your home this season with curated Levra Essentials.",
    ctaLabel: "Explore Levra",
    targetPage: "levra",
    active: true,
  },
  {
    id: "offer_corporate_gst",
    badge: "BULK ORDERS",
    message: "Need festive office hampers? Get GST invoicing on bulk orders.",
    ctaLabel: "Request Quote",
    targetPage: "contact",
    active: true,
  },
];

export const DEFAULT_SEASONAL_CONFIG: SeasonalConfig = {
  christmasMode: true,
  snowfallEnabled: true,
  festiveDecorationsEnabled: true,
  christmasHeroEnabled: true,
  festiveCursorEnabled: true,
  peekingSantaEnabled: true,
  santaOffers: DEFAULT_SANTA_OFFERS,
};

export const SEASONAL_BADGE_OPTIONS: Array<{ value: SeasonalBadgeType; label: string }> = [
  { value: "", label: "None" },
  { value: "Christmas Pick", label: "Christmas Pick" },
  { value: "Holiday Special", label: "Holiday Special" },
  { value: "Perfect Gift", label: "Perfect Gift" },
  { value: "Festive Collection", label: "Festive Collection" },
];

export function sanitizeSantaOffers(raw: any): SantaOffer[] {
  if (!Array.isArray(raw)) return DEFAULT_SANTA_OFFERS.map((o) => ({ ...o }));
  const allowedTargets = new Set(["stationery", "levra", "home", "contact"]);
  return raw
    .filter((item) => item && typeof item === "object" && typeof item.message === "string" && item.message.trim().length > 0)
    .slice(0, 12)
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : `offer_${idx}_${Date.now()}`,
      message: String(item.message).trim().slice(0, 140),
      badge: typeof item.badge === "string" ? item.badge.trim().slice(0, 24) : "",
      ctaLabel: typeof item.ctaLabel === "string" ? item.ctaLabel.trim().slice(0, 24) : "Shop Now",
      targetPage: allowedTargets.has(item.targetPage) ? item.targetPage : "stationery",
      active: typeof item.active === "boolean" ? item.active : true,
    }));
}

export function sanitizeSeasonalConfig(raw: any): SeasonalConfig {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_SEASONAL_CONFIG,
      santaOffers: DEFAULT_SANTA_OFFERS.map((o) => ({ ...o })),
    };
  }
  return {
    christmasMode: typeof raw.christmasMode === "boolean" ? raw.christmasMode : DEFAULT_SEASONAL_CONFIG.christmasMode,
    snowfallEnabled: typeof raw.snowfallEnabled === "boolean" ? raw.snowfallEnabled : DEFAULT_SEASONAL_CONFIG.snowfallEnabled,
    festiveDecorationsEnabled:
      typeof raw.festiveDecorationsEnabled === "boolean"
        ? raw.festiveDecorationsEnabled
        : DEFAULT_SEASONAL_CONFIG.festiveDecorationsEnabled,
    christmasHeroEnabled:
      typeof raw.christmasHeroEnabled === "boolean"
        ? raw.christmasHeroEnabled
        : DEFAULT_SEASONAL_CONFIG.christmasHeroEnabled,
    festiveCursorEnabled:
      typeof raw.festiveCursorEnabled === "boolean"
        ? raw.festiveCursorEnabled
        : DEFAULT_SEASONAL_CONFIG.festiveCursorEnabled,
    peekingSantaEnabled:
      typeof raw.peekingSantaEnabled === "boolean"
        ? raw.peekingSantaEnabled
        : DEFAULT_SEASONAL_CONFIG.peekingSantaEnabled,
    santaOffers: sanitizeSantaOffers(raw.santaOffers),
  };
}

/**
 * Returns the seasonal badge to display on a product card.
 * Prioritizes explicit admin-configured `product.seasonalBadge`.
 * Otherwise tags only a curated subset of products (featured or discounted)
 * using deterministic matching so badges stay selective and tasteful.
 */
export function getProductSeasonalBadge(
  product: Product,
  christmasMode: boolean
): SeasonalBadgeType {
  if (!christmasMode) return "";
  if (product.seasonalBadge && SEASONAL_BADGE_OPTIONS.some((o) => o.value === product.seasonalBadge)) {
    return product.seasonalBadge;
  }

  const hasDiscount =
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;

  if (hasDiscount) {
    return "Holiday Special";
  }

  if (!product.featured) return "";

  const lower = `${product.name} ${product.category} ${(product.tags || []).join(" ")}`.toLowerCase();
  if (/(gift|set|pack|combo|journal|diary|notebook|planner|pen)/.test(lower)) {
    const hash = Array.from(product.id || product.name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    if (hash % 3 === 0) return "Perfect Gift";
    if (hash % 3 === 1) return "Christmas Pick";
    return "Festive Collection";
  }

  return "";
}

interface SeasonalContextValue {
  config: SeasonalConfig;
  loaded: boolean;
  refreshConfig: () => Promise<void>;
  setLocalConfig: (next: SeasonalConfig) => void;
}

const SeasonalContext = createContext<SeasonalContextValue>({
  config: DEFAULT_SEASONAL_CONFIG,
  loaded: false,
  refreshConfig: async () => {},
  setLocalConfig: () => {},
});

export function SeasonalProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<SeasonalConfig>(DEFAULT_SEASONAL_CONFIG);
  const [loaded, setLoaded] = useState(false);

  const refreshConfig = useCallback(async (force = false) => {
    try {
      const data = await cachedFetchJson<{ seasonalConfig?: SeasonalConfig }>("/api/settings", {
        ttlMs: 60_000,
        forceRefresh: force,
      });
      if (data && data.seasonalConfig) {
        setConfig(sanitizeSeasonalConfig(data.seasonalConfig));
      }
    } catch {
      // Keep default seasonal configuration if settings fetch fails
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  useEffect(() => {
    const onSeasonalUpdated = (event: Event) => {
      invalidateApiCache("/api/settings");
      const custom = event as CustomEvent<SeasonalConfig>;
      if (custom.detail) {
        setConfig(sanitizeSeasonalConfig(custom.detail));
      } else {
        refreshConfig(true);
      }
    };
    window.addEventListener("januzen:seasonal-updated", onSeasonalUpdated);
    return () => window.removeEventListener("januzen:seasonal-updated", onSeasonalUpdated);
  }, [refreshConfig]);

  const setLocalConfig = useCallback((next: SeasonalConfig) => {
    setConfig(sanitizeSeasonalConfig(next));
  }, []);

  const value = useMemo(
    () => ({ config, loaded, refreshConfig, setLocalConfig }),
    [config, loaded, refreshConfig, setLocalConfig]
  );

  return <SeasonalContext.Provider value={value}>{children}</SeasonalContext.Provider>;
}

export function useSeasonal() {
  return useContext(SeasonalContext);
}
