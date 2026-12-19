import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiArrowLeft,
  FiArrowRight,
  FiMinus,
  FiPackage,
  FiPlus,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiTag,
  FiTrash2,
  FiTruck,
} from "react-icons/fi";

import { useCart } from "../hooks/useCart";
import { useToast } from "../hooks/useToast";
import CouponSelector from "../components/CouponSelector";

export default function Cart() {
  const {
    cart,
    totalPrice,
    updateQuantity,
    removeFromCart,
    getPrice,
    couponDiscount,
  } = useCart();
  const { showToast } = useToast();

  const [imageErrors, setImageErrors] = useState({});
  const [cartError, setCartError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const handleQuantityChange = async (id, nextQty) => {
    if (busyId) return;
    setCartError("");
    setBusyId(id);
    try {
      if (nextQty < 1) {
        await removeFromCart(id);
        showToast("Item removed from bag", "info");
      } else {
        await updateQuantity(id, nextQty);
      }
    } catch (error) {
      setCartError(
        error.response?.data?.message ||
          error.message ||
          "Unable to update cart item."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveItem = async (id) => {
    if (busyId) return;
    setCartError("");
    setBusyId(id);
    try {
      await removeFromCart(id);
      showToast("Item removed from bag", "info");
    } catch (error) {
      setCartError(
        error.response?.data?.message ||
          error.message ||
          "Unable to remove item from cart."
      );
    } finally {
      setBusyId(null);
    }
  };

  const shipping = totalPrice >= 999 || totalPrice === 0 ? 0 : 49;
  const grandTotal = Math.max(0, totalPrice - couponDiscount) + shipping;
  const remainingForFreeShipping = Math.max(999 - totalPrice, 0);
  const freeShippingProgress = Math.min((totalPrice / 999) * 100, 100);
  const totalUnits = cart.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  if (!cart.length) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-[#F8F9FC] px-4 py-14">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs sm:p-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-slate-400">
            <FiShoppingBag size={34} />
          </div>

          <h1 className="mt-6 text-2xl font-extrabold text-slate-900">
            Your Shopping Bag is Empty
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Discover curated electronics, apparel, and lifestyle essentials ready
            to ship.
          </p>

          <Link
            to="/products"
            className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Start Shopping <FiArrowRight size={15} />
          </Link>

          <div className="mt-8 flex items-center justify-center gap-5 border-t border-slate-100 pt-5 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <FiTruck className="text-indigo-500" /> Free shipping ₹999+
            </span>
            <span className="flex items-center gap-1.5">
              <FiShield className="text-emerald-500" /> Secure checkout
            </span>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8F9FC] pb-24 pt-6 sm:pt-10 lg:pb-10">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:mb-8 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
              Bag Review
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Shopping Bag
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {totalUnits} {totalUnits === 1 ? "item" : "items"} ready for checkout
            </p>
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <FiArrowLeft size={15} /> Continue Shopping
          </Link>
        </div>

        {cartError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
          >
            {cartError}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Items Column */}
          <section className="space-y-4 lg:col-span-8">
            {cart.map((item) => {
              const quantity = Number(item.quantity) || 1;
              const stock = Number(item.stock);
              const price = Number(getPrice(item)) || 0;
              const itemTotal = price * quantity;
              const isOutOfStock = !Number.isFinite(stock) || stock <= 0;
              const isAtStockLimit = isOutOfStock || quantity >= stock;
              const isItemBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className="flex flex-row items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 transition hover:border-indigo-200 sm:items-center sm:gap-5 sm:p-5"
                >
                  {/* Image */}
                  <Link
                    to={`/product/${item.productId || item.id}`}
                    className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F6F7FA] p-1.5 sm:h-28 sm:w-28 sm:p-2"
                  >
                    {item.image && !imageErrors[item.id] ? (
                      <img
                        src={item.image}
                        alt={item.title || "Cart product"}
                        onError={() =>
                          setImageErrors((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <FiPackage className="h-8 w-8 text-slate-300" />
                    )}
                  </Link>

                  {/* Details */}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2 sm:gap-4">
                      <div className="min-w-0">
                        <Link
                          to={`/product/${item.productId || item.id}`}
                          className="line-clamp-2 text-sm font-bold leading-snug text-slate-900 transition hover:text-indigo-700 sm:text-base"
                        >
                          {item.title || "Untitled Product"}
                        </Link>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500 sm:mt-1 sm:text-xs">
                          Unit price:{" "}
                          <span className="tabular-nums font-semibold text-slate-700">
                            ₹{Math.round(price).toLocaleString("en-IN")}
                          </span>
                        </p>
                      </div>

                      <p className="tabular-nums shrink-0 text-sm font-extrabold text-slate-900 sm:text-lg">
                        ₹{Math.round(itemTotal).toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sm:mt-4 sm:gap-3">
                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              handleQuantityChange(item.id, quantity - 1)
                            }
                            aria-label="Decrease quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:opacity-40"
                          >
                            <FiMinus size={14} />
                          </button>

                          <span className="tabular-nums min-w-9 text-center text-sm font-bold text-slate-900">
                            {quantity}
                          </span>

                          <button
                            type="button"
                            disabled={isAtStockLimit || isItemBusy}
                            onClick={() =>
                              handleQuantityChange(item.id, quantity + 1)
                            }
                            aria-label="Increase quantity"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:opacity-30"
                          >
                            <FiPlus size={14} />
                          </button>
                        </div>

                        {isOutOfStock ? (
                          <span className="text-xs font-semibold text-rose-600">
                            Out of stock
                          </span>
                        ) : (
                          isAtStockLimit && (
                            <span className="text-xs font-medium text-amber-700">
                              Max available
                            </span>
                          )
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isItemBusy}
                        onClick={() => handleRemoveItem(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-40"
                      >
                        <FiTrash2 size={14} />
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Summary Sidebar */}
          <aside className="lg:sticky lg:top-28 lg:col-span-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <FiShoppingCart size={18} />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Order Summary
                  </h2>
                  <p className="text-xs text-slate-500">
                    Calculated in INR (₹)
                  </p>
                </div>
              </div>

              {/* Free Shipping Progress */}
              <div className="mt-5 rounded-2xl border border-slate-200/70 bg-slate-50 p-4">
                {shipping === 0 ? (
                  <p className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                    <FiTruck size={15} />
                    Unlocked complimentary express shipping!
                  </p>
                ) : (
                  <>
                    <p className="text-xs font-semibold text-slate-700">
                      Add{" "}
                      <span className="tabular-nums font-bold text-indigo-700">
                        ₹{Math.round(remainingForFreeShipping).toLocaleString("en-IN")}
                      </span>{" "}
                      more for free shipping
                    </p>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                        style={{ width: `${freeShippingProgress}%` }}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Coupon */}
              <CouponSelector className="mt-5" />

              {/* Totals */}
              <div className="mt-6 space-y-3 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums font-semibold text-slate-900">
                    ₹{Math.round(Number(totalPrice) || 0).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <FiTruck size={14} /> Shipping
                  </span>
                  {shipping === 0 ? (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                      FREE
                    </span>
                  ) : (
                    <span className="tabular-nums font-semibold text-slate-900">
                      ₹{shipping}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <FiTag size={14} /> Discount
                  </span>
                  <span className="tabular-nums font-semibold text-emerald-700">
                    -₹{Math.round(Number(couponDiscount) || 0).toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-slate-900">
                      Total
                    </span>
                    <span className="tabular-nums text-2xl font-extrabold text-slate-950">
                      ₹{Math.round(grandTotal).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                to="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                Proceed to Checkout <FiArrowRight size={16} />
              </Link>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
                <FiShield size={13} className="text-emerald-500" />
                Protected by ShopEase secure checkout
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile Sticky Checkout Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md lg:hidden print:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Total ({totalUnits} {totalUnits === 1 ? "item" : "items"})
            </p>
            <p className="tabular-nums text-lg font-extrabold leading-tight text-slate-950">
              ₹{Math.round(grandTotal).toLocaleString("en-IN")}
            </p>
          </div>
          <Link
            to="/checkout"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 py-3 text-xs font-bold text-white transition hover:bg-slate-800 sm:text-sm"
          >
            Checkout <FiArrowRight size={15} />
          </Link>
        </div>
      </div>
    </main>
  );
}
