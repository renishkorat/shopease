import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Eye,
  Printer,
  X,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Check,
} from "lucide-react";
import api, {
  formatCurrency,
  formatDate,
  getErrorMessage,
  resolveMediaUrl,
} from "../services/api";
import { useToast } from "../context/contexts";

const ORDER_STATUS_META = {
  PLACED: {
    label: "Pending (Placed)",
    cls: "bg-amber-50 text-amber-800 border border-amber-200",
  },
  CONFIRMED: {
    label: "Processing (Confirmed)",
    cls: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  SHIPPED: {
    label: "Shipped",
    cls: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  },
  DELIVERED: {
    label: "Delivered",
    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  RETURN_REQUESTED: {
    label: "Return Requested",
    cls: "bg-orange-50 text-orange-700 border border-orange-200",
  },
  RETURNED: {
    label: "Returned",
    cls: "bg-purple-50 text-purple-700 border border-purple-200",
  },
  CANCELLED: {
    label: "Cancelled",
    cls: "bg-rose-50 text-rose-700 border border-rose-200",
  },
};

const PAYMENT_STATUS_META = {
  PENDING: "bg-amber-50 text-amber-800 border border-amber-200",
  PAID: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  FAILED: "bg-rose-50 text-rose-700 border border-rose-200",
  REFUNDED: "bg-purple-50 text-purple-700 border border-purple-200",
};

const ORDER_STATUS_OPTIONS = {
  PLACED: [
    { value: "PLACED", label: "Pending (Placed)" },
    { value: "CONFIRMED", label: "Processing (Confirmed)" },
    { value: "SHIPPED", label: "Shipped" },
    { value: "DELIVERED", label: "Delivered" },
    { value: "CANCELLED", label: "Cancelled" },
  ],
  CONFIRMED: [
    { value: "CONFIRMED", label: "Processing (Confirmed)" },
    { value: "SHIPPED", label: "Shipped" },
    { value: "DELIVERED", label: "Delivered" },
    { value: "CANCELLED", label: "Cancelled" },
  ],
  SHIPPED: [
    { value: "SHIPPED", label: "Shipped" },
    { value: "DELIVERED", label: "Delivered" },
    { value: "CANCELLED", label: "Cancelled" },
  ],
  DELIVERED: [{ value: "DELIVERED", label: "Delivered" }],
  RETURN_REQUESTED: [
    { value: "RETURN_REQUESTED", label: "Return Requested" },
    { value: "RETURNED", label: "Accept Return (Restock & Refund)" },
    { value: "DELIVERED", label: "Reject Return (Keep Delivered)" },
  ],
  RETURNED: [{ value: "RETURNED", label: "Returned (Restock & Refund)" }],
  CANCELLED: [{ value: "CANCELLED", label: "Cancelled" }],
};

export default function OrderManagement() {
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("ALL");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusDraft, setStatusDraft] = useState("");
  const [paymentDraft, setPaymentDraft] = useState("");
  const [updating, setUpdating] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/orders/admin/all", {
        params: {
          search: search.trim(),
          orderStatus: orderStatusFilter,
          paymentStatus: paymentStatusFilter,
          page,
          limit: 12,
        },
      });
      setOrders(data.orders || []);
      setTotal(data.total || 0);
      setTotalPages(Math.max(1, data.totalPages || 1));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load orders"));
    } finally {
      setLoading(false);
    }
  }, [search, orderStatusFilter, paymentStatusFilter, page]);

  useEffect(() => {
    const delay = search.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      loadOrders();
    }, delay);
    return () => clearTimeout(timer);
  }, [loadOrders, search]);

  const openOrderModal = async (order) => {
    setSelectedOrder(order);
    setStatusDraft(order.orderStatus);
    setPaymentDraft(order.paymentStatus);
    try {
      const { data } = await api.get(`/orders/admin/${order._id}`);
      if (data?.order) {
        setSelectedOrder(data.order);
        setStatusDraft(data.order.orderStatus);
        setPaymentDraft(data.order.paymentStatus);
      }
    } catch {
      // Keep list row snapshot if detail fetch fails
    }
  };

  const handleUpdateOrder = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const payload = {};
    if (statusDraft && statusDraft !== selectedOrder.orderStatus) {
      payload.orderStatus = statusDraft;
    }
    if (paymentDraft && paymentDraft !== selectedOrder.paymentStatus) {
      payload.paymentStatus = paymentDraft;
    }

    if (Object.keys(payload).length === 0) {
      toast.info("No changes to save");
      return;
    }

    if (
      payload.orderStatus &&
      ["CANCELLED", "RETURNED"].includes(payload.orderStatus) &&
      !window.confirm(
        `Mark this order as ${payload.orderStatus}? This will restock items and cannot be undone.`
      )
    ) {
      return;
    }

    setUpdating(true);
    try {
      const { data } = await api.put(
        `/orders/admin/${selectedOrder._id}/status`,
        payload
      );
      toast.success("Order updated successfully");
      setSelectedOrder(data.order);
      setStatusDraft(data.order.orderStatus);
      setPaymentDraft(data.order.paymentStatus);
      await loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update order"));
    } finally {
      setUpdating(false);
    }
  };

  const handleRefundOrder = async () => {
    if (!selectedOrder) return;
    if (
      !window.confirm(
        "Mark payment for this order as REFUNDED? This action cannot be reverted."
      )
    ) {
      return;
    }
    setUpdating(true);
    try {
      const { data } = await api.put(
        `/orders/admin/${selectedOrder._id}/status`,
        { paymentStatus: "REFUNDED" }
      );
      toast.success("Payment marked as REFUNDED");
      setSelectedOrder(data.order);
      setPaymentDraft(data.order.paymentStatus);
      await loadOrders();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to process refund status"));
    } finally {
      setUpdating(false);
    }
  };

  const handleReturnDecision = async (nextStatus) => {
    if (!selectedOrder || selectedOrder.orderStatus !== "RETURN_REQUESTED") {
      return;
    }

    const isAccept = nextStatus === "RETURNED";
    const confirmMsg = isAccept
      ? "Accept this return request? Items will be restocked and paid orders will be marked REFUNDED."
      : "Reject this return request and keep the order as Delivered?";

    if (!window.confirm(confirmMsg)) {
      return;
    }

    setUpdating(true);
    try {
      const { data } = await api.put(
        `/orders/admin/${selectedOrder._id}/status`,
        { orderStatus: nextStatus }
      );
      toast.success(
        isAccept
          ? "Return accepted, stock restored"
          : "Return request rejected"
      );
      setSelectedOrder(data.order);
      setStatusDraft(data.order.orderStatus);
      setPaymentDraft(data.order.paymentStatus);
      await loadOrders();
    } catch (err) {
      toast.error(
        getErrorMessage(err, "Failed to process return request")
      );
    } finally {
      setUpdating(false);
    }
  };

  const handlePrintInvoice = () => {
    window.print();
  };

  const isTerminalOrder =
    selectedOrder &&
    ["CANCELLED", "RETURNED"].includes(selectedOrder.orderStatus);

  const isOrderStatusLocked =
    selectedOrder &&
    ["CANCELLED", "RETURNED", "DELIVERED"].includes(selectedOrder.orderStatus);

  const availableOrderStatusOptions = selectedOrder
    ? ORDER_STATUS_OPTIONS[selectedOrder.orderStatus] || [
        {
          value: selectedOrder.orderStatus,
          label:
            ORDER_STATUS_META[selectedOrder.orderStatus]?.label ||
            selectedOrder.orderStatus,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Order Management
        </h2>
        <p className="text-sm text-slate-500">
          Track customer orders, manage fulfillment &amp; refunds, and print invoices ({total} total).
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by Order ID, customer name, phone, coupon..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
          />
        </div>

        <select
          value={orderStatusFilter}
          onChange={(e) => {
            setOrderStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="ALL">All Order Statuses</option>
          <option value="PLACED">Pending (Placed)</option>
          <option value="CONFIRMED">Processing (Confirmed)</option>
          <option value="SHIPPED">Shipped</option>
          <option value="DELIVERED">Delivered</option>
          <option value="RETURN_REQUESTED">Return Requested</option>
          <option value="RETURNED">Returned</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={paymentStatusFilter}
          onChange={(e) => {
            setPaymentStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="PENDING">Payment Pending</option>
          <option value="PAID">Paid</option>
          <option value="FAILED">Failed</option>
          <option value="REFUNDED">Refunded</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">No orders found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Order ID &amp; Date</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Items</th>
                  <th className="py-3.5 px-4">Total</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Order Status</th>
                  <th className="py-3.5 px-5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {orders.map((order) => {
                  const statusMeta =
                    ORDER_STATUS_META[order.orderStatus] || {
                      label: order.orderStatus,
                      cls: "bg-slate-100 text-slate-700",
                    };
                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-mono text-xs font-bold text-slate-900">
                          #{order._id.slice(-8).toUpperCase()}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatDate(order.createdAt, true)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">
                          {order.shippingAddress?.fullName ||
                            order.user?.name ||
                            "Customer"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {order.shippingAddress?.phone ||
                            order.user?.email ||
                            "—"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-700 tabular-nums">
                        {order.items?.reduce(
                          (sum, i) => sum + Number(i.quantity || 0),
                          0
                        ) || 0}{" "}
                        item(s)
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        <p className="font-extrabold text-slate-900">
                          {formatCurrency(order.totalAmount)}
                        </p>
                        {order.couponCode && (
                          <p className="text-[11px] font-mono font-bold text-indigo-600">
                            {order.couponCode}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            PAYMENT_STATUS_META[order.paymentStatus] ||
                            "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {order.paymentMethod} · {order.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => openOrderModal(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#4ADE80] bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/25 transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">
              Page {page} of {totalPages} ({total} orders)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Details + Invoice Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 print-modal-overlay">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print-modal-shell">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between no-print">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Order #{selectedOrder._id.slice(-8).toUpperCase()}
                </h3>
                <p className="text-xs text-slate-500">
                  Placed on {formatDate(selectedOrder.createdAt, true)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintInvoice}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 print-modal-body">
              {/* Printable Invoice Section */}
              <div id="printable-invoice" className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h4 className="text-xl font-extrabold text-slate-900">
                      ShopEase Invoice
                    </h4>
                    <p className="text-xs text-slate-500 font-mono">
                      Order ID: {selectedOrder._id}
                    </p>
                    <p className="text-xs text-slate-500">
                      Date: {formatDate(selectedOrder.createdAt, true)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right text-xs text-slate-600 space-y-1">
                    <p className="font-bold text-slate-900">
                      Payment Method: {selectedOrder.paymentMethod}
                    </p>
                    <p>Payment Status: {selectedOrder.paymentStatus}</p>
                    <p>Order Status: {selectedOrder.orderStatus}</p>
                  </div>
                </div>

                {/* Customer & Shipping Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Customer Account
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedOrder.user?.name ||
                        selectedOrder.shippingAddress?.fullName}
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedOrder.user?.email || "—"}
                    </p>
                    <p className="text-xs text-slate-600">
                      Phone:{" "}
                      {selectedOrder.shippingAddress?.phone ||
                        selectedOrder.user?.phone ||
                        "—"}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Shipping Address
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedOrder.shippingAddress?.fullName}
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedOrder.shippingAddress?.address}
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedOrder.shippingAddress?.city},{" "}
                      {selectedOrder.shippingAddress?.state} -{" "}
                      {selectedOrder.shippingAddress?.postalCode}
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedOrder.shippingAddress?.country || "India"}
                    </p>
                  </div>
                </div>

                {/* Ordered Items */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">Unit Price</th>
                        <th className="py-3 px-4">Qty</th>
                        <th className="py-3 px-4 text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedOrder.items || []).map((item, idx) => (
                        <tr key={`${item.product}-${idx}`}>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={
                                  resolveMediaUrl(item.image) ||
                                  "https://placehold.co/40x40?text=Item"
                                }
                                alt={item.title}
                                className="h-9 w-9 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                              <span className="font-semibold text-slate-900">
                                {item.title}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-600 tabular-nums">
                            {formatCurrency(item.price)}
                          </td>
                          <td className="py-3 px-4 text-slate-600 tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">
                            {formatCurrency(item.price * item.quantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals */}
                <div className="flex justify-end">
                  <div className="w-full sm:w-76 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-sm tabular-nums">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatCurrency(selectedOrder.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>
                        Discount{" "}
                        {selectedOrder.couponCode
                          ? `(${selectedOrder.couponCode})`
                          : ""}
                      </span>
                      <span>-{formatCurrency(selectedOrder.discount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Shipping Fee</span>
                      <span>{formatCurrency(selectedOrder.shippingFee)}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-base text-slate-900 pt-2 border-t border-slate-200">
                      <span>Grand Total</span>
                      <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cancel / Return Reason & Return Request Decision Banner */}
              {(selectedOrder.cancelReason ||
                selectedOrder.returnReason ||
                selectedOrder.orderStatus === "RETURN_REQUESTED") && (
                <div className="no-print p-4 rounded-2xl border border-amber-200 bg-amber-50/70 space-y-3 text-xs">
                  {selectedOrder.cancelReason && (
                    <p className="text-rose-300">
                      <span className="font-bold">Cancel Reason:</span>{" "}
                      {selectedOrder.cancelReason}
                      {selectedOrder.cancelledBy
                        ? ` (by ${selectedOrder.cancelledBy})`
                        : ""}
                    </p>
                  )}
                  {selectedOrder.returnReason && (
                    <p className="text-amber-200">
                      <span className="font-bold">Return Reason:</span>{" "}
                      {selectedOrder.returnReason}
                    </p>
                  )}
                  {selectedOrder.orderStatus === "RETURN_REQUESTED" && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-500/20">
                      <span className="font-semibold text-amber-200">
                        Customer requested a return for this order:
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => handleReturnDecision("DELIVERED")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject Return
                        </button>
                        <button
                          type="button"
                          disabled={updating}
                          onClick={() => handleReturnDecision("RETURNED")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#42B874] hover:bg-[#38A466] text-[#07140C] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept Return
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Status & Refund Management Form */}
              <form
                onSubmit={handleUpdateOrder}
                className="no-print p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-slate-900">
                    Update Order &amp; Payment Status
                  </h4>
                  {selectedOrder.paymentStatus === "PAID" && (
                    <button
                      type="button"
                      disabled={updating}
                      onClick={handleRefundOrder}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Mark Refunded
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Order Status
                    </label>
                    <select
                      value={statusDraft}
                      disabled={isOrderStatusLocked}
                      onChange={(e) => setStatusDraft(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white disabled:bg-slate-100"
                    >
                      {availableOrderStatusOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {isTerminalOrder ? (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Cancelled or returned orders cannot change status.
                      </p>
                    ) : (
                      selectedOrder.orderStatus === "DELIVERED" && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Return options appear only when the customer submits a return request.
                        </p>
                      )
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Payment Status
                    </label>
                    <select
                      value={paymentDraft}
                      disabled={
                        isTerminalOrder ||
                        selectedOrder.paymentStatus === "REFUNDED"
                      }
                      onChange={(e) => setPaymentDraft(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white disabled:bg-slate-100"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="PAID">PAID</option>
                      <option value="FAILED">FAILED</option>
                      <option value="REFUNDED">REFUNDED</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={updating || isTerminalOrder}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-indigo-500/20"
                  >
                    {updating ? "Updating..." : "Save Order Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
