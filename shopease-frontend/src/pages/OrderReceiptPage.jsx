import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { FiAlertCircle, FiArrowLeft } from "react-icons/fi";

import api from "../services/api";
import { useAuth } from "../hooks/useAuth";
import Loader from "../components/Loader";
import OrderReceipt from "../components/OrderReceipt";
import { normalizeOrder } from "../utils/normalizers";
import { OBJECT_ID_REGEX } from "../utils/validators";

function readCachedReceipt(orderId, userId) {
  try {
    const raw = sessionStorage.getItem("lastOrderReceipt");
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (
      parsed &&
      String(parsed.id) === String(orderId) &&
      (!parsed.userId || String(parsed.userId) === String(userId))
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function OrderReceiptPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();

  const stateOrder = useMemo(
    () =>
      location.state?.order && String(location.state.order.id) === String(id)
        ? location.state.order
        : null,
    [location.state, id]
  );

  const isValidOrderId = OBJECT_ID_REGEX.test(String(id || ""));
  const initialOrder = useMemo(
    () => stateOrder || readCachedReceipt(id, user?.id),
    [stateOrder, id, user?.id]
  );

  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(!initialOrder && isValidOrderId);
  const [error, setError] = useState(
    initialOrder || isValidOrderId ? "" : "Invalid order ID."
  );

  const [prevId, setPrevId] = useState(id);
  if (prevId !== id) {
    setPrevId(id);
    setOrder(initialOrder);
    setLoading(!initialOrder && isValidOrderId);
    setError(initialOrder || isValidOrderId ? "" : "Invalid order ID.");
  }

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [id]);

  useEffect(() => {
    if (!isValidOrderId) {
      return;
    }

    let isMounted = true;

    const fetchOrder = async () => {
      try {
        if (!initialOrder) {
          setLoading(true);
          setError("");
        }

        const { data } = await api.get(`/orders/${encodeURIComponent(id)}`);
        const rawOrder = data?.order || data;

        if (!isMounted) return;

        if (!rawOrder || (!rawOrder._id && !rawOrder.id)) {
          if (!initialOrder) setError("Order receipt not found.");
          return;
        }

        const normalized = normalizeOrder(rawOrder);

        if (normalized.userId && String(normalized.userId) !== String(user?.id)) {
          setError("Order receipt not found.");
          return;
        }

        setOrder(normalized);
        setError("");
        try {
          sessionStorage.setItem(
            "lastOrderReceipt",
            JSON.stringify(normalized)
          );
        } catch {
          // Ignore quota errors
        }
      } catch {
        if (isMounted && !initialOrder) {
          setError("We could not load this order receipt.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchOrder();
    return () => {
      isMounted = false;
    };
  }, [id, isValidOrderId, initialOrder, user?.id]);

  if (loading) {
    return <Loader />;
  }

  if (error || !order) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
            <FiAlertCircle className="h-8 w-8" />
          </div>

          <h1 className="mt-5 text-2xl font-black text-slate-900">
            Receipt Unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {error || "This order receipt could not be found."}
          </p>

          <Link
            to="/orders"
            className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800"
          >
            <FiArrowLeft className="h-4 w-4" />
            Back to My Orders
          </Link>
        </div>
      </main>
    );
  }

  return (
    <OrderReceipt
      order={order}
      isNewOrder={Boolean(location.state?.isNewOrder)}
    />
  );
}
