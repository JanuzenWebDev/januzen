import React, { useEffect, useState } from "react";
import { ArrowLeft, Download, Printer, CheckCircle, Clock } from "lucide-react";
import { Order } from "../types";
import GlobalLoader from "./GlobalLoader";
import { getSupabaseAccessToken } from "../lib/supabase";

interface InvoiceOnlineViewProps {
  orderId: string;
  onNavigate: (page: string, params?: any) => void;
  currentUser: any;
}

export default function InvoiceOnlineView({
  orderId,
  onNavigate,
}: InvoiceOnlineViewProps) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [layout, setLayout] = useState<"standard" | "thermal">("standard");

  useEffect(() => {
    let active = true;
    getSupabaseAccessToken().then((token) => {
      if (!active) return;
      if (!token) {
        setError("Please sign in to view this invoice.");
        setLoading(false);
        return;
      }

      fetch(`/api/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => {
          if (!res.ok) throw new Error("Failed to fetch order history");
          return res.json();
        })
        .then((orders: Order[]) => {
          if (!active) return;
          const found = orders.find((o) => o.id === orderId || o.orderId === orderId);
          if (!found) {
            setError("Invoice not found or you are not authorized to view it.");
          } else {
            setOrder(found);
          }
          setLoading(false);
        })
        .catch((err) => {
          console.error(err);
          if (active) {
            setError("Error loading invoice data.");
            setLoading(false);
          }
        });
    });
    return () => { active = false; };
  }, [orderId]);

  const handleDownloadPDF = async () => {
    const token = await getSupabaseAccessToken();
    if (!token || !order) return;

    try {
      const response = await fetch(`/api/orders/${order.id}/invoice/download?token=${encodeURIComponent(token)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to download PDF");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Invoice-${order.orderId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      (window as any).showToast?.("Error generating PDF invoice.", "error");
    }
  };

  if (loading) {
    return <GlobalLoader fullScreen={false} message="Loading invoice…" />;
  }

  if (error || !order) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-canvas px-4 py-12 text-center">
        <div className="max-w-md space-y-4 rounded-2xl border border-line bg-surface p-8">
          <h2 className="font-display text-lg font-bold text-ink">Access Restricted</h2>
          <p className="text-sm text-muted">{error || "This invoice is protected."}</p>
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="cursor-pointer rounded-lg bg-primary px-6 py-2.5 text-xs font-semibold text-primary-fg hover:bg-primary-hover"
          >
            Return Home
          </button>
        </div>
      </div>
    );
  }

  const isPaid =
    order.paymentMethod !== "Cash on Delivery" || order.status.toLowerCase() === "delivered";
  const dateStr = new Date(order.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const subtotal = order.totals.subtotal;
  const discount = order.totals.discount || 0;
  const tax = order.totals.tax;
  const shipping = order.totals.shipping;
  const total = order.totals.total;

  const sa = order.shippingAddress;
  const isAddressObject = sa && typeof sa === "object";
  const addressPhone = isAddressObject ? (sa as any).phone || "N/A" : "N/A";
  const addressFullName = isAddressObject
    ? (sa as any).fullName || order.userName
    : order.userName;
  const addressLine = isAddressObject ? (sa as any).addressLine || "" : String(sa || "");
  const addressCity = isAddressObject ? (sa as any).city || "" : "";
  const addressPostalCode = isAddressObject ? (sa as any).postalCode || "" : "";

  return (
    <div className="min-h-screen bg-canvas px-4 py-8 sm:px-6 lg:px-8">
      {/* Controls */}
      <div className="mx-auto mb-6 flex max-w-4xl flex-col items-center justify-between gap-4 print:hidden sm:flex-row">
        <button
          type="button"
          onClick={() => onNavigate("orders")}
          className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-muted transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-line bg-surface p-1">
            <button
              type="button"
              onClick={() => setLayout("standard")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                layout === "standard"
                  ? "bg-primary text-primary-fg"
                  : "text-muted hover:text-ink"
              }`}
            >
              Standard Sheet
            </button>
            <button
              type="button"
              onClick={() => setLayout("thermal")}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                layout === "thermal"
                  ? "bg-primary text-primary-fg"
                  : "text-muted hover:text-ink"
              }`}
            >
              POS Slip
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>

      {/* Printable Invoice Sheet (always light paper surface for crisp print/readability) */}
      {layout === "thermal" ? (
        <div
          id="invoice-sheet"
          className="mx-auto max-w-[360px] rounded-lg border border-dashed border-slate-300 bg-white p-5 font-mono text-xs text-slate-800 shadow-md print:border-none print:p-0 print:shadow-none sm:p-6"
        >
          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-white">
              <img
                src="/logo.png"
                alt="Januzen Enterprises LLP"
                className="h-12 w-12 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <h2 className="text-sm font-extrabold tracking-tight text-[#182A3A]">JANUZEN LLP</h2>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#245B7A]">
              JA Stationery • Levra Essentials
            </p>
            <p className="text-[9px] text-slate-500">Gajularamaram, Hyderabad, Telangana 500055</p>
            <p className="text-[9px] text-slate-500">team@januzen.in | +91-9666588553</p>
          </div>

          <div className="space-y-1 border-b border-dashed border-slate-300 py-3 text-[10px]">
            <p>
              <span className="text-slate-400">DATE:</span> {dateStr}
            </p>
            <p>
              <span className="text-slate-400">RECEIPT #:</span> {order.orderId}
            </p>
            <p>
              <span className="text-slate-400">INVOICE:</span>{" "}
              {(order as any).invoiceId || `INV-${order.orderId}`}
            </p>
            <p>
              <span className="text-slate-400">CUSTOMER:</span> {order.userName}
            </p>
            <p>
              <span className="text-slate-400">PHONE:</span> {addressPhone}
            </p>
          </div>

          <div className="space-y-0.5 border-b border-dashed border-slate-300 py-2.5 text-[10px]">
            <span className="block font-bold uppercase text-slate-400">SHIP TO:</span>
            <p className="font-bold text-slate-700">{addressFullName}</p>
            <p className="text-slate-600">{addressLine}</p>
            {addressCity && (
              <p className="text-slate-600">
                {addressCity} {addressPostalCode ? `- ${addressPostalCode}` : ""}
              </p>
            )}
          </div>

          <div className="border-b border-dashed border-slate-300 py-4">
            <div className="flex justify-between border-b border-dotted border-slate-200 pb-1 text-[10px] font-bold uppercase text-slate-400">
              <span>Item</span>
              <span>Total</span>
            </div>
            <div className="space-y-2.5 divide-y divide-dashed divide-slate-100 pt-2">
              {order.items.map((item: any, index: number) => (
                <div key={item.productId || index} className="pt-2 text-[11px] first:pt-0">
                  <p className="font-bold leading-tight text-slate-900">{item.name}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">
                    {item.shop === "stationery" ? "JA Stationery" : "Levra Essentials"} •{" "}
                    {item.selectedOption?.name || "Standard"}
                  </p>
                  <div className="mt-1 flex justify-between text-[10px] text-slate-600">
                    <span>
                      {item.quantity} x ₹{Number(item.price).toFixed(2)}
                    </span>
                    <span className="font-bold text-slate-900">
                      ₹{(item.price * item.quantity).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 border-b border-dashed border-slate-300 py-3 text-[11px]">
            <div className="flex justify-between text-slate-600">
              <span>SUBTOTAL</span>
              <span>₹{Number(subtotal).toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between font-bold text-[#D94F45]">
                <span>DISCOUNT</span>
                <span>-₹{Number(discount).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>DELIVERY</span>
              <span>{shipping === 0 ? "FREE" : `₹${Number(shipping).toFixed(2)}`}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (5%)</span>
              <span>₹{Number(tax).toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-dotted border-slate-300 pt-1.5 text-sm font-extrabold text-[#182A3A]">
              <span>TOTAL</span>
              <span className="text-[#245B7A]">₹{Number(total).toFixed(2)}</span>
            </div>
          </div>

          <div className="space-y-1 py-3 text-center">
            <span className="block text-[9px] uppercase tracking-widest text-slate-400">
              PAYMENT MODE
            </span>
            <p className="text-[10px] font-bold uppercase text-slate-800">{order.paymentMethod}</p>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-100 px-2.5 py-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-700">
                {isPaid ? "PAID / CONFIRMED" : "COD / UNPAID"}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center space-y-1.5 border-b border-t border-dashed border-slate-300 bg-slate-50/50 py-4">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(
                window.location.origin + "/?page=invoice&orderId=" + order.orderId
              )}`}
              alt="Receipt QR verification"
              className="h-20 w-20 rounded border border-slate-200 bg-white p-1"
              referrerPolicy="no-referrer"
            />
            <span className="text-[8px] uppercase tracking-wider text-slate-400">
              Scan to verify receipt
            </span>
          </div>

          <div className="space-y-1 pt-4 text-center text-[9px] text-slate-400">
            <p className="font-bold text-slate-600">Thank you for shopping with Januzen Enterprises LLP!</p>
            <p>Paperless Digital Invoice</p>
          </div>
        </div>
      ) : (
        <div
          id="invoice-sheet"
          className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white text-[#182A3A] shadow-lg print:rounded-none print:border-none print:shadow-none"
        >
          <div className="h-2 w-full bg-[#245B7A]" />

          <div className="grid grid-cols-1 items-start gap-8 border-b border-slate-100 p-8 sm:p-10 md:grid-cols-2">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-white shadow-xs">
                  <img
                    src="/logo.png"
                    alt="Januzen Enterprises LLP"
                    className="h-14 w-14 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#182A3A]">
                    Januzen Enterprises LLP
                  </h1>
                </div>
              </div>
              <div className="space-y-1 text-xs text-slate-500">
                <p className="font-semibold text-slate-700">Gajularamaram, Hyderabad,</p>
                <p>Telangana - 500055</p>
                <p>Email: team@januzen.in | Phone: +91-9666588553</p>
              </div>
            </div>

            <div className="space-y-3 md:text-right">
              <span className="inline-block rounded-md border border-[#245B7A]/20 bg-[#245B7A]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#245B7A]">
                Tax Invoice
              </span>
              <div className="space-y-0.5 text-xs">
                <p className="text-slate-400">Invoice Number</p>
                <p className="font-mono text-sm font-bold text-[#182A3A]">
                  {(order as any).invoiceId || `INV-${order.orderId}`}
                </p>
              </div>
              <div className="space-y-0.5 text-xs">
                <p className="text-slate-400">Order Number</p>
                <p className="font-mono font-bold text-slate-700">{order.orderId}</p>
              </div>
              <div className="space-y-0.5 text-xs">
                <p className="text-slate-400">Date</p>
                <p className="text-slate-700">{dateStr}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 border-b border-slate-100 p-8 text-xs sm:grid-cols-2 sm:p-10">
            <div className="space-y-1.5">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Bill To
              </h3>
              <p className="text-sm font-bold text-[#182A3A]">{order.userName}</p>
              <p className="text-slate-600">{order.userEmail}</p>
              <p className="text-slate-500">Phone: {addressPhone}</p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Ship To
              </h3>
              <p className="font-bold text-[#182A3A]">{addressFullName}</p>
              <p className="text-slate-600">{addressLine}</p>
              {addressCity && (
                <p className="text-slate-600">
                  {addressCity} {addressPostalCode ? `- ${addressPostalCode}` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="p-8 sm:p-10">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 pr-4">#</th>
                    <th className="px-4 py-3">Item Description</th>
                    <th className="px-4 py-3">Brand</th>
                    <th className="px-4 py-3 text-center">Qty</th>
                    <th className="px-4 py-3 text-right">Unit Price</th>
                    <th className="py-3 pl-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((item: any, index: number) => (
                    <tr key={item.productId || index}>
                      <td className="py-4 pr-4 font-bold text-slate-400">{index + 1}</td>
                      <td className="px-4 py-4">
                        <span className="block text-sm font-semibold text-[#182A3A]">
                          {item.name}
                        </span>
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-slate-400">
                          {item.shop === "stationery" ? "JA Stationery" : "Levra Essentials"} •{" "}
                          {item.selectedOption?.name || "Standard Unit"}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-medium text-slate-600">
                        {item.brand || "JANUZEN"}
                      </td>
                      <td className="px-4 py-4 text-center font-semibold text-[#182A3A] tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-4 text-right text-slate-600 tabular-nums">
                        ₹{Number(item.price).toFixed(2)}
                      </td>
                      <td className="py-4 pl-4 text-right font-bold text-[#182A3A] tabular-nums">
                        ₹{(item.price * item.quantity).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 items-start gap-8 border-t border-slate-100 bg-[#F7F9FC] p-8 sm:p-10 md:grid-cols-2">
            <div className="flex flex-wrap items-center gap-6">
              <div className="space-y-1.5 text-xs">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Payment Information
                </span>
                <p className="font-semibold text-[#182A3A]">{order.paymentMethod}</p>
                <div className="flex items-center gap-1.5">
                  {isPaid ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-[#16845B]" />
                      <span className="text-xs font-bold uppercase text-[#16845B]">
                        Paid / Confirmed
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-4 w-4 text-[#E5A63B]" />
                      <span className="text-xs font-bold uppercase text-[#b57c18]">
                        Cash on Delivery
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-center space-y-1">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(
                    window.location.origin + "/?page=invoice&orderId=" + order.orderId
                  )}`}
                  alt="Invoice QR verification"
                  className="h-20 w-20 rounded-lg border border-slate-200 bg-white p-1"
                  referrerPolicy="no-referrer"
                />
                <span className="text-[9px] uppercase tracking-wider text-slate-400">
                  Scan to verify
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{Number(subtotal).toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between font-semibold text-[#D94F45]">
                  <span>Discount</span>
                  <span className="tabular-nums">-₹{Number(discount).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span className="tabular-nums">
                  {shipping === 0 ? "Free" : `₹${Number(shipping).toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2.5 text-slate-600">
                <span>GST (5%)</span>
                <span className="tabular-nums">₹{Number(tax).toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-1 text-base font-bold text-[#182A3A]">
                <span>Grand Total</span>
                <span className="text-lg font-extrabold text-[#245B7A] tabular-nums">
                  ₹{Number(total).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1 border-t border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            <p className="font-semibold text-[#182A3A]">
              Thank you for your business with Januzen Enterprises LLP.
            </p>
            <p>For inquiries, reach us at team@januzen.in or +91-9666588553.</p>
          </div>
        </div>
      )}
    </div>
  );
}
