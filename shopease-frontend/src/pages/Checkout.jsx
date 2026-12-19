import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiCheckCircle,
  FiCreditCard,
  FiLock,
  FiMapPin,
  FiPhone,
  FiShield,
  FiShoppingBag,
  FiTruck,
  FiUser,
  FiX,
} from "react-icons/fi";

import { useCart } from "../hooks/useCart";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import api from "../services/api";
import CouponSelector from "../components/CouponSelector";
import OrderReceipt from "../components/OrderReceipt";
import { normalizeOrder } from "../utils/normalizers";

const PAYMENT_OPTIONS = [
  { id: "COD", title: "Cash on Delivery", desc: "Pay upon doorstep delivery" },
  { id: "Google Pay", title: "Google Pay", desc: "Instant UPI payment" },
  { id: "PhonePe", title: "PhonePe", desc: "UPI wallet & bank transfer" },
  { id: "Paytm", title: "Paytm", desc: "Paytm UPI & wallet" },
];

export default function Checkout() {
  const { cart, totalPrice, clearCart, appliedCoupon, couponDiscount } =
    useCart();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  const [prevUser, setPrevUser] = useState(user);
  const [form, setForm] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    address: user?.address || "",
    city: user?.city || "",
    state: user?.state || "",
    pincode: user?.pincode || "",
    payment: "COD",
  });

  if (prevUser !== user) {
    setPrevUser(user);
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: user.name || prev.name,
        phone: user.phone || prev.phone,
        address: user.address || prev.address,
        city: user.city || prev.city,
        state: user.state || prev.state,
        pincode: user.pincode || prev.pincode,
      }));
    }
  }

  const shipping = totalPrice >= 999 ? 0 : 49;
  const grandTotal = Math.max(0, totalPrice - couponDiscount) + shipping;
  const totalItemsCount = cart.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  useEffect(() => {
    if (!showConfirmModal || loading) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setShowConfirmModal(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showConfirmModal, loading]);

  const validateCheckout = () => {
    if (placedOrder) return false;
    if (!cart.length) {
      showToast("Your bag is empty", "error");
      return false;
    }

    if (
      cart.some(
        (item) =>
          !Number.isInteger(Number(item.quantity)) ||
          Number(item.quantity) < 1 ||
          Number(item.stock) <= 0 ||
          Number(item.quantity) > Number(item.stock)
      )
    ) {
      showToast("Some items are out of stock or exceed availability", "error");
      return false;
    }

    if (!user?.id) {
      showToast("Please sign in before placing your order", "error");
      return false;
    }

    const trimmedName = form.name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      showToast("Full name must be between 2 and 100 characters", "error");
      return false;
    }

    if (!/^[0-9]{10}$/.test(form.phone.trim())) {
      showToast("Please enter a valid 10-digit phone number", "error");
      return false;
    }

    const trimmedAddress = form.address.trim();
    if (trimmedAddress.length < 5 || trimmedAddress.length > 300) {
      showToast("Address must be between 5 and 300 characters", "error");
      return false;
    }

    if (form.city.trim().length < 2 || form.city.trim().length > 80) {
      showToast("Please enter a valid city name", "error");
      return false;
    }

    if (form.state.trim().length < 2 || form.state.trim().length > 80) {
      showToast("Please enter a valid state name", "error");
      return false;
    }

    if (!/^[0-9]{6}$/.test(form.pincode.trim())) {
      showToast("Please enter a valid 6-digit pincode", "error");
      return false;
    }

    if (!["COD", "Google Pay", "PhonePe", "Paytm"].includes(form.payment)) {
      showToast("Please select a valid payment method", "error");
      return false;
    }

    return true;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateCheckout()) return;
    setShowConfirmModal(true);
  };

  const confirmPlaceOrder = async () => {
    if (!validateCheckout()) {
      setShowConfirmModal(false);
      return;
    }

    setLoading(true);
    try {
      const orderPayload = {
        shippingAddress: {
          fullName: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          postalCode: form.pincode.trim(),
          country: "India",
        },
        paymentMethod: form.payment || "COD",
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
      };

      const { data } = await api.post("/orders", orderPayload);
      const createdOrder = data?.order || data;
      const receiptOrder = normalizeOrder(createdOrder);

      try {
        sessionStorage.setItem(
          "lastOrderReceipt",
          JSON.stringify(receiptOrder)
        );
      } catch {
        // Ignore quota errors
      }

      setShowConfirmModal(false);
      setPlacedOrder(receiptOrder);
      try {
        await clearCart();
      } catch {
        // Order endpoint already cleared the DB cart; ignore secondary cleanup failures
      }
      showToast("Order placed successfully!");

      if (receiptOrder?.id) {
        navigate(`/orders/${receiptOrder.id}/receipt`, {
          state: { order: receiptOrder, isNewOrder: true },
          replace: true,
        });
      }
    } catch (error) {
      setShowConfirmModal(false);
      showToast(
        error.response?.data?.message || error.message || "Checkout failed",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  if (placedOrder) {
    return <OrderReceipt order={placedOrder} isNewOrder />;
  }

  if (!cart.length) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#F8F9FC] px-4 py-14">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-slate-400">
            <FiShoppingBag size={34} />
          </div>
          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            Your Bag is Empty
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Add products to your shopping bag before checking out.
          </p>
          <button
            type="button"
            onClick={() => navigate("/products")}
            className="mt-6 rounded-full bg-slate-900 px-7 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Browse Catalog
          </button>
        </div>
      </main>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 sm:text-sm";

  return (
    <main className="min-h-screen bg-[#F8F9FC] py-6 sm:py-10">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        {/* Top Banner */}
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
              <FiLock size={12} /> Encrypted Checkout
            </span>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Complete Your Order
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 sm:gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 border border-slate-200">
              <FiShoppingBag className="text-indigo-600" /> {totalItemsCount}{" "}
              {totalItemsCount === 1 ? "unit" : "units"}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 border border-slate-200">
              <FiTruck className="text-emerald-600" />{" "}
              {shipping === 0 ? "Free Shipping" : `₹${shipping} Shipping`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Form Column */}
          <form
            noValidate
            onSubmit={handleSubmit}
            className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-4 sm:space-y-8 sm:p-8 lg:col-span-8"
          >
            {/* Shipping Section */}
            <section>
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <FiMapPin size={19} />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    1. Delivery Address
                  </h2>
                  <p className="text-xs text-slate-500">
                    Where should we deliver your order?
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <FiUser size={13} className="text-indigo-600" /> Full Name
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={form.name}
                    onChange={(e) => updateForm("name", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <FiPhone size={13} className="text-indigo-600" /> Phone Number
                  </label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                    value={form.phone}
                    onChange={(e) =>
                      updateForm("phone", e.target.value.replace(/\D/g, ""))
                    }
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Street Address
                  </label>
                  <textarea
                    required
                    minLength={5}
                    maxLength={300}
                    rows={3}
                    autoComplete="street-address"
                    placeholder="House / flat number, building, street, landmark"
                    value={form.address}
                    onChange={(e) => updateForm("address", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    City
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    type="text"
                    autoComplete="address-level2"
                    placeholder="City"
                    value={form.city}
                    onChange={(e) => updateForm("city", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    State
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    type="text"
                    autoComplete="address-level1"
                    placeholder="State"
                    value={form.state}
                    onChange={(e) => updateForm("state", e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Postal Code (Pincode)
                  </label>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={6}
                    placeholder="6-digit pincode"
                    value={form.pincode}
                    onChange={(e) =>
                      updateForm("pincode", e.target.value.replace(/\D/g, ""))
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <div className="border-t border-slate-100" />

            {/* Payment Section */}
            <section>
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <FiCreditCard size={19} />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    2. Payment Method
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choose how you would like to pay
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
                      form.payment === opt.id
                        ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/15"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={opt.id}
                      checked={form.payment === opt.id}
                      onChange={(e) => updateForm("payment", e.target.value)}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {opt.title}
                      </p>
                      <p className="text-xs text-slate-500">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </section>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <FiCheckCircle size={17} />
              Review &amp; Place Order — ₹{Math.round(grandTotal).toLocaleString("en-IN")}
            </button>
          </form>

          {/* Order Summary Sidebar */}
          <aside className="lg:sticky lg:top-28 lg:col-span-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
              <h2 className="border-b border-slate-100 pb-4 text-lg font-extrabold text-slate-900">
                Order Summary
              </h2>

              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="line-clamp-1 font-semibold text-slate-800">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        Qty: {item.quantity}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 font-bold text-slate-900">
                      ₹
                      {Math.round(
                        (item.price *
                          (1 - (item.discount || 0) / 100) *
                          item.quantity) || 0
                      ).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>

              <CouponSelector className="mt-5" />

              <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    ₹{Math.round(Number(totalPrice) || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    Promo{appliedCoupon ? ` (${appliedCoupon.code})` : ""}
                  </span>
                  <span className="tabular-nums font-semibold text-emerald-700">
                    -₹{Math.round(Number(couponDiscount) || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {shipping === 0 ? "FREE" : `₹${shipping}`}
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Grand Total</span>
                    <span className="tabular-nums text-2xl font-extrabold text-slate-950">
                      ₹{Math.round(grandTotal).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
                <FiShield className="shrink-0 text-emerald-600" size={15} />
                <span>Instant digital receipt generated upon confirmation.</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-order-title"
          className="fixed inset-0 z-[1000] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="animate-modal max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="confirm-order-title"
                  className="text-lg font-extrabold text-slate-900"
                >
                  Confirm Order Details
                </h2>
                <p className="text-xs text-slate-500">
                  Please verify your shipping &amp; payment summary
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => setShowConfirmModal(false)}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Delivering To
                </p>
                <p className="mt-1 font-bold text-slate-900">
                  {form.name.trim()} · {form.phone}
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  {form.address.trim()}, {form.city.trim()}, {form.state.trim()}{" "}
                  - {form.pincode}
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-100 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Items</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    {totalItemsCount}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Payment</span>
                  <span className="font-semibold text-slate-900">
                    {form.payment === "COD" ? "Cash on Delivery" : form.payment}
                  </span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="tabular-nums font-semibold">
                      -₹{Math.round(Number(couponDiscount) || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-dashed border-slate-200 pt-2.5">
                  <span className="font-bold text-slate-900">Total Payable</span>
                  <span className="tabular-nums text-lg font-extrabold text-indigo-700">
                    ₹{Math.round(grandTotal).toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6 sm:pb-4">
              <button
                type="button"
                disabled={loading}
                onClick={() => setShowConfirmModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Edit Details
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={confirmPlaceOrder}
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {loading ? "Placing Order..." : "Confirm & Place Order"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
