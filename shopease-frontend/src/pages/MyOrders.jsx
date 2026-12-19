import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiEye,
  FiFileText,
  FiMapPin,
  FiPackage,
  FiRefreshCw,
  FiRotateCcw,
  FiShoppingBag,
  FiStar,
  FiTruck,
  FiX,
  FiXCircle,
} from "react-icons/fi";

import api from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import Loader from "../components/Loader";
import RateOrderModal from "../components/RateOrderModal";
import { normalizeOrder } from "../utils/normalizers";

const CANCEL_REASONS = [
  "Ordered by mistake",
  "Need to change shipping address",
  "Found a better price elsewhere",
  "Delivery taking too long",
];

const RETURN_REASONS = [
  "Damaged or defective product",
  "Wrong item delivered",
  "Quality not as expected",
  "Missing parts or accessories",
];

const CANCELLABLE_STATUSES = new Set(["PLACED", "CONFIRMED"]);
const RETURN_WINDOW_DAYS = 7;
const RETURN_WINDOW_MS = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;

const getReturnWindowInfo = (order) => {
  const referenceDate =
    order?.deliveredAt || order?.updatedAt || order?.createdAt;
  if (!referenceDate) {
    return { eligible: false, deadlineLabel: "", daysLeft: 0 };
  }
  const deliveredMs = new Date(referenceDate).getTime();
  if (Number.isNaN(deliveredMs)) {
    return { eligible: false, deadlineLabel: "", daysLeft: 0 };
  }
  const deadlineMs = deliveredMs + RETURN_WINDOW_MS;
  const remainingMs = deadlineMs - Date.now();
  const eligible = remainingMs >= 0;
  const daysLeft = eligible
    ? Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)))
    : 0;
  const deadlineLabel = new Date(deadlineMs).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return { eligible, deadlineLabel, daysLeft };
};

const ORDER_TABS = [
  { id: "all", label: "All Orders" },
  { id: "active", label: "In Progress" },
  { id: "delivered", label: "Delivered" },
  { id: "closed", label: "Cancelled & Returns" },
];

export default function MyOrders() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusTab, setStatusTab] = useState("all");

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnReason, setReturnReason] = useState("");
  const [ratingTarget, setRatingTarget] = useState(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    if ((!cancelTarget && !returnTarget) || submittingAction) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setCancelTarget(null);
        setReturnTarget(null);
        setModalError("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cancelTarget, returnTarget, submittingAction]);

  useEffect(() => {
    let isMounted = true;

    const fetchOrders = async () => {
      if (!user?.id) {
        setOrders([]);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        const res = await api.get("/orders/my-orders");
        const rawOrders = Array.isArray(res.data)
          ? res.data
          : res.data?.orders;

        if (isMounted) {
          setOrders(
            Array.isArray(rawOrders) ? rawOrders.map(normalizeOrder) : []
          );
        }
      } catch {
        if (isMounted) {
          setError("Your orders could not be loaded. Please try again.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchOrders();
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const filteredOrders = useMemo(() => {
    if (statusTab === "all") return orders;
    if (statusTab === "active") {
      return orders.filter((o) =>
        ["PLACED", "CONFIRMED", "SHIPPED"].includes(
          String(o.status || "").toUpperCase()
        )
      );
    }
    if (statusTab === "delivered") {
      return orders.filter(
        (o) => String(o.status || "").toUpperCase() === "DELIVERED"
      );
    }
    return orders.filter((o) =>
      ["CANCELLED", "RETURN_REQUESTED", "RETURNED"].includes(
        String(o.status || "").toUpperCase()
      )
    );
  }, [orders, statusTab]);

  const getStatusDetails = (status) => {
    const normalizedStatus = String(status || "PLACED").trim().toLowerCase();

    if (["return_requested", "return requested"].includes(normalizedStatus)) {
      return {
        label: "Return Requested",
        icon: FiRotateCcw,
        style: "bg-orange-50 text-orange-700 border-orange-200",
      };
    }
    if (["returned"].includes(normalizedStatus)) {
      return {
        label: "Returned",
        icon: FiRotateCcw,
        style: "bg-purple-50 text-purple-700 border-purple-200",
      };
    }
    if (["delivered", "completed"].includes(normalizedStatus)) {
      return {
        label: "Delivered",
        icon: FiCheckCircle,
        style: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    }
    if (["cancelled", "canceled", "failed"].includes(normalizedStatus)) {
      return {
        label: "Cancelled",
        icon: FiXCircle,
        style: "bg-rose-50 text-rose-700 border-rose-200",
      };
    }
    if (["shipped", "out for delivery", "dispatched"].includes(normalizedStatus)) {
      return {
        label: "Shipped",
        icon: FiTruck,
        style: "bg-indigo-50 text-indigo-700 border-indigo-200",
      };
    }
    if (["processing", "confirmed", "packed"].includes(normalizedStatus)) {
      return {
        label: "Confirmed",
        icon: FiPackage,
        style: "bg-violet-50 text-violet-700 border-violet-200",
      };
    }
    return {
      label: status || "Placed",
      icon: FiClock,
      style: "bg-amber-50 text-amber-700 border-amber-200",
    };
  };

  const closeModals = () => {
    if (submittingAction) return;
    setCancelTarget(null);
    setReturnTarget(null);
    setModalError("");
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget || submittingAction) return;
    if (!CANCELLABLE_STATUSES.has(String(cancelTarget.status || "").toUpperCase())) {
      setModalError("This order can no longer be cancelled.");
      return;
    }

    try {
      setSubmittingAction(true);
      setModalError("");
      const { data } = await api.put(
        `/orders/${encodeURIComponent(cancelTarget.id)}/cancel`,
        { reason: cancelReason.trim() }
      );
      const updated = data?.order ? normalizeOrder(data.order) : null;
      if (updated) {
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? updated : o))
        );
      }
      setCancelTarget(null);
      setCancelReason("");
      showToast("Order cancelled and stock restored.");
    } catch (err) {
      setModalError(
        err?.response?.data?.message ||
          "Unable to cancel this order. Please refresh and try again."
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmReturn = async (e) => {
    e.preventDefault();
    if (!returnTarget || submittingAction) return;
    if (String(returnTarget.status || "").toUpperCase() !== "DELIVERED") {
      setModalError("Only delivered orders can be returned.");
      return;
    }

    if (!getReturnWindowInfo(returnTarget).eligible) {
      setModalError(
        `Return window has expired. Returns are only allowed within ${RETURN_WINDOW_DAYS} days of delivery.`
      );
      return;
    }

    const trimmedReason = returnReason.trim();
    if (trimmedReason.length < 3 || trimmedReason.length > 500) {
      setModalError("Return reason must be between 3 and 500 characters.");
      return;
    }

    try {
      setSubmittingAction(true);
      setModalError("");
      const { data } = await api.put(
        `/orders/${encodeURIComponent(returnTarget.id)}/return`,
        { reason: trimmedReason }
      );
      const updated = data?.order ? normalizeOrder(data.order) : null;
      if (updated) {
        setOrders((prev) =>
          prev.map((o) => (o.id === updated.id ? updated : o))
        );
      }
      setReturnTarget(null);
      setReturnReason("");
      showToast("Return request submitted. Our team will review it shortly.");
    } catch (err) {
      setModalError(
        err?.response?.data?.message ||
          "Unable to submit return request. Please try again."
      );
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRatingSuccess = ({
    orderId,
    productId,
    rating,
    comment,
    ratedAt,
  }) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          items: (order.items || []).map((item) =>
            String(item.productId) === String(productId)
              ? { ...item, userRating: rating, userComment: comment, ratedAt }
              : item
          ),
        };
      })
    );
    setRatingTarget(null);
    showToast("Thank you for rating this product!");
  };

  if (loading) return <Loader label="Loading your order history..." />;

  if (error) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#F8F9FC] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <FiAlertCircle size={26} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Unable to Load Orders
          </h1>
          <p className="mt-2 text-sm text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white"
          >
            <FiRefreshCw size={14} /> Try Again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8F9FC] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
              Purchase History
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              My Orders
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track shipments, inspect full order details, download invoices, or manage returns.
            </p>
          </div>

          <div className="no-scrollbar flex max-w-full flex-nowrap gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1 sm:flex-wrap sm:overflow-visible">
            {ORDER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  statusTab === tab.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white p-10 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <FiShoppingBag size={28} />
            </div>
            <h2 className="mt-5 text-2xl font-extrabold text-slate-900">
              No Orders Yet
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-500">
              Your order history will appear here after your first purchase.
            </p>
            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-7 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Start Shopping <FiArrowRight size={15} />
            </Link>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-600">
              No orders match this status filter.
            </p>
            <button
              type="button"
              onClick={() => setStatusTab("all")}
              className="mt-4 rounded-full bg-slate-900 px-5 py-2 text-xs font-semibold text-white"
            >
              Show All Orders
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredOrders.map((order) => {
              const status = getStatusDetails(order.status);
              const StatusIcon = status.icon;
              const items = Array.isArray(order.items) ? order.items : [];
              const upperStatus = String(order.status || "").toUpperCase();
              const returnInfo =
                upperStatus === "DELIVERED" ? getReturnWindowInfo(order) : null;

              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white transition hover:border-slate-300"
                >
                  {/* Top Bar */}
                  <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                    <div className="flex flex-wrap items-center gap-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Order ID
                        </p>
                        <p className="break-all font-mono text-sm font-bold text-slate-900">
                          #{order.id}
                        </p>
                      </div>
                      <div className="h-6 w-px bg-slate-200 hidden sm:block" />
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <FiCalendar size={13} />
                        {order.createdAt &&
                        !Number.isNaN(new Date(order.createdAt).getTime())
                          ? new Date(order.createdAt).toLocaleDateString(
                              "en-IN",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }
                            )
                          : "Date unavailable"}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${status.style}`}
                      >
                        <StatusIcon size={13} />
                        {status.label}
                      </span>
                      <span className="tabular-nums text-lg font-extrabold text-slate-900">
                        ₹{Math.round(Number(order.total) || 0).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Items Preview */}
                  <div className="p-4 sm:p-6">
                    <div className="space-y-3">
                      {items.map((item, idx) => (
                        <div
                          key={item.productId || item.id || idx}
                          className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-[#F8F9FC] p-3 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3.5">
                            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.title || "Product"}
                                  loading="lazy"
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <FiPackage className="text-slate-300" size={20} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-1 text-sm font-bold text-slate-900">
                                {item.title || "Product"}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                Qty: {Number(item.quantity) || 1}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                            {upperStatus === "DELIVERED" && item.productId && (
                              item.userRating ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRatingTarget({ order, item })
                                  }
                                  title="Click to edit your rating"
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 transition hover:border-amber-300 hover:bg-amber-100"
                                >
                                  <span className="flex items-center gap-0.5 text-amber-500">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <FiStar
                                        key={star}
                                        size={12}
                                        className={
                                          star <= item.userRating
                                            ? "fill-amber-400 text-amber-400"
                                            : "text-slate-300"
                                        }
                                      />
                                    ))}
                                  </span>
                                  <span>{item.userRating}/5</span>
                                  <span className="text-[11px] font-semibold text-amber-700/80">
                                    • Edit
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRatingTarget({ order, item })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
                                >
                                  <FiStar size={12} /> Rate Product
                                </button>
                              )
                            )}

                            {item.price != null && (
                              <p className="tabular-nums text-sm font-bold text-slate-900">
                                ₹
                                {Math.round(
                                  Number(item.price) *
                                    (1 - (Number(item.discount) || 0) / 100) *
                                    (Number(item.quantity) || 1) || 0
                                ).toLocaleString("en-IN")}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Shipping + Status Note */}
                    <div className="mt-4 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                      <div className="flex items-start gap-2 text-xs text-slate-500">
                        <FiMapPin
                          size={14}
                          className="mt-0.5 shrink-0 text-indigo-600"
                        />
                        <span>
                          {[order.address, order.city, order.state]
                            .filter(Boolean)
                            .join(", ") || "Address unavailable"}
                          {order.pincode ? ` - ${order.pincode}` : ""}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                        {CANCELLABLE_STATUSES.has(upperStatus) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(order);
                              setCancelReason("");
                              setModalError("");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                          >
                            <FiXCircle size={13} /> Cancel
                          </button>
                        )}

                        {upperStatus === "DELIVERED" &&
                          (returnInfo?.eligible ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReturnTarget(order);
                                setReturnReason("");
                                setModalError("");
                              }}
                              title={
                                returnInfo.deadlineLabel
                                  ? `Return eligible until ${returnInfo.deadlineLabel}`
                                  : undefined
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-600 hover:text-white"
                            >
                              <FiRotateCcw size={13} /> Return
                            </button>
                          ) : (
                            <span
                              title={`Returns are only available within ${RETURN_WINDOW_DAYS} days of delivery`}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500"
                            >
                              <FiRotateCcw size={13} /> Return Window Closed
                            </span>
                          ))}

                        <Link
                          to={`/orders/${order.id}`}
                          state={{ order }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                        >
                          <FiEye size={13} /> Order Details
                        </Link>

                        <Link
                          to={`/orders/${order.id}/receipt`}
                          state={{ order }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                        >
                          <FiFileText size={13} /> Receipt
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Cancel Order Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
          onClick={closeModals}
        >
          <div
            className="animate-modal max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-rose-50/70 px-6 py-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Cancel Order
                </h2>
                <p className="text-xs text-slate-500">#{cancelTarget.id}</p>
              </div>
              <button
                type="button"
                disabled={submittingAction}
                onClick={closeModals}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white"
              >
                <FiX size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="space-y-4 p-6">
              <div className="flex flex-wrap gap-1.5">
                {CANCEL_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCancelReason(r)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      cancelReason === r
                        ? "border-rose-500 bg-rose-50 text-rose-700"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                maxLength={500}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Optional cancellation reason..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-rose-400 sm:text-sm"
              />

              {modalError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {modalError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={closeModals}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {submittingAction ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Order Modal */}
      {returnTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
          onClick={closeModals}
        >
          <div
            className="animate-modal max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-amber-50/70 px-6 py-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Request Return
                </h2>
                <p className="text-xs text-slate-500">#{returnTarget.id}</p>
              </div>
              <button
                type="button"
                disabled={submittingAction}
                onClick={closeModals}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white"
              >
                <FiX size={18} />
              </button>
            </div>

            <form
              noValidate
              onSubmit={handleConfirmReturn}
              className="space-y-4 p-6"
            >
              {(() => {
                const modalReturnInfo = getReturnWindowInfo(returnTarget);
                return (
                  <p className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-900">
                    Returns are accepted within {RETURN_WINDOW_DAYS} days of delivery
                    {modalReturnInfo.deadlineLabel
                      ? ` (eligible until ${modalReturnInfo.deadlineLabel}).`
                      : "."}
                  </p>
                );
              })()}

              <div className="flex flex-wrap gap-1.5">
                {RETURN_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setReturnReason(r);
                      setModalError("");
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      returnReason === r
                        ? "border-amber-500 bg-amber-50 text-amber-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                maxLength={500}
                required
                value={returnReason}
                onChange={(e) => {
                  setReturnReason(e.target.value);
                  if (modalError) setModalError("");
                }}
                placeholder="Tell us why you want to return this order..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-amber-400 sm:text-sm"
              />

              {modalError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {modalError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={closeModals}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAction}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {submittingAction ? "Submitting..." : "Submit Return"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rate Order Product Modal */}
      {ratingTarget && (
        <RateOrderModal
          key={`${ratingTarget.order.id}_${ratingTarget.item.productId}`}
          order={ratingTarget.order}
          item={ratingTarget.item}
          onClose={() => setRatingTarget(null)}
          onSuccess={handleRatingSuccess}
        />
      )}
    </main>
  );
}
