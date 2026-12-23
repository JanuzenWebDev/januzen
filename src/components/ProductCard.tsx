import React, { useRef, useState } from "react";
import { Heart, ShoppingBag, Check, Package, Star } from "lucide-react";
import { Product } from "../types";
import { useSeasonal, getProductSeasonalBadge } from "../config/seasonal";
import { SeasonalBadgeTag } from "./seasonal/ChristmasDecorations";
import { animateAddButtonPulse, animateHeartPop } from "../lib/animations";

interface ProductCardProps {
  key?: React.Key;
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelect: (product: Product) => void;
  compact?: boolean;
}

export default function ProductCard({
  product,
  isWishlisted = false,
  onToggleWishlist,
  onAddToCart,
  onSelect,
  compact = false,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const heartRef = useRef<SVGSVGElement | null>(null);
  const addBtnRef = useRef<HTMLButtonElement | null>(null);
  const { config: seasonal } = useSeasonal();

  const hasDiscount =
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;

  const displayPrice = hasDiscount ? product.discountPrice! : product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const seasonalBadge = getProductSeasonalBadge(product, seasonal.christmasMode);

  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;
  const divisionLabel = product.shop === "stationery" ? "JA Stationery" : "Levra Essentials";

  // Check optional rating attached dynamically by reviews or backend
  const rawRating = (product as any).rating;
  const rawReviewCount = (product as any).reviewCount;
  const hasRating = typeof rawRating === "number" && rawRating > 0;

  const handleAddClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    animateAddButtonPulse(addBtnRef.current);
    onAddToCart(product);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    animateHeartPop(heartRef.current);
    onToggleWishlist?.(product);
  };

  return (
    <article
      onClick={() => onSelect(product)}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-line bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_10px_28px_rgba(24,42,58,0.08)] dark:hover:shadow-[0_10px_28px_rgba(0,0,0,0.35)]"
    >
      {/* Image Frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        {product.image && !imgError ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className={`h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.045] ${
              isOutOfStock ? "opacity-55 grayscale" : ""
            }`}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted">
            <Package className="h-8 w-8 opacity-45" />
            <span className="text-[11px] font-medium">{divisionLabel}</span>
          </div>
        )}

        {/* Sale percent tag (only when a real discount exists) */}
        {hasDiscount && !isOutOfStock && (
          <span className="absolute left-3 top-3 rounded-md bg-sale px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white tabular-nums shadow-xs">
            -{discountPercent}%
          </span>
        )}

        {/* Optional single tasteful seasonal tag (never stacked on top of discount pill) */}
        {seasonalBadge && !isOutOfStock && (
          <SeasonalBadgeTag
            badge={seasonalBadge}
            className={hasDiscount ? "absolute bottom-2.5 left-3" : "absolute left-3 top-3"}
          />
        )}

        {isOutOfStock && (
          <span className="absolute left-3 top-3 rounded-md bg-ink/85 px-2 py-0.5 text-[11px] font-semibold text-surface">
            Sold out
          </span>
        )}

        {/* Wishlist button */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-line/80 bg-surface/95 text-ink shadow-xs backdrop-blur-xs transition-all duration-150 hover:scale-105 hover:border-sale/40 hover:text-sale"
          >
            <Heart
              ref={heartRef}
              className={`h-4 w-4 transition-colors ${
                isWishlisted ? "fill-sale text-sale" : "text-muted"
              }`}
            />
          </button>
        )}
      </div>

      {/* Content */}
      <div className={`flex flex-1 flex-col ${compact ? "p-3.5" : "p-4"}`}>
        {/* Quiet metadata */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted">
          <span className="truncate">{divisionLabel}</span>
          {hasRating && (
            <span className="inline-flex shrink-0 items-center gap-1 text-ink tabular-nums">
              <Star className="h-3 w-3 fill-accent text-accent" />
              {rawRating.toFixed(1)}
              {typeof rawReviewCount === "number" && rawReviewCount > 0 && (
                <span className="text-muted">({rawReviewCount})</span>
              )}
            </span>
          )}
        </div>

        {/* Product title */}
        <h3
          className={`mt-1.5 line-clamp-2 font-display font-semibold leading-snug text-ink transition-colors group-hover:text-primary ${
            compact ? "text-sm min-h-[2.5rem]" : "text-[15px] min-h-[2.6rem]"
          }`}
        >
          {product.name}
        </h3>

        {/* Price row */}
        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-bold tracking-tight text-ink tabular-nums">
              ₹{displayPrice.toLocaleString("en-IN")}
            </span>
            {hasDiscount && (
              <span className="text-xs text-muted line-through tabular-nums">
                ₹{product.price.toLocaleString("en-IN")}
              </span>
            )}
            {product.unit && (
              <span className="ml-auto text-[11px] text-muted">/ {product.unit}</span>
            )}
          </div>

          {/* Stock availability + action */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-medium ${
                isOutOfStock
                  ? "text-sale"
                  : isLowStock
                    ? "text-amber-600 dark:text-accent"
                    : "text-success"
              }`}
            >
              {isOutOfStock
                ? "Out of stock"
                : isLowStock
                  ? `Only ${product.stock} left`
                  : "In stock"}
            </span>
          </div>

          <button
            ref={addBtnRef}
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddClick}
            className={`mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
              isOutOfStock
                ? "cursor-not-allowed bg-surface-muted text-muted"
                : justAdded
                  ? "bg-success text-white"
                  : "bg-primary text-primary-fg hover:bg-primary-hover"
            }`}
          >
            {isOutOfStock ? (
              <span>Unavailable</span>
            ) : justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Added to Cart</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
