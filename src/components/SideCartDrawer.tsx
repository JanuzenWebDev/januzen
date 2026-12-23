import React, { useEffect, useRef } from "react";
import { useClickOutside } from "../hooks/useClickOutside";
import { gsap } from "gsap";
import {
  X,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { CartItem } from "./CartView";

interface SideCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onUpdateQty: (productId: string, quantity: number, optionName?: string) => void;
  onRemoveItem: (productId: string, optionName?: string) => void;
  onNavigate: (view: string, params?: Record<string, any>) => void;
}

export default function SideCartDrawer({
  isOpen,
  onClose,
  cartItems,
  onUpdateQty,
  onRemoveItem,
  onNavigate,
}: SideCartDrawerProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);
  const emptyRef = useRef<HTMLDivElement>(null);

  const subtotal = cartItems.reduce(
    (sum, item) =>
      sum + (item.selectedOption ? item.selectedOption.price : item.product.price) * item.quantity,
    0
  );
  const tax = Math.round(subtotal * 0.05 * 100) / 100;
  const shipping = subtotal >= 1000 || subtotal === 0 ? 0 : 150;
  const total = Math.round((subtotal + tax + shipping) * 100) / 100;
  const itemCount = cartItems.reduce((acc, curr) => acc + curr.quantity, 0);

  const handleClose = () => {
    const tl = gsap.timeline({
      onComplete: onClose,
    });

    tl.to(containerRef.current, {
      x: "100%",
      duration: 0.3,
      ease: "power2.in",
    });
    tl.to(
      backdropRef.current,
      {
        opacity: 0,
        duration: 0.22,
        ease: "power1.in",
      },
      "-=0.22"
    );
  };

  useClickOutside(containerRef, handleClose, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      gsap.set(backdropRef.current, { opacity: 0 });
      gsap.set(containerRef.current, { x: "100%" });

      const tl = gsap.timeline();
      tl.to(backdropRef.current, {
        opacity: 1,
        duration: 0.25,
        ease: "power2.out",
      });
      tl.to(
        containerRef.current,
        {
          x: "0%",
          duration: 0.38,
          ease: "power3.out",
        },
        "-=0.18"
      );

      if (cartItems.length > 0 && itemsRef.current) {
        const itemRows = itemsRef.current.querySelectorAll(".cart-drawer-item");
        if (itemRows.length > 0) {
          gsap.fromTo(
            itemRows,
            { opacity: 0, y: 16 },
            {
              opacity: 1,
              y: 0,
              stagger: 0.04,
              duration: 0.3,
              ease: "power2.out",
              delay: 0.1,
            }
          );
        }
      } else if (emptyRef.current) {
        gsap.fromTo(
          emptyRef.current,
          { opacity: 0, scale: 0.96 },
          { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out", delay: 0.12 }
        );
      }
    }
  }, [isOpen, cartItems.length]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end overflow-hidden" id="side-cart-drawer">
      {/* Backdrop */}
      <div
        ref={backdropRef}
        onClick={handleClose}
        onTouchStart={handleClose}
        className="absolute inset-0 cursor-pointer bg-black/45 backdrop-blur-[2px]"
      />

      {/* Drawer Panel */}
      <div
        ref={containerRef}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line bg-surface px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-primary" />
            <h2 className="font-display text-base font-bold text-ink">Shopping Cart</h2>
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
              {itemCount}
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cart drawer"
            className="cursor-pointer rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cartItems.length === 0 ? (
            <div
              ref={emptyRef}
              className="flex h-full flex-col items-center justify-center space-y-4 py-12 text-center"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-muted text-muted">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-ink">
                  Your cart is empty
                </h3>
                <p className="mx-auto max-w-xs text-xs text-muted">
                  Explore JA Stationery and Levra Essentials to add items to your cart.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onNavigate("home");
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
              >
                Start Shopping
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div ref={itemsRef} className="space-y-3">
              {cartItems.map((item) => {
                const p = item.product;
                const isLevra = p.shop === "levra";
                const itemPrice = item.selectedOption ? item.selectedOption.price : p.price;

                return (
                  <div
                    key={`${p.id}-${item.selectedOption?.name || "default"}`}
                    className="cart-drawer-item flex gap-3.5 rounded-xl border border-line bg-canvas p-3 transition-colors hover:border-primary/30"
                  >
                    <img
                      src={p.image}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-18 w-18 shrink-0 cursor-pointer rounded-lg border border-line bg-surface-muted object-cover"
                      onClick={() => {
                        handleClose();
                        onNavigate("product-detail", { productId: p.id });
                      }}
                    />

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-medium text-primary">
                            {isLevra ? "Levra Essentials" : "JA Stationery"}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(p.id, item.selectedOption?.name)}
                            aria-label={`Remove ${p.name}`}
                            className="cursor-pointer rounded p-0.5 text-muted transition-colors hover:text-sale"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <h4
                          onClick={() => {
                            handleClose();
                            onNavigate("product-detail", { productId: p.id });
                          }}
                          className="mt-0.5 line-clamp-1 cursor-pointer font-display text-sm font-semibold text-ink transition-colors hover:text-primary"
                        >
                          {p.name}
                        </h4>
                        {item.selectedOption && (
                          <span className="mt-1 inline-block rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">
                            {item.selectedOption.name}
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between pt-1">
                        <div className="flex items-center gap-2 rounded-md border border-line bg-surface px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(p.id, item.quantity - 1, item.selectedOption?.name)
                            }
                            disabled={item.quantity <= 1}
                            aria-label="Decrease quantity"
                            className="cursor-pointer rounded p-0.5 text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[14px] text-center text-xs font-semibold text-ink tabular-nums">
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
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-display text-sm font-bold text-ink tabular-nums">
                          ₹{(itemPrice * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Summary Footer */}
        {cartItems.length > 0 && (
          <div className="space-y-4 border-t border-line bg-canvas p-5">
            {shipping > 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
                <Truck className="h-4 w-4 shrink-0 text-primary" />
                <span>
                  Add{" "}
                  <span className="font-semibold text-ink tabular-nums">
                    ₹{(1000 - subtotal).toFixed(2)}
                  </span>{" "}
                  more for free delivery
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-success/25 bg-success-soft px-3 py-2 text-xs font-medium text-success">
                <Truck className="h-4 w-4 shrink-0" />
                <span>You qualify for free delivery!</span>
              </div>
            )}

            <div className="space-y-1.5 text-xs text-muted">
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

            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Estimated Total
              </span>
              <span className="font-display text-xl font-bold text-ink tabular-nums">
                ₹{total.toFixed(2)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onNavigate("cart");
                }}
                className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onNavigate("checkout");
                }}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
              >
                Checkout
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              <span>SSL encrypted checkout</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
