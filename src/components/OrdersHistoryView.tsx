import React from "react";
import {
  safeLocalStorage as localStorage,
  safeSessionStorage as sessionStorage,
} from "../utils/storage";
import { isRateLimited, markRateLimited } from "../lib/apiCache";
import {
  ShoppingBag,
  Clock,
  Truck,
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CreditCard,
  MapPin,
  RefreshCw,
  FileText,
  Download,
  MessageCircle,
} from "lucide-react";
import { Order } from "../types";
import { OrderHistorySkeleton } from "./SkeletonLoader";

interface OrdersHistoryViewProps {
  onNavigate: (view: string, params?: Record<string, any>) => void;
  currentUser: any;
}

export default function OrdersHistoryView({ onNavigate }: OrdersHistoryViewProps) {
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [cancellingId, setCancellingId] = React.useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [downloadingId, setDownloadingId] = React.useState<string | null>(null);

  const fetchUserOrders = React.useCallback(async (skipSpinner = false) => {
    if (!skipSpinner) {
      setLoading(true);
      setError("");
    }
    const token =
      localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    if (!token) {
      setError("Please sign in to view your orders.");
      setLoading(false);
      return;
    }

    if (skipSpinner && isRateLimited()) return;
    try {
      const res = await fetch("/api/orders", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 429) {
        markRateLimited(60_000);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        const sorted = data.sort(
          (a: Order, b: Order) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setOrders(sorted);
      } else if (!skipSpinner) {
        setError("Failed to retrieve order history.");
      }
    } catch (err) {
      console.error(err);
      if (!skipSpinner) {
        setError("Network error. Please try again later.");
      }
    } finally {
      if (!skipSpinner) {
        setLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    fetchUserOrders(false);
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (isRateLimited()) return;
      fetchUserOrders(true);
    }, 60_000);
    return () => clearInterval(interval);
  }, [fetchUserOrders]);

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    setActionSuccess(null);
    const token =
      localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setActionSuccess("Order cancelled successfully.");
        fetchUserOrders(true);
        setTimeout(() => setActionSuccess(null), 5000);
      } else {
        const errData = await res.json();
        setActionError(errData.error || "Failed to cancel order.");
        setTimeout(() => setActionError(null), 6000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCancellingId(null);
    }
  };

  const handleDownloadPDF = async (order: Order) => {
    setDownloadingId(order.id);
    try {
      const token =
        localStorage.getItem("januzen_token") || sessionStorage.getItem("januzen_token");
      const response = await fetch(`/api/orders/${order.id}/invoice/download?token=${token}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to generate PDF");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `JANUZEN-Invoice-${order.orderId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("PDF Download Error:", err);
      (window as any).showToast?.(
        "Error downloading PDF invoice. Please try again.",
        "error"
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const getStatusStyle = (status: string) => {
    const s = String(status || "").toLowerCase();
    switch (s) {
      case "placed":
      case "pending":
        return {
          badge: "bg-accent-soft text-accent border-accent/25",
          icon: Clock,
          label: "In Preparation",
          text: "Your order is confirmed and being packed at our Hyderabad hub.",
        };
      case "dispatched":
        return {
          badge: "bg-primary-soft text-primary border-primary/25",
          icon: Truck,
          label: "Dispatched",
          text: "Your package has been dispatched and is moving to the delivery route.",
        };
      case "out_for_delivery":
      case "outfordelivery":
        return {
          badge: "bg-primary-soft text-primary border-primary/30",
          icon: Truck,
          label: "Out for Delivery",
          text: "Our delivery partner is on the way to your address.",
        };
      case "delivered":
        return {
          badge: "bg-success-soft text-success border-success/25",
          icon: CheckCircle,
          label: "Delivered",
          text: "Order delivered. Thank you for shopping with Januzen LLP.",
        };
      case "cancelled":
        return {
          badge: "bg-sale-soft text-sale border-sale/25",
          icon: AlertTriangle,
          label: "Cancelled",
          text: "This order has been cancelled.",
        };
      default:
        return {
          badge: "bg-surface-muted text-muted border-line",
          icon: Clock,
          label: "Processing",
          text: "Preparing your shipment.",
        };
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col items-start justify-between gap-4 border-b border-line pb-5 md:flex-row md:items-center">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="mb-1 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Store
          </button>
          <h1 className="flex items-center gap-2.5 font-display text-2xl font-bold text-ink sm:text-3xl">
            <ShoppingBag className="h-6 w-6 text-primary" />
            Order History
          </h1>
          <p className="text-sm text-muted">
            Track deliveries, view invoices, and manage your past orders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchUserOrders(false)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="space-y-6">
          {[...Array(2)].map((_, i) => (
            <OrderHistorySkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-line bg-surface p-8 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-sale" />
          <h3 className="font-display text-lg font-bold text-ink">Unable to Load Orders</h3>
          <p className="text-sm text-muted">{error}</p>
          <button
            type="button"
            onClick={() => onNavigate("login")}
            className="cursor-pointer rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
          >
            Sign In
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className="mx-auto max-w-lg space-y-5 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-muted">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-ink">No Orders Yet</h3>
            <p className="mx-auto max-w-sm text-sm text-muted">
              Browse JA Stationery and Levra Essentials to place your first order.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("stationery")}
              className="cursor-pointer rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
            >
              JA Stationery
            </button>
            <button
              type="button"
              onClick={() => onNavigate("levra")}
              className="cursor-pointer rounded-lg border border-line bg-canvas px-4 py-2.5 text-xs font-semibold text-ink hover:border-primary/40 hover:text-primary"
            >
              Levra Essentials
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const statusConfig = getStatusStyle(order.status);
            const StatusIcon = statusConfig.icon;
            const sLower = String(order.status || "").toLowerCase();
            const dateStr = new Date(order.createdAt).toLocaleDateString("en-IN", {
              year: "numeric",
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });

            const progressWidth =
              sLower === "placed" || sLower === "pending"
                ? "12%"
                : sLower === "dispatched"
                  ? "42%"
                  : sLower === "out_for_delivery" || sLower === "outfordelivery"
                    ? "72%"
                    : sLower === "delivered"
                      ? "100%"
                      : "0%";

            return (
              <article
                key={order.id}
                className="overflow-hidden rounded-2xl border border-line bg-surface"
              >
                {/* Top Bar */}
                <div className="flex flex-col items-start justify-between gap-3 border-b border-line bg-canvas px-5 py-4 sm:px-6 md:flex-row md:items-center">
                  <div className="space-y-0.5">
                    <span className="block text-[11px] font-medium uppercase tracking-wider text-muted">
                      Order ID
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-ink">{order.orderId}</span>
                      <span className="text-line">|</span>
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <Calendar className="h-3.5 w-3.5" />
                        {dateStr}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusConfig.badge}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5" />
                    {statusConfig.label}
                  </span>
                </div>

                {/* Body */}
                <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                  {/* Items & Progress */}
                  <div className="space-y-5 p-5 sm:p-6 lg:col-span-2">
                    <h3 className="border-b border-line pb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                      Items ({order.items.length})
                    </h3>
                    <div className="space-y-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3.5">
                          <img
                            src={item.image}
                            referrerPolicy="no-referrer"
                            alt={item.name}
                            className="h-14 w-14 shrink-0 rounded-lg border border-line bg-surface-muted object-cover"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <h4 className="font-display text-sm font-semibold text-ink">
                              {item.name}
                            </h4>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                              <span className="font-medium text-primary">
                                {item.shop === "levra" ? "Levra Essentials" : "JA Stationery"}
                              </span>
                              <span>·</span>
                              <span className="tabular-nums">Qty {item.quantity}</span>
                              <span>·</span>
                              <span className="tabular-nums">₹{item.price.toFixed(2)} each</span>
                            </div>
                          </div>
                          <span className="shrink-0 font-display text-sm font-bold text-ink tabular-nums">
                            ₹{(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Status Insight + Delivery OTP */}
                    <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                      <p className="text-xs leading-relaxed text-muted">{statusConfig.text}</p>
                      {order.deliveryOTP &&
                        sLower !== "delivered" &&
                        sLower !== "cancelled" && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary-soft p-3">
                            <div>
                              <p className="text-xs font-semibold text-primary">
                                Delivery Verification OTP
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted">
                                Share this code with your delivery partner upon arrival.
                              </p>
                            </div>
                            <span className="rounded-md border border-line bg-surface px-3 py-1 font-mono text-lg font-bold tracking-widest text-ink tabular-nums">
                              {order.deliveryOTP}
                            </span>
                          </div>
                        )}
                    </div>

                    {/* Milestone Progress */}
                    {sLower !== "cancelled" && (
                      <div className="rounded-xl border border-line bg-canvas p-4 sm:p-5">
                        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted">
                          Delivery Progress
                        </p>
                        <div className="relative flex items-center justify-between px-1">
                          <div className="absolute left-4 right-4 top-3.5 h-1 rounded-full bg-surface-muted" />
                          <div
                            className="absolute left-4 top-3.5 h-1 rounded-full bg-primary transition-all duration-500"
                            style={{ width: `calc(${progressWidth} - 16px)`, maxWidth: "calc(100% - 32px)" }}
                          />
                          {[
                            { label: "Placed", done: ["placed", "pending", "dispatched", "out_for_delivery", "outfordelivery", "delivered"].includes(sLower) },
                            { label: "Dispatched", done: ["dispatched", "out_for_delivery", "outfordelivery", "delivered"].includes(sLower) },
                            { label: "In Transit", done: ["out_for_delivery", "outfordelivery", "delivered"].includes(sLower) },
                            { label: "Delivered", done: sLower === "delivered", isFinal: true },
                          ].map((step, i) => (
                            <div key={step.label} className="relative z-10 flex flex-col items-center gap-1.5">
                              <div
                                className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold ${
                                  step.done
                                    ? step.isFinal
                                      ? "border-success bg-success text-white"
                                      : "border-primary bg-primary text-primary-fg"
                                    : "border-line bg-surface text-muted"
                                }`}
                              >
                                {step.isFinal && step.done ? "✓" : i + 1}
                              </div>
                              <span className="text-[11px] font-medium text-ink">
                                {step.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Summary & Actions */}
                  <div className="space-y-5 bg-canvas/50 p-5 sm:p-6">
                    <div className="space-y-1.5">
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                        <MapPin className="h-3.5 w-3.5" />
                        Delivery Address
                      </h4>
                      <div className="rounded-xl border border-line bg-surface p-3.5 text-xs text-muted">
                        {typeof order.shippingAddress === "object" &&
                        order.shippingAddress !== null ? (
                          <div className="space-y-0.5">
                            <p className="font-semibold text-ink">
                              {order.shippingAddress.fullName}
                            </p>
                            <p>{order.shippingAddress.addressLine}</p>
                            <p>
                              {order.shippingAddress.city}, {order.shippingAddress.postalCode}
                            </p>
                            <p className="pt-1 tabular-nums">{order.shippingAddress.phone}</p>
                          </div>
                        ) : (
                          <p>{String(order.shippingAddress)}</p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                        <CreditCard className="h-3.5 w-3.5" />
                        Payment Method
                      </h4>
                      <p className="text-sm font-medium text-ink">
                        {order.paymentMethod || "Cash on Delivery"}
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-line pt-4 text-xs">
                      <div className="flex justify-between text-muted">
                        <span>Subtotal</span>
                        <span className="tabular-nums text-ink">
                          ₹{(order.totals?.subtotal || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-muted">
                        <span>Delivery</span>
                        <span className="tabular-nums text-ink">
                          {order.totals?.shipping === 0
                            ? "Free"
                            : `₹${(order.totals?.shipping || 0).toFixed(2)}`}
                        </span>
                      </div>
                      <div className="flex justify-between text-muted">
                        <span>GST</span>
                        <span className="tabular-nums text-ink">
                          ₹{(order.totals?.tax || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-line pt-2.5 font-display text-sm font-bold text-ink">
                        <span>Total</span>
                        <span className="tabular-nums">
                          ₹{(order.totals?.total || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate("invoice", { orderId: order.id })}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPDF(order)}
                          disabled={downloadingId === order.id}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloadingId === order.id ? "Saving..." : "PDF"}
                        </button>
                      </div>

                      {sLower !== "cancelled" && sLower !== "delivered" && (
                        <button
                          type="button"
                          onClick={() => onNavigate("live-tracking", { orderId: order.id })}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2.5 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          Track Live Map
                        </button>
                      )}

                      <a
                        href={`https://wa.me/919666588553?text=Hello%20JANUZEN%20Support,%20I%20need%20assistance%20with%20my%20order%20%23${order.orderId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-xs font-semibold text-success transition-opacity hover:opacity-90"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp Support
                      </a>

                      {sLower !== "delivered" &&
                        sLower !== "cancelled" &&
                        sLower !== "dispatched" &&
                        sLower !== "out_for_delivery" &&
                        sLower !== "outfordelivery" && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(order.id)}
                            disabled={cancellingId === order.id}
                            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sale/30 bg-sale-soft px-3 py-2 text-xs font-semibold text-sale transition-colors hover:bg-sale hover:text-white disabled:opacity-60"
                          >
                            {cancellingId === order.id ? "Cancelling..." : "Cancel Order"}
                          </button>
                        )}

                      {actionSuccess && (
                        <p className="rounded-lg bg-success-soft py-1.5 text-center text-xs font-medium text-success">
                          {actionSuccess}
                        </p>
                      )}
                      {actionError && (
                        <p className="rounded-lg bg-sale-soft py-1.5 text-center text-xs font-medium text-sale">
                          {actionError}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
