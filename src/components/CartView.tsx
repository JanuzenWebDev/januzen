import React from "react";
import {
  Trash2,
  ShoppingBag,
  Plus,
  Minus,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { Product, ProductOption } from "../types";
import { CartItemSkeleton } from "./SkeletonLoader";
import ImageWithLoader from "./ImageWithLoader";

export interface CartItem {
  product: Product;
  quantity: number;
  selectedOption?: ProductOption;
}

interface CartViewProps {
  cartItems: CartItem[];
  onUpdateQty: (productId: string, quantity: number, optionName?: string) => void;
  onRemoveItem: (productId: string, optionName?: string) => void;
  onNavigate: (view: string, params?: Record<string, any>) => void;
}

export default function CartView({
  cartItems,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
}: CartViewProps) {
  const [cartLoading, setCartLoading] = React.useState(true);

  React.useEffect(() => {
    const timer = setTimeout(() => setCartLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const subtotal = cartItems.reduce(
    (sum, item) =>
      sum + (item.selectedOption ? item.selectedOption.price : item.product.price) * item.quantity,
    0
  );
  const tax = Math.round(subtotal * 0.05 * 100) / 100;
  const shipping = subtotal >= 1000 || subtotal === 0 ? 0 : 150;
  const total = Math.round((subtotal + tax + shipping) * 100) / 100;
  const freeShippingProgress = Math.min(100, (subtotal / 1000) * 100);

  const emptyCart = cartItems.length === 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8 flex items-end justify-between border-b border-line pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Shopping Cart
          </h1>
          {!emptyCart && (
            <p className="mt-1 text-sm text-muted tabular-nums">
              {cartItems.reduce((sum, i) => sum + i.quantity, 0)} items ready for checkout
            </p>
          )}
        </div>
      </div>

      {emptyCart ? (
        <div className="space-y-5 rounded-2xl border border-dashed border-line bg-surface px-6 py-20 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-muted">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-ink">
              Your shopping cart is empty
            </h2>
            <p className="mx-auto max-w-xs text-sm text-muted">
              Browse JA Stationery and Levra Essentials to add office supplies or household
              products to your cart.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate("stationery")}
              className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Shop JA Stationery
            </button>
            <button
              type="button"
              onClick={() => onNavigate("levra")}
              className="cursor-pointer rounded-lg border border-line bg-canvas px-5 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
            >
              Shop Levra Essentials
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-3">
          {/* Items List */}
          <div className="space-y-4 lg:col-span-2">
            <div className="overflow-hidden rounded-xl border border-line bg-surface">
              <div className="hidden grid-cols-12 gap-4 border-b border-line bg-surface-muted px-6 py-3 text-xs font-semibold uppercase tracking-wider text-muted sm:grid">
                <span className="col-span-6">Product</span>
                <span className="col-span-2 text-center">Unit Price</span>
                <span className="col-span-2 text-center">Quantity</span>
                <span className="col-span-2 text-right">Subtotal</span>
              </div>

              <div className="divide-y divide-line">
                {cartLoading ? (
                  <div className="space-y-4 p-6">
                    {[...Array(Math.max(cartItems.length, 1))].map((_, i) => (
                      <CartItemSkeleton key={i} />
                    ))}
                  </div>
                ) : (
                  cartItems.map((item) => {
                    const p = item.product;
                    const itemPrice = item.selectedOption ? item.selectedOption.price : p.price;
                    const itemSub = itemPrice * item.quantity;
                    const shopLabel =
                      p.shop === "stationery" ? "JA Stationery" : "Levra Essentials";

                    return (
                      <div
                        key={`${p.id}-${item.selectedOption?.name || "default"}`}
                        className="grid grid-cols-1 items-center gap-4 px-5 py-5 sm:grid-cols-12 sm:px-6"
                      >
                        <div className="col-span-1 flex gap-4 sm:col-span-6">
                          <ImageWithLoader
                            src={p.image}
                            alt={p.name}
                            className="h-20 w-20 cursor-pointer rounded-lg object-cover"
                            containerClassName="h-20 w-20 shrink-0 rounded-lg border border-line bg-surface-muted"
                            onClick={() => onNavigate("product-detail", { productId: p.id })}
                          />
                          <div className="min-w-0">
                            <span className="block text-[11px] font-medium text-primary">
                              {shopLabel}
                            </span>
                            <h3
                              onClick={() => onNavigate("product-detail", { productId: p.id })}
                              className="mt-0.5 line-clamp-2 cursor-pointer font-display text-sm font-semibold text-ink transition-colors hover:text-primary"
                            >
                              {p.name}
                            </h3>
                            {item.selectedOption && (
                              <span className="mt-1 inline-block rounded-md border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                                {item.selectedOption.name}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onRemoveItem(p.id, item.selectedOption?.name)}
                              className="mt-2 flex cursor-pointer items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-sale"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </div>
                        </div>

                        <div className="col-span-1 flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-center sm:col-span-2 sm:block sm:bg-transparent sm:p-0">
                          <span className="text-xs text-muted sm:hidden">Price</span>
                          <span className="text-sm font-medium text-ink tabular-nums">
                            ₹{itemPrice.toFixed(2)}
                          </span>
                        </div>

                        <div className="col-span-1 flex items-center justify-between rounded-lg bg-canvas px-3 py-2 sm:col-span-2 sm:justify-center sm:bg-transparent sm:p-0">
                          <span className="text-xs text-muted sm:hidden">Quantity</span>
                          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(p.id, item.quantity - 1, item.selectedOption?.name)
                              }
                              disabled={item.quantity <= 1}
                              aria-label="Decrease quantity"
                              className="cursor-pointer rounded p-0.5 text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[18px] text-center text-xs font-semibold text-ink tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQty(p.id, item.quantity + 1, item.selectedOption?.name)
                              }
                              disabled={item.quantity >= p.stock}
                              aria-label="Increase quantity"
                              className="cursor-pointer rounded p-0.5 text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="col-span-1 flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-right sm:col-span-2 sm:block sm:bg-transparent sm:p-0">
                          <span className="text-xs text-muted sm:hidden">Subtotal</span>
                          <span className="font-display text-sm font-bold text-ink tabular-nums">
                            ₹{itemSub.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              Continue Shopping
            </button>
          </div>

          {/* Order Summary Sidebar */}
          <aside className="lg:col-span-1">
            <div className="sticky top-28 space-y-5 rounded-xl border border-line bg-surface p-6">
              <h2 className="border-b border-line pb-3 font-display text-lg font-bold text-ink">
                Order Summary
              </h2>

              {/* Free Shipping Progress */}
              <div className="space-y-2 rounded-lg bg-canvas p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-ink">
                  <Truck className="h-4 w-4 shrink-0 text-success" />
                  {shipping === 0 ? (
                    <span className="text-success">You&apos;ve unlocked free delivery!</span>
                  ) : (
                    <span>
                      Add{" "}
                      <span className="font-semibold tabular-nums">
                        ₹{(1000 - subtotal).toFixed(2)}
                      </span>{" "}
                      more for free delivery
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-success transition-all duration-300"
                    style={{ width: `${freeShippingProgress}%` }}
                  />
                </div>
              </div>

              <div className="space-y-3 text-sm text-muted">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-medium text-ink tabular-nums">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated GST (5%)</span>
                  <span className="font-medium text-ink tabular-nums">₹{tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span
                    className={`font-medium tabular-nums ${
                      shipping === 0 ? "text-success" : "text-ink"
                    }`}
                  >
                    {shipping === 0 ? "Free" : `₹${shipping.toFixed(2)}`}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <span className="text-sm font-semibold text-ink">Total</span>
                <span className="font-display text-2xl font-bold text-ink tabular-nums">
                  ₹{total.toFixed(2)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("checkout")}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="flex items-center justify-center gap-1.5 text-xs text-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-success" />
                <span>Secure SSL encrypted checkout</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
