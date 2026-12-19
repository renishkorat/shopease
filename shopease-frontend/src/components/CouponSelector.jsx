import { useEffect, useState } from "react";
import { FiCheckCircle, FiTag, FiX } from "react-icons/fi";
import api from "../services/api";
import { useCart } from "../hooks/useCart";
import { COUPON_CODE_REGEX } from "../utils/validators";

const normalizeCoupon = (coupon) => ({
  ...coupon,
  id: coupon._id || coupon.id,
  active: coupon.isActive ?? coupon.active,
  type: coupon.discountType || coupon.type,
  value: coupon.discountValue ?? coupon.value,
  minOrder: coupon.minOrderAmount ?? coupon.minOrder,
});

export default function CouponSelector({ className = "" }) {
  const { totalPrice, appliedCoupon, setAppliedCoupon, couponDiscount } =
    useCart();

  const [couponCode, setCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState({
    text: "",
    type: "info",
  });
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchCoupons = async () => {
      try {
        const response = await api.get("/coupons");
        if (cancelled) return;

        const coupons = Array.isArray(response.data)
          ? response.data
          : response.data?.coupons || [];

        const now = Date.now();
        const activeCoupons = coupons
          .filter((coupon) => {
            const start = coupon.startDate ? new Date(coupon.startDate) : null;
            const expiry = coupon.expiryDate
              ? new Date(coupon.expiryDate)
              : null;

            return (
              (coupon.isActive ?? coupon.active) === true &&
              (!start || start.getTime() <= now) &&
              (!expiry || expiry.getTime() > now)
            );
          })
          .map(normalizeCoupon);

        setAvailableCoupons(activeCoupons);
      } catch (error) {
        if (!cancelled) {
          console.error("Coupon loading error:", error);
        }
      }
    };

    fetchCoupons();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleApplyCoupon = async (overrideCode) => {
    const normalizedCode = (overrideCode ?? couponCode).trim().toUpperCase();
    if (!normalizedCode) {
      setCouponMessage({ text: "Please enter a coupon code", type: "error" });
      return;
    }

    if (!COUPON_CODE_REGEX.test(normalizedCode)) {
      setCouponMessage({
        text: "Coupon code must be 3-30 characters (letters, numbers, - or _)",
        type: "error",
      });
      return;
    }

    if (totalPrice <= 0) {
      setCouponMessage({
        text: "Add items to your bag before applying a coupon",
        type: "error",
      });
      return;
    }

    setApplying(true);
    try {
      const response = await api.post("/coupons/validate", {
        code: normalizedCode,
        orderAmount: totalPrice,
      });

      const rawCoupon = response.data?.coupon;
      const couponDetails = response.data?.couponDetails;
      const discountAmount = Number(response.data?.discount || 0);

      if (!rawCoupon) {
        setCouponMessage({ text: "Invalid coupon code", type: "error" });
        return;
      }

      if (typeof rawCoupon === "string") {
        const matched = availableCoupons.find(
          (c) => c.code?.toUpperCase() === rawCoupon.toUpperCase()
        );
        if (couponDetails) {
          setAppliedCoupon({
            ...normalizeCoupon(couponDetails),
            serverDiscount: discountAmount,
          });
        } else if (matched) {
          setAppliedCoupon({ ...matched, serverDiscount: discountAmount });
        } else {
          setAppliedCoupon({
            id: rawCoupon,
            code: rawCoupon,
            active: true,
            type: "fixed",
            value: discountAmount,
            minOrder: 0,
            serverDiscount: discountAmount,
          });
        }
      } else {
        setAppliedCoupon({
          ...normalizeCoupon(rawCoupon),
          serverDiscount: discountAmount,
        });
      }

      setCouponCode(normalizedCode);
      setCouponMessage({
        text: "Coupon applied! Discount reflected below.",
        type: "success",
      });
    } catch (error) {
      setCouponMessage({
        text: error.response?.data?.message || "Unable to apply coupon",
        type: "error",
      });
    } finally {
      setApplying(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCode("");
    setCouponMessage({ text: "", type: "info" });
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 ${className}`}
    >
      <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
        <FiTag className="h-3.5 w-3.5 text-indigo-600" />
        Promo Code
      </h3>

      {appliedCoupon ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 sm:gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-bold text-emerald-800">
              <FiCheckCircle className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="truncate">{appliedCoupon.code}</span>
            </p>
            <p className="mt-0.5 text-xs font-medium text-emerald-700">
              Saving ₹{Math.round(Number(couponDiscount) || 0).toLocaleString("en-IN")} on this order
            </p>
          </div>

          <button
            type="button"
            onClick={handleRemoveCoupon}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-100/70"
          >
            <FiX className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      ) : (
        <>
          {availableCoupons.length > 0 && (
            <div className="mb-2.5">
              <select
                aria-label="Select available coupon"
                value={
                  availableCoupons.some((coupon) => coupon.code === couponCode)
                    ? couponCode
                    : ""
                }
                onChange={(e) => {
                  if (e.target.value) {
                    setCouponCode(e.target.value);
                    setCouponMessage({ text: "", type: "info" });
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base font-medium text-slate-700 outline-none focus:border-indigo-500 sm:text-xs"
              >
                <option value="">Choose an available offer...</option>
                {availableCoupons.map((coupon) => (
                  <option key={coupon.id} value={coupon.code}>
                    {coupon.code} —{" "}
                    {coupon.type === "percentage"
                      ? `${coupon.value}% OFF`
                      : `₹${coupon.value} OFF`}
                    {Number(coupon.minOrder || 0) > 0
                      ? ` (Min ₹${coupon.minOrder})`
                      : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={30}
              value={couponCode}
              onChange={(e) => {
                setCouponCode(e.target.value.toUpperCase());
                setCouponMessage({ text: "", type: "info" });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleApplyCoupon();
                }
              }}
              placeholder="Enter promo code"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 outline-none focus:border-indigo-500 sm:text-sm"
            />

            <button
              type="button"
              disabled={applying}
              onClick={() => handleApplyCoupon()}
              className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {applying ? "..." : "Apply"}
            </button>
          </div>
        </>
      )}

      {couponMessage.text && (
        <p
          className={`mt-2.5 text-xs font-medium ${
            couponMessage.type === "error"
              ? "text-rose-600"
              : couponMessage.type === "success"
                ? "text-emerald-700"
                : "text-indigo-700"
          }`}
        >
          {couponMessage.text}
        </p>
      )}
    </div>
  );
}
