import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiCreditCard,
  FiFileText,
  FiMapPin,
  FiPackage,
  FiPhone,
  FiRotateCcw,
  FiStar,
  FiTruck,
  FiUser,
  FiXCircle,
} from "react-icons/fi";

import api from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import Loader from "../components/Loader";
import RateOrderModal from "../components/RateOrderModal";
import { normalizeOrder } from "../utils/normalizers";
import { OBJECT_ID_REGEX } from "../utils/validators";

const STEPS = [
  { key: "PLACED", label: "Order Placed" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "SHIPPED", label: "Shipped" },
  { key: "DELIVERED", label: "Delivered" },
];

export default function OrderDetails() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { showToast } = useToast();

  const stateOrder =
    location.state?.order && String(location.state.order.id) === String(id)
      ? location.state.order
      : null;

  const isValidOrderId = OBJECT_ID_REGEX.test(String(id || ""));

  const [order, setOrder] = useState(stateOrder);
  const [loading, setLoading] = useState(!stateOrder && isValidOrderId);
  const [error, setError] = useState(
    stateOrder || isValidOrderId ? "" : "Invalid order ID."
  );
  const [ratingItem, setRatingItem] = useState(null);

  const [prevId, setPrevId] = useState(id);
  if (prevId !== id) {
    setPrevId(id);
    setOrder(stateOrder);
    setLoading(!stateOrder && isValidOrderId);
    setError(stateOrder || isValidOrderId ? "" : "Invalid order ID.");
  }

  useEffect(() => {
    if (!isValidOrderId) return;

    let isMounted = true;
    const fetchOrder = async () => {
      try {
        if (!stateOrder) setLoading(true);
        const { data } = await api.get(`/orders/${encodeURIComponent(id)}`);
        const rawOrder = data?.order || data;
        if (!isMounted) return;

        if (!rawOrder || (!rawOrder._id && !rawOrder.id)) {
          setError("Order not found.");
          return;
        }

        const normalized = normalizeOrder(rawOrder);
        if (normalized.userId && String(normalized.userId) !== String(user?.id)) {
          setError("Order not found.");
          return;
        }

        setOrder(normalized);
        setError("");
      } catch {
        if (isMounted && !stateOrder) {
          setError("Unable to load order details.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchOrder();
    return () => {
      isMounted = false;
    };
  }, [id, isValidOrderId, stateOrder, user?.id]);

  if (loading) return <Loader label="Loading order details..." />;

  if (error || !order) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#F8F9FC] px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <FiAlertCircle size={26} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Order Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {error || "This order could not be found."}
          </p>
          <Link
            to="/orders"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white"
          >
            <FiArrowLeft size={14} /> Back to My Orders
          </Link>
        </div>
      </main>
    );
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const upperStatus = String(order.status || "PLACED").toUpperCase();
  const isCancelled = upperStatus === "CANCELLED";
  const isReturned =
    upperStatus === "RETURN_REQUESTED" || upperStatus === "RETURNED";
  const currentStepIndex = STEPS.findIndex((s) => s.key === upperStatus);
  const isDelivered = upperStatus === "DELIVERED";
  const hasUnratedItem =
    isDelivered && items.some((item) => item.productId && !item.userRating);

  const handleRatingSuccess = ({
    productId,
    rating,
    comment,
    ratedAt,
  }) => {
    setOrder((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: (prev.items || []).map((item) =>
          String(item.productId) === String(productId)
            ? { ...item, userRating: rating, userComment: comment, ratedAt }
            : item
        ),
      };
    });
    setRatingItem(null);
    showToast("Thank you for rating this product!");
  };

  return (
    <main className="min-h-screen bg-[#F8F9FC] py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Bar */}
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-indigo-700"
          >
            <FiArrowLeft size={16} /> Back to Order History
          </Link>

          <Link
            to={`/orders/${order.id}/receipt`}
            state={{ order }}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
          >
            <FiFileText size={15} /> View  Receipt
          </Link>
        </div>

        {/* Overview Card */}
        <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Order Reference
              </p>
              <h1 className="mt-1 break-all font-mono text-lg font-bold text-slate-900 sm:text-xl">
                #{order.id}
              </h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                <FiCalendar size={13} /> Placed on{" "}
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
            </div>

            <div className="sm:text-right">
              <p className="text-xs text-slate-500">Order Total</p>
              <p className="tabular-nums text-2xl font-extrabold text-slate-950">
                ₹{Math.round(Number(order.total) || 0).toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          {/* Progress Stepper */}
          <div className="border-b border-slate-100 p-4 sm:p-6">
            {isCancelled ? (
              <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
                <FiXCircle size={22} className="shrink-0 text-rose-600" />
                <div>
                  <p className="text-sm font-bold">Order Cancelled</p>
                  {order.cancelReason && (
                    <p className="text-xs text-rose-700">
                      Reason: {order.cancelReason}
                    </p>
                  )}
                </div>
              </div>
            ) : isReturned ? (
              <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                <FiRotateCcw size={22} className="shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-bold">
                    {upperStatus === "RETURN_REQUESTED"
                      ? "Return Requested (Pending Review)"
                      : "Order Returned"}
                  </p>
                  {order.returnReason && (
                    <p className="text-xs text-amber-800">
                      Reason: {order.returnReason}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Delivery Progress
                </p>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {STEPS.map((step, index) => {
                    const completed =
                      currentStepIndex >= 0 && index <= currentStepIndex;
                    return (
                      <div key={step.key} className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            completed
                              ? "bg-emerald-600 text-white"
                              : "border border-slate-200 bg-slate-100 text-slate-400"
                          }`}
                        >
                          {completed ? <FiCheck size={14} /> : index + 1}
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            completed ? "text-slate-900" : "text-slate-400"
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Shipping & Payment Info */}
          <div className="grid grid-cols-1 gap-4 border-b border-slate-100 p-4 sm:grid-cols-2 sm:gap-5 sm:p-6">
            <div className="rounded-2xl border border-slate-100 bg-[#F8F9FC] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Shipping Address
              </p>
              <div className="mt-2.5 space-y-1.5 text-sm text-slate-700">
                <p className="flex items-center gap-2 font-bold text-slate-900">
                  <FiUser size={14} className="text-indigo-600" />
                  {order.customerName}
                </p>
                {order.phone && (
                  <p className="flex items-center gap-2 text-xs text-slate-600">
                    <FiPhone size={13} className="text-slate-400" />
                    {order.phone}
                  </p>
                )}
                <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-600">
                  <FiMapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
                  {[order.address, order.city, order.state]
                    .filter(Boolean)
                    .join(", ")}
                  {order.pincode ? ` - ${order.pincode}` : ""}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-[#F8F9FC] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Payment &amp; Billing
              </p>
              <div className="mt-2.5 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <FiCreditCard size={14} className="text-indigo-600" />{" "}
                    Method
                  </span>
                  <span className="font-semibold text-slate-900">
                    {order.payment || "COD"}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <FiTruck size={14} className="text-emerald-600" />{" "}
                    Shipping
                  </span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {order.shipping === 0 ? "FREE" : `₹${order.shipping}`}
                  </span>
                </div>
                {order.couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span className="flex items-center gap-1.5">
                      <FiCheckCircle size={14} /> Discount
                    </span>
                    <span className="tabular-nums font-semibold">
                      -₹{Math.round(Number(order.couponDiscount) || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Items in this Order ({items.length})
              </h2>
              {hasUnratedItem && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  <FiStar size={12} className="fill-amber-400 text-amber-500" />
                  Order delivered — rate your items below
                </span>
              )}
            </div>
            <div className="space-y-3">
              {items.map((item, idx) => {
                const unitPrice =
                  (Number(item.price) || 0) *
                  (1 - (Number(item.discount) || 0) / 100);
                const lineTotal = unitPrice * (Number(item.quantity) || 1);

                return (
                  <div
                    key={item.productId || item.id || idx}
                    className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-[#F8F9FC] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-4">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.title}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <FiPackage className="text-slate-300" size={22} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={item.productId ? `/product/${item.productId}` : "/products"}
                          className="line-clamp-1 text-sm font-bold text-slate-900 hover:text-indigo-700"
                        >
                          {item.title || "Product"}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Qty: {item.quantity || 1} × ₹{Math.round(unitPrice).toLocaleString("en-IN")}
                        </p>
                        {isDelivered && item.userRating && item.userComment && (
                          <p className="mt-1 line-clamp-1 text-xs italic text-slate-500">
                            “{item.userComment}”
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      {isDelivered && item.productId && (
                        item.userRating ? (
                          <button
                            type="button"
                            onClick={() => setRatingItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 transition hover:border-amber-300 hover:bg-amber-100"
                          >
                            <span className="flex items-center gap-0.5">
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
                            onClick={() => setRatingItem(item)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white"
                          >
                            <FiStar size={13} /> Rate Product
                          </button>
                        )
                      )}

                      <p className="tabular-nums text-base font-extrabold text-slate-900">
                        ₹{Math.round(lineTotal).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {ratingItem && (
        <RateOrderModal
          key={`${order.id}_${ratingItem.productId}`}
          order={order}
          item={ratingItem}
          onClose={() => setRatingItem(null)}
          onSuccess={handleRatingSuccess}
        />
      )}
    </main>
  );
}
