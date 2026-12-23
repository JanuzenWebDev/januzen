import React from "react";
import { cachedFetchJson } from "../lib/apiCache";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Truck,
  ArrowUpRight,
  X,
} from "lucide-react";
import { Product } from "../types";
import { ProductCardSkeleton } from "./SkeletonLoader";
import ProductCard from "./ProductCard";

interface ShopViewProps {
  division: "stationery" | "levra";
  initialSearch?: string;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  onAddToBag: (product: Product) => void;
  wishlistProductIds?: string[];
  onToggleWishlist?: (productId: string, productType: "stationery" | "levra") => void;
}

export default function ShopView({
  division,
  initialSearch,
  onNavigate,
  onAddToBag,
  wishlistProductIds = [],
  onToggleWishlist,
}: ShopViewProps) {
  const isStat = division === "stationery";

  // Filter States
  const [products, setProducts] = React.useState<Product[]>([]);
  const [total, setTotal] = React.useState(0);
  const [categories, setCategories] = React.useState<string[]>([]);

  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState("");
  const [priceMin, setPriceMin] = React.useState<string>("");
  const [priceMax, setPriceMax] = React.useState<string>("");
  const [sort, setSort] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pages, setPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);

  // Load categories and reset filters when active division changes
  React.useEffect(() => {
    async function loadMeta() {
      try {
        const data = await cachedFetchJson<{ categories?: string[] }>(`/api/meta/categories?shop=${division}`, {
          ttlMs: 120_000,
        });
        if (data) {
          setCategories(data.categories || []);
        }
      } catch (err) {
        console.error("Failed to load categories:", err);
      }
    }
    loadMeta();
    setSelectedCategory("");
    setSearch(initialSearch || "");
    setPriceMin("");
    setPriceMax("");
    setSort("");
    setPage(1);
  }, [division, initialSearch]);

  React.useEffect(() => {
    if (initialSearch !== undefined) {
      setSearch(initialSearch);
      setPage(1);
    }
  }, [initialSearch]);

  // Load products when filters change
  const fetchProducts = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("shop", division);
      if (search) params.append("search", search);
      if (selectedCategory) params.append("category", selectedCategory);
      if (priceMin) params.append("priceMin", priceMin);
      if (priceMax) params.append("priceMax", priceMax);
      if (sort) params.append("sort", sort);
      params.append("page", String(page));
      params.append("limit", "12");

      const data = await cachedFetchJson<{ products?: Product[]; total?: number; pages?: number }>(
        `/api/products?${params.toString()}`,
        { ttlMs: 30_000 }
      );
      if (data) {
        setProducts(data.products || []);
        setTotal(data.total || 0);
        setPages(data.pages || 1);
      }
    } catch (err) {
      console.error("Failed to load products:", err);
    } finally {
      setLoading(false);
    }
  }, [division, search, selectedCategory, priceMin, priceMax, sort, page]);

  React.useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleResetFilters = () => {
    setSearch("");
    setSelectedCategory("");
    setPriceMin("");
    setPriceMax("");
    setSort("");
    setPage(1);
  };

  const hasActiveFilters = Boolean(search || selectedCategory || priceMin || priceMax || sort);

  const FilterPanel = (
    <div className="space-y-6 rounded-xl border border-line bg-surface p-5">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line pb-4">
        <span className="flex items-center gap-2 font-display text-sm font-semibold text-ink">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          Refine Selection
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="flex cursor-pointer items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-primary"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>

      {/* Keyword search */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
          Keyword Search
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder={
              isStat ? "Notebooks, pens, binders..." : "Cleaners, organizers, towels..."
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-line bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
          Categories
        </label>
        <div className="flex max-h-60 flex-col gap-1 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("");
              setPage(1);
            }}
            className={`cursor-pointer rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              selectedCategory === ""
                ? "bg-primary-soft font-semibold text-primary"
                : "text-ink/80 hover:bg-surface-muted"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setPage(1);
              }}
              className={`cursor-pointer truncate rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                selectedCategory === cat
                  ? "bg-primary-soft font-semibold text-primary"
                  : "text-ink/80 hover:bg-surface-muted"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="space-y-3 border-t border-line pt-5">
        <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
          Price Range (₹)
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="number"
            min="0"
            placeholder="Min ₹"
            value={priceMin}
            onChange={(e) => {
              setPriceMin(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink tabular-nums placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          <input
            type="number"
            min="0"
            placeholder="Max ₹"
            value={priceMax}
            onChange={(e) => {
              setPriceMax(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink tabular-nums placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
        </div>
        {(priceMin || priceMax) && (
          <div className="text-right text-xs font-medium text-muted tabular-nums">
            Showing ₹{priceMin || "0"} – ₹{priceMax || "∞"}
          </div>
        )}
      </div>

      {/* Bulk Enquiries */}
      <div className="space-y-2 border-t border-line pt-5">
        <span className="block text-xs font-semibold uppercase tracking-wider text-accent">
          Bulk & Corporate Orders
        </span>
        <p className="text-xs leading-relaxed text-muted">
          Need wholesale quantities or custom GST invoicing? Email{" "}
          <a
            href="mailto:sales@januzen.in"
            className="font-semibold text-primary hover:underline"
          >
            sales@januzen.in
          </a>{" "}
          for a quote.
        </p>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-muted">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="cursor-pointer hover:text-primary"
        >
          Home
        </button>
        <span>/</span>
        <span className="font-medium text-ink">
          {isStat ? "JA Stationery" : "Levra Essentials"}
        </span>
      </nav>

      {/* Clean Light-First Division Header */}
      <section className="mb-8 flex flex-col justify-between gap-6 rounded-2xl border border-line bg-surface p-6 sm:p-8 md:flex-row md:items-center">
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <span>{isStat ? "Office & Writing Division" : "Household & Daily Living Division"}</span>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {isStat ? "JA Stationery" : "Levra Essentials"}
          </h1>
          <p className="text-sm leading-relaxed text-muted sm:text-[15px]">
            {isStat
              ? "Dependable writing instruments, notebooks, binders, filing systems, and desk supplies curated for offices, schools, and creative studios."
              : "Thoughtful everyday home and living essentials selected for lasting quality, cleanliness, and effortless daily routines."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink">
            <Truck className="h-4 w-4 text-success" />
            <span>Free delivery on orders ₹1,000+</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isStat ? "levra" : "stationery")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary-soft"
          >
            <span>Switch to {isStat ? "Levra Essentials" : "JA Stationery"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-1 lg:block">{FilterPanel}</aside>

        {/* Mobile Filter Drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div className="relative z-10 flex h-full w-full max-w-xs flex-col overflow-y-auto bg-canvas p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-base font-bold text-ink">Filters</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="rounded-lg border border-line bg-surface p-1.5 text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {FilterPanel}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="mt-4 w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-fg"
              >
                Show {total} Results
              </button>
            </div>
          </div>
        )}

        {/* Product Grid */}
        <main className="space-y-6 lg:col-span-3">
          {/* Toolbar */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 sm:flex-row sm:items-center sm:px-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted">
                Showing <span className="font-semibold text-ink tabular-nums">{total}</span>{" "}
                {total === 1 ? "product" : "products"}
                {selectedCategory ? (
                  <>
                    {" "}
                    in <span className="font-medium text-ink">{selectedCategory}</span>
                  </>
                ) : null}
              </span>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink lg:hidden"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="shop-sort" className="text-xs font-medium text-muted">
                Sort by
              </label>
              <select
                id="shop-sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="cursor-pointer rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink focus:border-primary focus:outline-none"
              >
                <option value="">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
                <option value="name-desc">Name: Z to A</option>
              </select>
            </div>
          </div>

          {/* Active filter chips */}
          {(search || selectedCategory || priceMin || priceMax) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-ink hover:border-primary/40"
                >
                  <span>Search: &ldquo;{search}&rdquo;</span>
                  <X className="h-3 w-3 text-muted" />
                </button>
              )}
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("");
                    setPage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-ink hover:border-primary/40"
                >
                  <span>{selectedCategory}</span>
                  <X className="h-3 w-3 text-muted" />
                </button>
              )}
              {(priceMin || priceMax) && (
                <button
                  type="button"
                  onClick={() => {
                    setPriceMin("");
                    setPriceMax("");
                    setPage(1);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-ink tabular-nums hover:border-primary/40"
                >
                  <span>
                    ₹{priceMin || "0"} – ₹{priceMax || "∞"}
                  </span>
                  <X className="h-3 w-3 text-muted" />
                </button>
              )}
            </div>
          )}

          {/* Inventory Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface px-6 py-16 text-center">
              <AlertCircle className="mb-3 h-10 w-10 text-muted/60" />
              <h2 className="font-display text-lg font-semibold text-ink">
                No products match your filters
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted">
                Try adjusting your search keywords, clearing a category filter, or widening your
                price range.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishlistProductIds.includes(p.id)}
                  onToggleWishlist={
                    onToggleWishlist
                      ? (item) => onToggleWishlist(item.id, item.shop)
                      : undefined
                  }
                  onAddToCart={onAddToBag}
                  onSelect={(item) => onNavigate("product-detail", { productId: item.id })}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-3.5 sm:px-5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page === 1}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>

              <span className="text-xs font-medium text-muted tabular-nums">
                Page <span className="font-semibold text-ink">{page}</span> of {pages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(p + 1, pages))}
                disabled={page === pages}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* B2B Wholesale Banner */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1">
              <h3 className="font-display text-sm font-semibold text-ink">
                Ordering in bulk for your office or retail business?
              </h3>
              <p className="text-xs leading-relaxed text-muted">
                Reach out to{" "}
                <a
                  href="mailto:sales@januzen.in"
                  className="font-semibold text-primary hover:underline"
                >
                  sales@januzen.in
                </a>{" "}
                for volume pricing, corporate workspaces, distribution inquiries, and custom GST
                tax invoices.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("contact")}
              className="shrink-0 cursor-pointer rounded-lg border border-line bg-canvas px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
            >
              Contact Sales Desk
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
