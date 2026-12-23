import React from "react";
import GlobalLoader from "./GlobalLoader";
import {
  safeLocalStorage as localStorage,
  safeSessionStorage as sessionStorage,
} from "../utils/storage";
import {
  ChevronLeft,
  ShoppingBag,
  Truck,
  ShieldCheck,
  Heart,
  Share2,
  Plus,
  Minus,
  Tag,
  Star,
  Check,
  Package,
} from "lucide-react";
import { Product, ProductOption } from "../types";
import { getProductOptions } from "../utils/productOptions";
import ProductCard from "./ProductCard";

interface ProductDetailViewProps {
  productId: string;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  onAddToBag: (product: Product, quantity?: number, selectedOption?: ProductOption) => void;
  wishlistProductIds?: string[];
  onToggleWishlist?: (productId: string, productType: "stationery" | "levra") => void;
}

export default function ProductDetailView({
  productId,
  onNavigate,
  onAddToBag,
  wishlistProductIds = [],
  onToggleWishlist,
}: ProductDetailViewProps) {
  const [product, setProduct] = React.useState<Product | null>(null);
  const [related, setRelated] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [imgError, setImgError] = React.useState(false);
  const [quantity, setQuantity] = React.useState(1);
  const [copied, setCopied] = React.useState(false);
  const [justAdded, setJustAdded] = React.useState(false);
  const [selectedOption, setSelectedOption] = React.useState<ProductOption | null>(null);
  const [activeTab, setActiveTab] = React.useState<"overview" | "specs" | "reviews">("overview");

  const [reviews, setReviews] = React.useState<any[]>([]);
  const [reviewRating, setReviewRating] = React.useState(5);
  const [reviewComment, setReviewComment] = React.useState("");
  const [reviewSubmitting, setReviewSubmitting] = React.useState(false);

  const loadReviews = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${productId}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
      }
    } catch (e) {
      console.error("Failed to load product reviews:", e);
    }
  }, [productId]);

  React.useEffect(() => {
    if (productId) {
      loadReviews();
    }
  }, [productId, loadReviews]);

  const loggedInUser = React.useMemo(() => {
    try {
      const uStr =
        localStorage.getItem("januzen_user") || sessionStorage.getItem("januzen_user");
      return uStr ? JSON.parse(uStr) : null;
    } catch {
      return null;
    }
  }, []);

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      (window as any).showToast?.("Please enter a review comment.", "error");
      return;
    }
    const jwtToken =
      localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!jwtToken) {
      (window as any).showToast?.("You must be signed in to post a product review.", "error");
      return;
    }
    setReviewSubmitting(true);
    try {
      const res = await fetch(`/api/products/${productId}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${jwtToken}`,
        },
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setReviewComment("");
        setReviewRating(5);
        setReviews((prev) => [data.review, ...prev]);
        (window as any).showToast?.("Review submitted. Thank you for your feedback.", "success");
      } else {
        const data = await res.json();
        (window as any).showToast?.(data.error || "Failed to submit review.", "error");
      }
    } catch (err) {
      console.error(err);
      (window as any).showToast?.("Network error while submitting your review.", "error");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const options = product ? getProductOptions(product) : [];

  React.useEffect(() => {
    async function loadProduct() {
      setLoading(true);
      setImgError(false);
      try {
        const res = await fetch(`/api/products/${productId}`);
        if (res.ok) {
          const prodData = await res.json();
          setProduct(prodData);
          setQuantity(1);

          const opts = getProductOptions(prodData);
          if (opts.length > 0) {
            setSelectedOption(opts[1] || opts[0]);
          } else {
            setSelectedOption(null);
          }

          const relRes = await fetch(
            `/api/products?shop=${prodData.shop}&category=${encodeURIComponent(prodData.category)}`
          );
          if (relRes.ok) {
            const relData = await relRes.json();
            const filteredRel = (relData.products || [])
              .filter((p: Product) => p.id !== prodData.id)
              .slice(0, 4);
            setRelated(filteredRel);
          }
        } else {
          setProduct(null);
        }
      } catch (err) {
        console.error("Failed to load product details:", err);
      } finally {
        setLoading(false);
      }
    }

    if (productId) {
      loadProduct();
    }
  }, [productId]);

  if (loading) {
    return <GlobalLoader fullScreen={false} message="Loading product details…" />;
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-8">
          <Package className="mx-auto h-10 w-10 text-muted/60" />
          <h2 className="font-display text-xl font-bold text-ink">Product Not Found</h2>
          <p className="text-sm text-muted">
            This item is currently unavailable or its link may have changed.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            Return to Store
          </button>
        </div>
      </div>
    );
  }

  const isStationery = product.shop === "stationery";
  const shopDisplayName = isStationery ? "JA Stationery" : "Levra Essentials";
  const stockCount = product.stockQuantity ?? product.stock;
  const isOutOfStock = stockCount <= 0;
  const isLowStock = stockCount > 0 && stockCount <= 5;
  const isWishlisted = wishlistProductIds.includes(product.id);

  const hasBaseDiscount =
    !selectedOption &&
    typeof product.discountPrice === "number" &&
    product.discountPrice > 0 &&
    product.discountPrice < product.price;
  const unitPrice = selectedOption
    ? selectedOption.price
    : hasBaseDiscount
      ? product.discountPrice!
      : product.price;
  const totalDisplayPrice = unitPrice * quantity;
  const discountPercent = hasBaseDiscount
    ? Math.round(((product.price - product.discountPrice!) / product.price) * 100)
    : 0;

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length
      : 0;

  const handleAddClick = () => {
    if (isOutOfStock) return;
    onAddToBag(product, quantity, selectedOption || undefined);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Breadcrumb & Back */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate(product.shop)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-primary"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to {shopDisplayName}
        </button>

        <span className="text-xs text-muted">
          {shopDisplayName} / {product.category}
        </span>
      </div>

      {/* Main Product Section */}
      <div className="grid grid-cols-1 gap-8 rounded-2xl border border-line bg-surface p-5 sm:p-8 lg:grid-cols-2 lg:gap-12">
        {/* Image Frame */}
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-surface-muted lg:aspect-square">
          {product.image && !imgError ? (
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`h-full w-full object-cover ${isOutOfStock ? "opacity-60 grayscale" : ""}`}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
              <Package className="h-12 w-12 opacity-40" />
              <span className="text-xs font-medium">{shopDisplayName}</span>
            </div>
          )}

          {hasBaseDiscount && !isOutOfStock && (
            <span className="absolute left-4 top-4 rounded-md bg-sale px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
              Save {discountPercent}%
            </span>
          )}
        </div>

        {/* Info & Purchase Box */}
        <div className="flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-primary">
                {shopDisplayName} · {product.category}
              </span>
              {reviews.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("reviews")}
                  className="inline-flex cursor-pointer items-center gap-1 font-medium text-ink tabular-nums hover:text-primary"
                >
                  <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                  <span>{avgRating.toFixed(1)}</span>
                  <span className="text-muted">({reviews.length} reviews)</span>
                </button>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {product.name}
            </h1>

            {/* Price & Stock */}
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-y border-line py-4">
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl font-bold tracking-tight text-ink tabular-nums">
                  ₹{totalDisplayPrice.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </span>
                {hasBaseDiscount && (
                  <span className="text-base text-muted line-through tabular-nums">
                    ₹{(product.price * quantity).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </span>
                )}
                {product.unit && !selectedOption && (
                  <span className="text-xs text-muted">/ {product.unit}</span>
                )}
              </div>

              <span
                className={`text-xs font-semibold ${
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
                    ? `Only ${stockCount} left in stock`
                    : `In stock (${stockCount} available)`}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-muted">{product.description}</p>

            {/* Packaging / Unit options */}
            {options.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted">
                  Select Pack / Unit Option
                </span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {options.map((opt) => {
                    const isSelected = selectedOption?.name === opt.name;
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        onClick={() => setSelectedOption(opt)}
                        className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                          isSelected
                            ? "border-primary bg-primary-soft ring-2 ring-primary/15"
                            : "border-line bg-canvas hover:border-primary/40"
                        }`}
                      >
                        <span className="text-xs font-semibold leading-snug text-ink">
                          {opt.name}
                        </span>
                        <span className="mt-1 font-display text-sm font-bold text-primary tabular-nums">
                          ₹{opt.price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {product.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs text-muted"
                  >
                    <Tag className="h-3 w-3" />
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="space-y-5 border-t border-line pt-6">
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              {!isOutOfStock ? (
                <>
                  <div className="flex min-w-[128px] items-center justify-between rounded-lg border border-line bg-canvas px-2 py-2">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(q - 1, 1))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="cursor-pointer rounded p-1 text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="px-3 text-sm font-semibold text-ink tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(q + 1, stockCount))}
                      disabled={quantity >= stockCount}
                      aria-label="Increase quantity"
                      className="cursor-pointer rounded p-1 text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddClick}
                    className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 py-3 text-sm font-semibold transition-all ${
                      justAdded
                        ? "bg-success text-white"
                        : "bg-primary text-primary-fg hover:bg-primary-hover"
                    }`}
                  >
                    {justAdded ? (
                      <>
                        <Check className="h-4 w-4" />
                        Added to Cart
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        Add to Cart
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="flex-1 rounded-lg border border-sale/30 bg-sale-soft px-4 py-3 text-center text-sm font-semibold text-sale">
                  Currently out of stock
                </div>
              )}

              <div className="flex justify-center gap-2">
                {onToggleWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id, product.shop)}
                    aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                    className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-canvas text-ink transition-colors hover:border-sale/40 hover:text-sale"
                  >
                    <Heart
                      className={`h-5 w-5 ${isWishlisted ? "fill-sale text-sale" : "text-muted"}`}
                    />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}${window.location.pathname}?product=${product.id}`;
                    navigator.clipboard.writeText(shareUrl).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    });
                  }}
                  aria-label="Copy product link"
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-canvas text-ink transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {copied ? (
                    <Check className="h-5 w-5 text-success" />
                  ) : (
                    <Share2 className="h-5 w-5 text-muted" />
                  )}
                </button>
              </div>
            </div>

            {/* Trust assurances */}
            <div className="grid grid-cols-1 gap-3 rounded-xl bg-canvas p-4 text-xs text-muted sm:grid-cols-2">
              <div className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-primary" />
                <span>Free delivery on orders ₹1,000+</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
                <span>100% quality checked before dispatch</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-10 rounded-2xl border border-line bg-surface p-5 sm:p-8">
        <div className="flex gap-6 overflow-x-auto border-b border-line">
          {[
            { id: "overview" as const, label: "Overview" },
            { id: "specs" as const, label: "Specifications" },
            { id: "reviews" as const, label: `Reviews (${reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 cursor-pointer border-b-2 pb-3 text-sm font-semibold transition-colors ${
                activeTab === tab.id
                  ? "border-primary text-primary"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-6 text-sm leading-relaxed text-muted">
          {activeTab === "overview" && (
            <div className="max-w-3xl space-y-4">
              <p>
                This{" "}
                {isStationery
                  ? "professional office and stationery item"
                  : "curated everyday home essential"}{" "}
                reflects Januzen LLP&apos;s commitment to dependable materials and practical
                value. Every unit is inspected prior to dispatch and securely packed for
                doorstep delivery.
              </p>
              <p>
                Built for daily household routines as well as busy workplaces and retail
                buyers, it offers consistent quality you can rely on order after order.
              </p>
            </div>
          )}

          {activeTab === "specs" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-canvas p-4">
                <span className="text-xs text-muted">SKU Identifier</span>
                <p className="mt-1 font-mono text-sm font-semibold text-ink">
                  {product.id.toUpperCase()}-{product.shop.substring(0, 3).toUpperCase()}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4">
                <span className="text-xs text-muted">Division</span>
                <p className="mt-1 text-sm font-semibold text-ink">{shopDisplayName}</p>
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4">
                <span className="text-xs text-muted">GST Category</span>
                <p className="mt-1 text-sm font-semibold text-ink">5% CGST/SGST Registered</p>
              </div>
              <div className="rounded-xl border border-line bg-canvas p-4">
                <span className="text-xs text-muted">Division Reference</span>
                <p className="mt-1 font-mono text-sm font-semibold text-ink">
                  JAN-BU-{isStationery ? "STT-244CL" : "LEV-312EL"}
                </p>
              </div>
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="space-y-8">
              {/* Review Form */}
              <div className="rounded-xl border border-line bg-canvas p-5">
                {loggedInUser ? (
                  <form onSubmit={handlePostReview} className="space-y-4">
                    <div>
                      <h4 className="font-display text-sm font-semibold text-ink">
                        Write a Product Review
                      </h4>
                      <p className="mt-0.5 text-xs text-muted">
                        Share honest feedback to help other shoppers decide.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-medium text-muted">Your Rating:</span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setReviewRating(index)}
                            aria-label={`Rate ${index} stars`}
                            className="cursor-pointer p-0.5 transition-transform hover:scale-110"
                          >
                            <Star
                              className={`h-5 w-5 ${
                                index <= reviewRating
                                  ? "fill-accent text-accent"
                                  : "text-line"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <span className="text-xs font-semibold text-ink tabular-nums">
                        {reviewRating}/5
                      </span>
                    </div>

                    <textarea
                      required
                      placeholder="Describe quality, packaging, value for money, and delivery experience..."
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      className="w-full rounded-lg border border-line bg-surface p-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                    />

                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
                    >
                      {reviewSubmitting ? "Submitting..." : "Submit Review"}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-3 py-4 text-center">
                    <p className="font-display text-sm font-semibold text-ink">
                      Have you purchased this product?
                    </p>
                    <p className="text-xs text-muted">Sign in to share your review.</p>
                    <button
                      type="button"
                      onClick={() => onNavigate("login")}
                      className="cursor-pointer rounded-lg border border-primary px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft"
                    >
                      Sign In to Review
                    </button>
                  </div>
                )}
              </div>

              {/* Reviews List */}
              <div className="space-y-4">
                <h4 className="border-b border-line pb-2 font-display text-base font-semibold text-ink">
                  Customer Feedback
                </h4>
                {reviews.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    No reviews yet. Be the first to share your thoughts!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="space-y-2.5 rounded-xl border border-line bg-canvas p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            {rev.userImage ? (
                              <img
                                src={rev.userImage}
                                alt={rev.userName}
                                referrerPolicy="no-referrer"
                                className="h-8 w-8 rounded-full border border-line object-cover"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                                {rev.userName.substring(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <span className="block text-sm font-semibold text-ink">
                                {rev.userName}
                              </span>
                              <span className="block text-xs text-muted">
                                {new Date(rev.createdAt).toLocaleDateString([], {
                                  year: "numeric",
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 gap-0.5">
                            {[1, 2, 3, 4, 5].map((sIndex) => (
                              <Star
                                key={sIndex}
                                className={`h-3.5 w-3.5 ${
                                  sIndex <= rev.rating
                                    ? "fill-accent text-accent"
                                    : "text-line"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/85">
                          {rev.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-14">
          <div className="mb-6 flex items-center justify-between border-b border-line pb-3">
            <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
              Related Products
            </h2>
            <button
              type="button"
              onClick={() => onNavigate(product.shop)}
              className="cursor-pointer text-xs font-semibold text-primary hover:underline"
            >
              View all
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isWishlisted={wishlistProductIds.includes(p.id)}
                onToggleWishlist={
                  onToggleWishlist
                    ? (item) => onToggleWishlist(item.id, item.shop)
                    : undefined
                }
                onAddToCart={(item) => onAddToBag(item, 1)}
                onSelect={(item) => onNavigate("product-detail", { productId: item.id })}
                compact
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
