import React from "react";
import { safeLocalStorage as localStorage } from "../utils/storage";
import {
  CheckCircle,
  ShoppingBag,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  Share2,
  Award,
} from "lucide-react";
import { CartItem } from "./CartView";
import { User, ShippingAddress, Order, OrderRewardsSummary } from "../types";
import { BASIS_LABELS, formatRuleSummary } from "../utils/rewards";
import { cachedFetchJson, isRateLimited, markRateLimited } from "../lib/apiCache";
import { RazorpayGatewayModal } from "./RazorpayGatewayModal";
import { getSupabaseAccessToken } from "../lib/supabase";

interface CheckoutViewProps {
  cartItems: CartItem[];
  currentUser: User | null;
  onNavigate: (view: string, params?: Record<string, any>) => void;
  onClearCart: () => void;
}

export default function CheckoutView({
  cartItems,
  currentUser,
  onNavigate,
  onClearCart,
}: CheckoutViewProps) {
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState("");
  const [placedOrder, setPlacedOrder] = React.useState<Order | null>(null);
  const [shareLinks, setShareLinks] = React.useState<any>(null);
  const [trackingPermission, setTrackingPermission] = React.useState<string>("");

  React.useEffect(() => {
    if (placedOrder) {
      setTrackingPermission(localStorage.getItem(`tracking_permission_${placedOrder.id}`) || "");
    }
  }, [placedOrder]);

  React.useEffect(() => {
    if (!placedOrder || trackingPermission !== "granted") return;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          try {
            await fetch(`/api/orders/${placedOrder.id}/tracking/update`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lat: latitude, lng: longitude, isCustomer: true }),
            });
          } catch (err) {
            console.error("Error updating initial customer location:", err);
          }
        },
        (err) => console.warn("Failed to update initial customer location:", err),
        { enableHighAccuracy: true }
      );
    }

    const intervalId = setInterval(() => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords;
          try {
            await fetch(`/api/orders/${placedOrder.id}/tracking/update`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ lat: latitude, lng: longitude, isCustomer: true }),
            });
          } catch (err) {
            console.error("Error updating customer location on interval:", err);
          }
        },
        (err) => console.warn("Failed to update active customer location on interval:", err),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    }, 10000);

    return () => clearInterval(intervalId);
  }, [placedOrder, trackingPermission]);

  // Form States
  const [fullName, setFullName] = React.useState(currentUser?.name || "");
  const [addressLine, setAddressLine] = React.useState(currentUser?.address || "");
  const [city, setCity] = React.useState("");
  const [postalCode, setPostalCode] = React.useState("");
  const [phone, setPhone] = React.useState(currentUser?.phone || "");
  const [paymentMethod, setPaymentMethod] = React.useState("Cash on Delivery");

  // Coupon states
  const [couponInput, setCouponInput] = React.useState("");
  const [discountAmount, setDiscountAmount] = React.useState(0);
  const [appliedCoupon, setAppliedCoupon] = React.useState<string | null>(null);
  const [couponError, setCouponError] = React.useState("");
  const [couponSuccess, setCouponSuccess] = React.useState("");
  const [isValidatingCoupon, setIsValidatingCoupon] = React.useState(false);
  const [availableCoupons, setAvailableCoupons] = React.useState<any[]>([]);

  // Razorpay Overlay States
  const [showRazorpay, setShowRazorpay] = React.useState(false);

  // Settings fetched from server
  const [shippingCostPerKm, setShippingCostPerKm] = React.useState(15);
  const [deliveryDistanceKms, setDeliveryDistanceKms] = React.useState(10);
  const [gstPercentage, setGstPercentage] = React.useState(5);

  // Rewards estimate & redemption states (authoritative server-side estimate)
  const [rewardEstimate, setRewardEstimate] = React.useState<OrderRewardsSummary | null>(null);
  const [availablePoints, setAvailablePoints] = React.useState(0);
  const [redeemPointsInput, setRedeemPointsInput] = React.useState("");
  const [appliedRedeemPoints, setAppliedRedeemPoints] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    cachedFetchJson<any>("/api/settings", { ttlMs: 60_000 })
      .then((data) => {
        if (active && data) {
          if (data.shippingCostPerKm) setShippingCostPerKm(data.shippingCostPerKm);
          if (data.deliveryDistanceKms) setDeliveryDistanceKms(data.deliveryDistanceKms);
          if (data.gstPercentage) setGstPercentage(data.gstPercentage);
        }
      })
      .catch((e) => console.error("Error loading settings at checkout:", e));

    cachedFetchJson<any>("/api/public/coupons", { ttlMs: 30_000 })
      .then((data) => {
        if (active && data && data.coupons) {
          setAvailableCoupons(data.coupons);
        }
      })
      .catch((e) => console.error("Error loading coupons at checkout:", e));

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!cartItems.length) {
      setRewardEstimate(null);
      return;
    }
    if (isRateLimited()) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      const token = await getSupabaseAccessToken();
      if (!active) return;
      fetch("/api/rewards/estimate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          items: cartItems.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
            selectedOption: item.selectedOption,
          })),
          couponCode: appliedCoupon,
          redeemPoints: appliedRedeemPoints,
        }),
      })
        .then((r) => {
          if (r.status === 429) {
            markRateLimited(60_000);
            return null;
          }
          return r.ok ? r.json() : null;
        })
        .then((data) => {
          if (active && data) {
            setRewardEstimate(data.estimate || null);
            if (typeof data.availableUserPoints === "number") {
              setAvailablePoints(data.availableUserPoints);
            }
          }
        })
        .catch((err) => console.error("Rewards estimate error:", err));
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [cartItems, appliedCoupon, appliedRedeemPoints]);

  const subtotal = cartItems.reduce(
    (sum, item) =>
      sum + (item.selectedOption ? item.selectedOption.price : item.product.price) * item.quantity,
    0
  );
  const loyaltyDiscount = rewardEstimate?.loyaltyDiscountInr || 0;
  const calculatedShipping = deliveryDistanceKms * shippingCostPerKm;
  const shipping = subtotal >= 1000 || subtotal === 0 ? 0 : calculatedShipping;
  const postDiscountSubtotal = Math.max(0, subtotal - discountAmount - loyaltyDiscount);
  const tax = Math.round(postDiscountSubtotal * (gstPercentage / 100) * 100) / 100;
  const total = Math.round((postDiscountSubtotal + tax + shipping) * 100) / 100;

  const applyCouponCode = async (codeToCheck: string) => {
    if (!codeToCheck.trim()) {
      setCouponError("Please enter a valid coupon code.");
      return;
    }
    setIsValidatingCoupon(true);
    setCouponError("");
    setCouponSuccess("");
    try {
      const res = await fetch("/api/public/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: codeToCheck, basketValue: subtotal }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountAmount(data.discountAmount);
        setAppliedCoupon(codeToCheck.toUpperCase().trim());
        setCouponInput(codeToCheck.toUpperCase().trim());
        setCouponSuccess(data.message);
      } else {
        setCouponError(data.message || "Invalid or inactive discount coupon.");
        setDiscountAmount(0);
        setAppliedCoupon(null);
      }
    } catch (err) {
      console.error(err);
      setCouponError("Unable to validate coupon right now.");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setCouponInput("");
    setDiscountAmount(0);
    setAppliedCoupon(null);
    setCouponError("");
    setCouponSuccess("");
  };

  if (!currentUser) {
    return (
      <div className="mx-auto my-16 max-w-md space-y-5 rounded-2xl border border-line bg-surface p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="font-display text-2xl font-bold text-ink">Sign In to Checkout</h2>
        <p className="text-sm leading-relaxed text-muted">
          To place orders for office stationery and everyday home essentials securely, please sign
          in or create a Januzen LLP account.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("login", { redirectAfter: "checkout" })}
          className="w-full cursor-pointer rounded-lg bg-primary py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  if (cartItems.length === 0 && step !== 3) {
    return (
      <div className="mx-auto my-16 max-w-md space-y-4 rounded-2xl border border-line bg-surface p-8 text-center">
        <ShoppingBag className="mx-auto h-8 w-8 text-muted/60" />
        <h3 className="font-display text-lg font-bold text-ink">Your cart is empty</h3>
        <p className="text-sm text-muted">
          Add JA Stationery or Levra Essentials items before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
        >
          Continue Shopping
        </button>
      </div>
    );
  }

  const handleShare = async () => {
    if (!placedOrder) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "JANUZEN Order Confirmed",
          text: `My order ${placedOrder.orderId} from Januzen LLP is confirmed! Total: ₹${placedOrder.totals.total}`,
          url: "https://januzen.in",
        });
      } catch {
        // User cancelled share
      }
    } else {
      const whatsappUrl =
        shareLinks?.whatsapp ||
        `https://wa.me/?text=${encodeURIComponent(
          `Hi! I just placed an order with Januzen LLP\n\nOrder ID: ${placedOrder.orderId}\nTotal: ₹${placedOrder.totals.total}\n\nView products at: https://januzen.in`
        )}`;
      window.open(whatsappUrl, "_blank");
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !addressLine || !city || !postalCode || !phone) {
      setErrorMessage("Please fill in all required shipping and contact fields.");
      return;
    }
    setErrorMessage("");
    setStep(2);
  };

  const handlePlaceOrder = async () => {
    if (paymentMethod !== "Cash on Delivery") {
      setShowRazorpay(true);
      return;
    }
    await executeSubmission("Cash on Delivery");
  };

  const executeSubmission = async (resolvedMethod: string) => {
    setLoading(true);
    setErrorMessage("");

    const shippingAddress: ShippingAddress = {
      fullName,
      addressLine,
      city,
      postalCode,
      phone,
    };

    const orderedItems = cartItems.map((item) => ({
      productId: item.product.id,
      quantity: item.quantity,
      selectedOption: item.selectedOption,
    }));

    try {
      const token = await getSupabaseAccessToken();
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: orderedItems,
          shippingAddress,
          paymentMethod: resolvedMethod,
          couponCode: appliedCoupon,
          redeemPoints: appliedRedeemPoints,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setPlacedOrder(data.order);
        setShareLinks(data.shareLinks);
        onClearCart();
        setStep(3);
      } else {
        setErrorMessage(data.error || "Order placement failed. Please check stock availability.");
      }
    } catch {
      setErrorMessage("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Progress Steps */}
      <div className="mx-auto mb-8 flex max-w-sm items-center justify-between select-none">
        {[
          { num: 1, label: "Shipping" },
          { num: 2, label: "Review" },
          { num: 3, label: "Confirmed" },
        ].map((s, idx) => (
          <React.Fragment key={s.num}>
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold transition-colors tabular-nums ${
                  s.num === 3 && step === 3
                    ? "border-success bg-success text-white"
                    : step >= s.num
                      ? "border-primary bg-primary text-primary-fg"
                      : "border-line bg-surface text-muted"
                }`}
              >
                {s.num}
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  step >= s.num ? "text-ink" : "text-muted"
                }`}
              >
                {s.label}
              </span>
            </div>
            {idx < 2 && (
              <div
                className={`mx-3 h-0.5 flex-1 -mt-5 rounded-full ${
                  step > s.num ? "bg-primary" : "bg-line"
                }`}
              />
            )}
          </React.Fragment>
        ))}
      </div>

      {errorMessage && (
        <div className="mb-6 rounded-xl border border-sale/30 bg-sale-soft px-4 py-3 text-sm font-medium text-sale">
          {errorMessage}
        </div>
      )}

      {/* STEP 1: SHIPPING */}
      {step === 1 && (
        <form
          onSubmit={handleNextStep}
          className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8"
        >
          <div className="border-b border-line pb-4">
            <h1 className="font-display text-xl font-bold text-ink">Delivery Details</h1>
            <p className="mt-1 text-xs text-muted">
              Enter where you&apos;d like your order delivered.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-ink">Full Name</label>
              <input
                type="text"
                required
                placeholder="Recipient full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-semibold text-ink">Street Address</label>
              <input
                type="text"
                required
                placeholder="House/flat number, building, street, landmark"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">City</label>
              <input
                type="text"
                required
                placeholder="Hyderabad"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">PIN Code</label>
              <input
                type="text"
                required
                placeholder="500055"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">Phone Number</label>
              <input
                type="tel"
                required
                placeholder="+91 96665 88553"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className={`${inputClass} cursor-pointer font-medium`}
              >
                <option value="Cash on Delivery">Cash on Delivery (COD)</option>
                <option value="Online Payment">Online Payment (Card / UPI / Netbanking)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-line pt-6 sm:flex-row">
            <button
              type="button"
              onClick={() => onNavigate("cart")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Cart
            </button>
            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover sm:w-auto"
            >
              Review Order
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {/* STEP 2: REVIEW */}
      {step === 2 && (
        <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <div className="border-b border-line pb-4">
            <h1 className="font-display text-xl font-bold text-ink">Review & Confirm</h1>
            <p className="mt-1 text-xs text-muted">
              Double-check your address, items, and promo code before placing your order.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-canvas p-4 text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Deliver To
              </span>
              <p className="mt-1.5 font-semibold text-ink">{fullName}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {addressLine}, {city} - {postalCode}
                <br />
                Phone: <span className="tabular-nums">{phone}</span>
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas p-4 text-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Payment Method
              </span>
              <p className="mt-1.5 font-semibold text-ink">{paymentMethod}</p>
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-success">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Secure checkout active</span>
              </div>
            </div>
          </div>

          {/* Items Check */}
          <div className="border-t border-line pt-4">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted">
              Order Items ({cartItems.length})
            </span>
            <div className="max-h-52 divide-y divide-line overflow-y-auto">
              {cartItems.map((item) => {
                const unitPrice = item.selectedOption
                  ? item.selectedOption.price
                  : item.product.price;
                return (
                  <div
                    key={`${item.product.id}-${item.selectedOption?.name || "default"}`}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-medium text-ink">
                        {item.product.name}
                      </span>
                      <span className="text-xs text-muted">
                        Qty {item.quantity}
                        {item.selectedOption ? ` · ${item.selectedOption.name}` : ""}
                      </span>
                    </div>
                    <span className="shrink-0 font-semibold text-ink tabular-nums">
                      ₹{(unitPrice * item.quantity).toFixed(2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coupon Code */}
          <div className="space-y-2.5 border-t border-line pt-4">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <Tag className="h-3.5 w-3.5" />
              Promo Code
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter coupon code"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                disabled={appliedCoupon !== null}
                className={`${inputClass} flex-1 uppercase disabled:opacity-60`}
              />
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="cursor-pointer rounded-lg border border-sale/30 bg-sale-soft px-4 py-2 text-xs font-semibold text-sale transition-colors hover:bg-sale hover:text-white"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => applyCouponCode(couponInput)}
                  disabled={isValidatingCoupon || !couponInput}
                  className="cursor-pointer rounded-lg bg-primary px-5 py-2 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-50"
                >
                  {isValidatingCoupon ? "Checking..." : "Apply"}
                </button>
              )}
            </div>
            {couponError && <p className="text-xs font-medium text-sale">{couponError}</p>}
            {couponSuccess && <p className="text-xs font-medium text-success">{couponSuccess}</p>}

            {availableCoupons.length > 0 && !appliedCoupon && (
              <div className="rounded-xl border border-line bg-canvas p-3">
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Available Offers
                </span>
                <div className="flex flex-wrap gap-2">
                  {availableCoupons.map((c: any) => (
                    <button
                      key={c.id || c.code}
                      type="button"
                      onClick={() => applyCouponCode(c.code)}
                      className="flex cursor-pointer flex-col rounded-lg border border-line bg-surface px-3 py-1.5 text-left transition-colors hover:border-primary/50"
                    >
                      <span className="font-mono text-xs font-bold text-primary">{c.code}</span>
                      <span className="text-[11px] text-muted tabular-nums">
                        {c.discountType === "percentage"
                          ? `${c.discountValue}% off`
                          : `₹${c.discountValue} off`}{" "}
                        (min. ₹{c.minBasketValue})
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* JANUZEN Rewards Breakdown & Optional Redemption */}
          {rewardEstimate && rewardEstimate.programEnabled && (
            <div className="space-y-3 rounded-xl border border-primary/25 bg-primary-soft/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-primary" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-ink">
                    JANUZEN Rewards Estimate
                  </h4>
                </div>
                <span className="font-display text-sm font-bold text-primary tabular-nums">
                  +{rewardEstimate.totalEarnedPoints} pts
                </span>
              </div>

              {rewardEstimate.eligibleItems.length > 0 && (
                <div className="space-y-1.5 border-t border-line pt-2.5 text-xs">
                  {rewardEstimate.eligibleItems.map((line) => (
                    <div key={line.productId} className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-ink">
                          {line.productName} × {line.quantity}
                        </span>
                        <span className="block text-[11px] text-muted">
                          {BASIS_LABELS[line.basisUsed]}: ₹{line.eligibleAmount.toFixed(2)} ·{" "}
                          {formatRuleSummary(
                            line.rateTypeUsed,
                            line.rateValueUsed,
                            line.fixedPointsUsed,
                            line.basisUsed
                          )}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-success tabular-nums">
                        +{line.earnedPoints} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {rewardEstimate.excludedItems.length > 0 && (
                <div className="space-y-1 border-t border-line pt-2 text-[11px]">
                  <span className="font-semibold text-muted">Excluded from rewards:</span>
                  {rewardEstimate.excludedItems.map((line) => (
                    <div key={`ex-${line.productId}`} className="flex justify-between gap-2 text-muted">
                      <span className="truncate">{line.productName}</span>
                      <span className="text-right text-sale">{line.exclusionReason}</span>
                    </div>
                  ))}
                </div>
              )}

              {availablePoints > 0 && rewardEstimate.maxRedeemablePoints > 0 && (
                <div className="space-y-2 border-t border-line pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-ink">
                      Available balance: {availablePoints} pts (up to {rewardEstimate.maxRedeemablePoints} pts usable on eligible items)
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0"
                      max={rewardEstimate.maxRedeemablePoints}
                      placeholder={`Enter points (max ${rewardEstimate.maxRedeemablePoints})`}
                      value={redeemPointsInput}
                      onChange={(e) => setRedeemPointsInput(e.target.value)}
                      className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
                    />
                    {appliedRedeemPoints > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedRedeemPoints(0);
                          setRedeemPointsInput("");
                        }}
                        className="cursor-pointer rounded-lg border border-sale/30 bg-sale-soft px-3 py-1.5 text-xs font-semibold text-sale"
                      >
                        Remove
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const req = Math.min(
                            rewardEstimate.maxRedeemablePoints,
                            Math.max(0, Math.floor(Number(redeemPointsInput) || rewardEstimate.maxRedeemablePoints))
                          );
                          setAppliedRedeemPoints(req);
                          setRedeemPointsInput(String(req));
                        }}
                        className="cursor-pointer rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
                      >
                        Redeem
                      </button>
                    )}
                  </div>
                </div>
              )}

              <p className="text-[10px] text-muted">
                Final points are independently calculated and verified on the server from authoritative product pricing at order confirmation.
              </p>
            </div>
          )}

          {/* Totals */}
          <div className="space-y-2.5 border-t border-line pt-4 text-sm text-muted">
            <div className="flex justify-between">
              <span>Items Subtotal</span>
              <span className="font-medium text-ink tabular-nums">₹{subtotal.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between font-medium text-success">
                <span>Promo Discount ({appliedCoupon})</span>
                <span className="tabular-nums">-₹{discountAmount.toFixed(2)}</span>
              </div>
            )}
            {loyaltyDiscount > 0 && (
              <div className="flex justify-between font-medium text-success">
                <span>Rewards Redeemed ({rewardEstimate?.redeemedPoints || appliedRedeemPoints} pts)</span>
                <span className="tabular-nums">-₹{loyaltyDiscount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>GST ({gstPercentage}%)</span>
              <span className="font-medium text-ink tabular-nums">₹{tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-b border-line pb-3">
              <span>Delivery Fee</span>
              <span
                className={`font-medium tabular-nums ${
                  shipping === 0 ? "text-success" : "text-ink"
                }`}
              >
                {shipping === 0 ? "Free" : `₹${shipping.toFixed(2)}`}
              </span>
            </div>
            <div className="flex items-baseline justify-between pt-1">
              <span className="text-base font-semibold text-ink">Total Payable</span>
              <span className="font-display text-2xl font-bold text-ink tabular-nums">
                ₹{total.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-line pt-6 sm:flex-row">
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted transition-colors hover:text-primary disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Edit Delivery Details
            </button>
            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={loading}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-success px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Placing Order...
                </>
              ) : (
                <>
                  {paymentMethod === "Cash on Delivery"
                    ? "Place Order (COD)"
                    : "Proceed to Payment"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: CONFIRMED */}
      {step === 3 && placedOrder && (
        <div className="mx-auto max-w-xl space-y-6 rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckCircle className="h-8 w-8" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-ink">Order Confirmed!</h1>
            <p className="mx-auto max-w-sm text-sm text-muted">
              Thank you for shopping with Januzen LLP. Your order has been received and is being
              prepared for dispatch.
            </p>
          </div>

          <div className="mx-auto max-w-sm rounded-xl border border-line bg-canvas p-4">
            <span className="block text-xs font-medium uppercase tracking-wider text-muted">
              Order ID
            </span>
            <span className="mt-1 block font-mono text-base font-bold text-primary">
              {placedOrder.orderId}
            </span>
          </div>

          <div className="divide-y divide-line border-y border-line px-2 text-left text-sm">
            <div className="flex justify-between py-2.5">
              <span className="text-muted">Subtotal</span>
              <span className="font-medium text-ink tabular-nums">
                ₹{(placedOrder.totals.subtotal || subtotal).toFixed(2)}
              </span>
            </div>
            {(placedOrder.totals.discount || 0) > 0 && (
              <div className="flex justify-between py-2.5 text-success">
                <span>Promo Savings</span>
                <span className="font-medium tabular-nums">
                  -₹{(placedOrder.totals.discount || 0).toFixed(2)}
                </span>
              </div>
            )}
            {(placedOrder.totals.loyaltyDiscount || 0) > 0 && (
              <div className="flex justify-between py-2.5 text-success">
                <span>Rewards Redeemed ({placedOrder.totals.redeemedPoints || 0} pts)</span>
                <span className="font-medium tabular-nums">
                  -₹{(placedOrder.totals.loyaltyDiscount || 0).toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between py-2.5">
              <span className="text-muted">GST ({gstPercentage}%)</span>
              <span className="font-medium text-ink tabular-nums">
                ₹{(placedOrder.totals.tax || 0).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-muted">Delivery Fee</span>
              <span className="font-medium text-ink tabular-nums">
                {(placedOrder.totals.shipping || 0) === 0
                  ? "Free"
                  : `₹${(placedOrder.totals.shipping || 0).toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between py-3 font-display text-base font-bold text-ink">
              <span>Grand Total</span>
              <span className="tabular-nums">₹{(placedOrder.totals.total || 0).toFixed(2)}</span>
            </div>
            {placedOrder.rewardsSummary && placedOrder.rewardsSummary.totalEarnedPoints > 0 && (
              <div className="flex justify-between py-2.5 text-primary font-semibold">
                <span>JANUZEN Rewards Earned</span>
                <span className="tabular-nums">+{placedOrder.rewardsSummary.totalEarnedPoints} pts</span>
              </div>
            )}
            <div className="flex justify-between py-2.5 text-xs">
              <span className="text-muted">Payment Method</span>
              <span className="font-medium text-ink">{placedOrder.paymentMethod}</span>
            </div>
            <div className="flex justify-between py-2.5 text-xs">
              <span className="text-muted">Estimated Delivery</span>
              <span className="font-semibold text-success">Same day / Next 24 hours</span>
            </div>
          </div>

          {/* Optional Live GPS Permission */}
          {!trackingPermission ? (
            <div className="mx-auto max-w-sm space-y-3 rounded-xl border border-line bg-canvas p-4">
              <div className="flex items-center gap-3 text-left">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-ink">Enable Live Delivery Tracking?</h4>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted">
                    Share your location to track your delivery rider accurately on the map.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) {
                      (window as any).showToast?.(
                        "Geolocation is not supported by your browser.",
                        "error"
                      );
                      return;
                    }
                    navigator.geolocation.getCurrentPosition(
                      async (pos) => {
                        const { latitude, longitude } = pos.coords;
                        try {
                          await fetch(`/api/orders/${placedOrder.id}/tracking/update`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              lat: latitude,
                              lng: longitude,
                              isCustomer: true,
                            }),
                          });
                          localStorage.setItem(`tracking_permission_${placedOrder.id}`, "granted");
                          setTrackingPermission("granted");
                          (window as any).showToast?.("Live tracking enabled!", "success");
                        } catch (err) {
                          console.error("Error updating customer coords:", err);
                        }
                      },
                      () => {
                        localStorage.setItem(`tracking_permission_${placedOrder.id}`, "denied");
                        setTrackingPermission("denied");
                        (window as any).showToast?.("Using your saved delivery address.", "info");
                      }
                    );
                  }}
                  className="flex-1 cursor-pointer rounded-lg bg-primary py-2 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
                >
                  Allow Location
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem(`tracking_permission_${placedOrder.id}`, "denied");
                    setTrackingPermission("denied");
                    (window as any).showToast?.(
                      "Using your saved delivery address for delivery.",
                      "info"
                    );
                  }}
                  className="flex-1 cursor-pointer rounded-lg border border-line bg-surface py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-muted"
                >
                  Use Address
                </button>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-sm rounded-xl border border-line bg-canvas p-3 text-xs font-semibold">
              {trackingPermission === "granted" ? (
                <span className="text-success">Live GPS tracking active</span>
              ) : (
                <span className="text-muted">Using your saved delivery address</span>
              )}
            </div>
          )}

          <div className="mx-auto max-w-sm space-y-2.5 rounded-xl border border-line bg-canvas p-4">
            <button
              type="button"
              onClick={handleShare}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-95"
            >
              <Share2 className="h-4 w-4" />
              Share on WhatsApp
            </button>
            <p className="text-xs text-muted">
              Invoice sent to <span className="font-medium text-ink">{placedOrder.userEmail}</span>
            </p>
          </div>

          <p className="mx-auto max-w-xs text-xs text-muted">
            Our delivery team will contact you at <span className="tabular-nums">{phone}</span>{" "}
            regarding dispatch.
          </p>

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="flex-1 cursor-pointer rounded-lg bg-primary py-3 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              Track My Order
            </button>
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="flex-1 cursor-pointer rounded-lg border border-line bg-canvas py-3 text-sm font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      )}

      {/* Razorpay Payment Gateway Modal */}
      <RazorpayGatewayModal
        isOpen={showRazorpay}
        onClose={() => setShowRazorpay(false)}
        total={total}
        cartItems={cartItems}
        shippingAddress={{
          fullName,
          addressLine,
          city,
          postalCode,
          phone,
        }}
        appliedCoupon={appliedCoupon}
        onSuccess={(order, _paymentRecord) => {
          setShowRazorpay(false);
          setPlacedOrder(order);
          onClearCart();
          setStep(3);
        }}
      />
    </div>
  );
}
