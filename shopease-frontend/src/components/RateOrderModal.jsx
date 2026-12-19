import { useEffect, useState } from "react";
import { FiPackage, FiStar, FiX } from "react-icons/fi";
import api, { invalidateCache } from "../services/api";

const RATING_LABELS = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

export default function RateOrderModal({ order, item, onClose, onSuccess }) {
  const [selectedRating, setSelectedRating] = useState(
    Number(item?.userRating) || 0
  );
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState(item?.userComment || "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!order || !item || submitting) return;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [order, item, submitting, onClose]);

  if (!order || !item) return null;

  const activeRating = hoverRating || selectedRating;
  const isEditing = Boolean(item.userRating);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!selectedRating || selectedRating < 1 || selectedRating > 5) {
      setError("Please select a star rating from 1 to 5.");
      return;
    }

    if (!item.productId) {
      setError("Product reference is missing for this order item.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const { data } = await api.post(
        `/orders/${encodeURIComponent(order.id)}/rate`,
        {
          productId: item.productId,
          rating: selectedRating,
          comment: comment.trim(),
        }
      );

      invalidateCache("/products");

      onSuccess?.({
        orderId: order.id,
        productId: item.productId,
        rating: selectedRating,
        comment: comment.trim(),
        ratedAt: data?.review?.updatedAt || new Date().toISOString(),
        productRating: data?.productRating,
        numReviews: data?.numReviews,
      });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Unable to save your rating. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="animate-modal max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-amber-50/70 px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {isEditing ? "Update Your Rating" : "Rate Purchased Product"}
            </h2>
            <p className="font-mono text-xs text-slate-500">#{order.id}</p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close rating modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-slate-700 disabled:opacity-50"
          >
            <FiX size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:space-y-5 sm:p-6">
          {/* Product Preview */}
          <div className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-[#F8F9FC] p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
              {item.image ? (
                <img
                  src={item.image}
                  alt={item.title || "Product"}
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
                Delivered item • Verified Purchase
              </p>
            </div>
          </div>

          {/* Star Selector */}
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Tap a star to rate
            </p>
            <div
              className="mt-3 flex items-center justify-center gap-1 sm:gap-2"
              onMouseLeave={() => setHoverRating(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeRating;
                return (
                  <button
                    key={star}
                    type="button"
                    disabled={submitting}
                    onMouseEnter={() => setHoverRating(star)}
                    onClick={() => {
                      setSelectedRating(star);
                      if (error) setError("");
                    }}
                    aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                    className={`rounded-xl p-2 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                      filled ? "text-amber-400" : "text-slate-300"
                    }`}
                  >
                    <FiStar
                      size={30}
                      className={filled ? "fill-amber-400" : ""}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-2 min-h-[1.25rem] text-sm font-bold text-amber-600">
              {activeRating
                ? `${activeRating}/5 — ${RATING_LABELS[activeRating]}`
                : "Select your rating"}
            </p>
          </div>

          {/* Optional Review Comment */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="order-review-comment"
                className="text-xs font-bold text-slate-700"
              >
                Write a review (optional)
              </label>
              <span className="text-[11px] text-slate-400">
                {comment.length}/500
              </span>
            </div>
            <textarea
              id="order-review-comment"
              rows={3}
              maxLength={500}
              disabled={submitting}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share what you liked or disliked about this product..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-slate-800 outline-none transition focus:border-amber-400 sm:text-sm"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-amber-600 disabled:opacity-60 sm:py-2"
            >
              {submitting
                ? "Saving..."
                : isEditing
                ? "Update Rating"
                : "Submit Rating"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
