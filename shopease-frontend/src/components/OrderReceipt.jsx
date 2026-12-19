import { Link } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiCreditCard,
  FiFileText,
  FiMapPin,
  FiPackage,
  FiPhone,
  FiPrinter,
  FiShoppingBag,
  FiTag,
  FiUser,
} from "react-icons/fi";

import shopEaseLogo from "../assets/ShopEase.png";

const getStatusBadgeStyle = (status) => {
  const normalized = String(status || "Pending").trim().toLowerCase();

  if (["delivered", "completed"].includes(normalized)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (["return_requested", "return requested"].includes(normalized)) {
    return "border-orange-200 bg-orange-50 text-orange-700";
  }
  if (["returned"].includes(normalized)) {
    return "border-purple-200 bg-purple-50 text-purple-700";
  }
  if (["cancelled", "canceled", "failed"].includes(normalized)) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  if (["shipped", "out for delivery", "dispatched"].includes(normalized)) {
    return "border-indigo-200 bg-indigo-50 text-indigo-700";
  }
  if (["processing", "confirmed", "packed"].includes(normalized)) {
    return "border-violet-200 bg-violet-50 text-violet-700";
  }
  return "border-amber-200 bg-amber-50 text-amber-700";
};

export default function OrderReceipt({ order, isNewOrder = false }) {
  if (!order) return null;

  const items = Array.isArray(order.items) ? order.items : [];

  const computedSubtotal = items.reduce((sum, item) => {
    const unitPrice = Number(item.price) || 0;
    const discount = Number(item.discount) || 0;
    const quantity = Number(item.quantity) || 1;
    return sum + unitPrice * (1 - discount / 100) * quantity;
  }, 0);

  const subtotal =
    order.subtotal != null ? Number(order.subtotal) || 0 : computedSubtotal;
  const couponDiscount = Number(order.couponDiscount) || 0;
  const shipping =
    order.shipping != null
      ? Number(order.shipping) || 0
      : subtotal >= 999 || subtotal === 0
        ? 0
        : 49;
  const grandTotal =
    order.total != null
      ? Number(order.total) || 0
      : Math.max(0, subtotal - couponDiscount) + shipping;

  const totalUnits = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  return (
    <section className="min-h-screen bg-[#F8F9FC] px-3 py-6 sm:px-6 sm:py-10 lg:px-8 print:min-h-0 print:bg-white print:p-0">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <Link
            to="/orders"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            <FiArrowLeft className="h-4 w-4" />
            Back to Order History
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
          >
            <FiPrinter className="h-4 w-4" />
            Print / Save Invoice
          </button>
        </div>

        {/* New Order Banner */}
        {isNewOrder && (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-950 p-5 text-white shadow-lg sm:p-8 print:hidden">
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
                <FiCheckCircle className="h-6 w-6" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Order Confirmed
                </span>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Thank you for your purchase!
                </h1>
                <p className="mt-1 text-sm text-emerald-100/80">
                  Your order <span className="font-bold text-white">#{order.id}</span> has been placed successfully. Your official receipt is below.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Receipt Sheet */}
        <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm print:rounded-none print:border-slate-300 print:shadow-none">
          {/* Header */}
          <div className="border-b border-slate-200 bg-slate-50/70 p-4 sm:p-8 print:bg-white">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
              <div>
                <img
                  src={shopEaseLogo}
                  alt="ShopEase"
                  className="h-9 w-auto object-contain"
                />
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                  <FiFileText className="h-3.5 w-3.5 text-indigo-600" />
                  Tax Invoice &amp; Order Receipt
                </div>
              </div>

              <div className="space-y-2 sm:text-right">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Order Reference
                  </p>
                  <p className="break-all font-mono text-base font-bold text-slate-900 sm:text-lg">
                    #{order.id}
                  </p>
                </div>

                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 sm:justify-end">
                  <FiCalendar className="h-3.5 w-3.5" />
                  {order.createdAt &&
                  !Number.isNaN(new Date(order.createdAt).getTime())
                    ? new Date(order.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Date unavailable"}
                </p>

                <div>
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeStyle(
                      order.status
                    )}`}
                  >
                    {order.status || "PLACED"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Customer & Payment Details */}
          <div className="grid grid-cols-1 gap-4 border-b border-slate-100 p-4 sm:grid-cols-2 sm:gap-5 sm:p-8">
            <div className="rounded-2xl border border-slate-200/70 bg-slate-50/50 p-4 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Shipping Destination
              </p>

              <div className="mt-3 space-y-2 text-sm text-slate-700">
                <p className="flex items-center gap-2 font-bold text-slate-900">
                  <FiUser className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>{order.customerName || "Customer"}</span>
                </p>

                {order.phone && (
                  <p className="flex items-center gap-2 text-slate-600">
                    <FiPhone className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="tabular-nums">{order.phone}</span>
                  </p>
                )}

                <p className="flex items-start gap-2 text-slate-600">
                  <FiMapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span>
                    {[order.address, order.city, order.state]
                      .filter(Boolean)
                      .join(", ") || "Address unavailable"}
                    {order.pincode ? ` - ${order.pincode}` : ""}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-slate-50/50 p-4 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Payment Summary
              </p>

              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600">
                    <FiCreditCard className="h-4 w-4 shrink-0 text-indigo-600" />
                    Payment Method
                  </span>
                  <span className="font-semibold text-slate-900">
                    {order.payment || "COD"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Items Ordered</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {items.length} ({totalUnits}{" "}
                    {totalUnits === 1 ? "unit" : "units"})
                  </span>
                </div>

                {order.couponCode && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <FiTag className="h-3.5 w-3.5 text-emerald-600" />
                      Promo Code
                    </span>
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                      {order.couponCode}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="p-4 sm:p-8">
            <h2 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
              Itemized Summary
            </h2>

            {items.length > 0 ? (
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
                <table className="w-full min-w-[300px] text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3 py-3 sm:px-4">Item</th>
                      <th className="hidden px-4 py-3 text-right sm:table-cell">
                        Unit Price
                      </th>
                      <th className="px-2 py-3 text-center sm:px-4">Qty</th>
                      <th className="px-3 py-3 text-right sm:px-4">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, index) => {
                      const unitPrice = Number(item.price) || 0;
                      const discount = Number(item.discount) || 0;
                      const finalUnitPrice = unitPrice * (1 - discount / 100);
                      const quantity = Number(item.quantity) || 1;
                      const lineTotal = finalUnitPrice * quantity;

                      return (
                        <tr key={item.productId || item.id || index}>
                          <td className="px-3 py-3 sm:px-4 sm:py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[#F6F7FA] p-1 print:hidden">
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.title || "Ordered product"}
                                    className="h-full w-full object-contain"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-slate-400">
                                    <FiPackage className="h-4 w-4" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900">
                                  {item.title || "Product"}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500 sm:hidden">
                                  ₹{Math.round(finalUnitPrice).toLocaleString("en-IN")} each
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="tabular-nums hidden px-4 py-3.5 text-right text-slate-600 sm:table-cell">
                            <span>₹{Math.round(finalUnitPrice).toLocaleString("en-IN")}</span>
                            {discount > 0 && (
                              <span className="ml-1.5 text-xs text-slate-400 line-through">
                                ₹{Math.round(unitPrice).toLocaleString("en-IN")}
                              </span>
                            )}
                          </td>

                          <td className="tabular-nums px-2 py-3 text-center font-semibold text-slate-700 sm:px-4 sm:py-3.5">
                            {quantity}
                          </td>

                          <td className="tabular-nums px-3 py-3 text-right font-bold text-slate-900 sm:px-4 sm:py-3.5">
                            ₹{Math.round(lineTotal).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                No item details recorded for this order.
              </p>
            )}

            {/* Totals Breakdown */}
            <div className="mt-6 flex justify-end">
              <div className="w-full space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 sm:max-w-sm">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    ₹{Math.round(Number(subtotal) || 0).toLocaleString("en-IN")}
                  </span>
                </div>

                {couponDiscount > 0 && (
                  <div className="flex items-center justify-between text-sm text-emerald-700">
                    <span>
                      Promo Discount
                      {order.couponCode ? ` (${order.couponCode})` : ""}
                    </span>
                    <span className="tabular-nums font-semibold">
                      -₹{Math.round(Number(couponDiscount) || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Shipping</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {shipping === 0
                      ? "FREE"
                      : `₹${Math.round(Number(shipping) || 0).toLocaleString("en-IN")}`}
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-300 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-slate-900">
                      Total Amount
                    </span>
                    <span className="tabular-nums text-2xl font-extrabold text-indigo-700">
                      ₹{Math.round(Number(grandTotal) || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-4 text-center text-xs text-slate-500">
            Thank you for shopping with ShopEase. Retain this invoice for your records.
          </div>
        </article>

        {/* Bottom Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between print:hidden">
          <Link
            to="/orders"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiPackage className="h-4 w-4" />
            All Orders
          </Link>

          <Link
            to="/products"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <FiShoppingBag className="h-4 w-4" />
            Continue Shopping
            <FiArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
