import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiCheckCircle,
  FiHeart,
  FiPackage,
  FiShield,
  FiShoppingCart,
  FiStar,
  FiTruck,
  FiX,
  FiZap,
} from "react-icons/fi";

import { useQuickView } from "../hooks/useQuickView";
import { useCart } from "../hooks/useCart";
import { useWishlist } from "../hooks/useWishlist";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";

export default function QuickViewModal() {
  const { quickViewProduct, closeQuickView } = useQuickView();
  const { cart, addToCart } = useCart();
  const { addToWishlist, removeFromWishlist, isWishlisted } = useWishlist();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [selectedImgIndex, setSelectedImgIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  const productId = quickViewProduct?.id || "";
  const [prevProductId, setPrevProductId] = useState(productId);
  if (prevProductId !== productId) {
    setPrevProductId(productId);
    setSelectedImgIndex(0);
  }

  useEffect(() => {
    if (!quickViewProduct) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") closeQuickView();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [quickViewProduct, closeQuickView]);

  if (!quickViewProduct) return null;

  const product = quickViewProduct;
  const gallery = [
    product.image,
    ...(Array.isArray(product.images) ? product.images : []),
  ].filter(Boolean);
  const uniqueGallery = [...new Set(gallery)];
  const activeImage = uniqueGallery[selectedImgIndex] || product.image;

  const price = Number(product.price) || 0;
  const discount = Math.min(Math.max(Number(product.discount) || 0, 0), 100);
  const stock = Number(product.stock) || 0;
  const rating = Number(product.rating) || 0;
  const numReviews = Number(product.numReviews) || 0;
  const effectivePrice = Math.round(price * (1 - discount / 100));
  const isOutOfStock = stock <= 0;
  const wishlisted = isWishlisted(product.id);

  const handleAddToCart = async () => {
    if (!user) {
      closeQuickView();
      navigate("/login");
      return;
    }
    if (isOutOfStock || busy) return;
    setBusy(true);
    try {
      await addToCart(product);
      showToast(`${product.title} added to your bag.`);
    } catch (error) {
      showToast(error.message || "Could not add to bag", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleBuyNow = async () => {
    if (!user) {
      closeQuickView();
      navigate("/login");
      return;
    }
    if (isOutOfStock || busy) return;
    setBusy(true);
    try {
      const inCartQty =
        cart.find((item) => String(item.productId) === String(product.id))
          ?.quantity || 0;
      if (inCartQty === 0) {
        await addToCart(product);
      }
      closeQuickView();
      navigate("/checkout");
    } catch (error) {
      showToast(error.message || "Could not proceed to checkout", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      closeQuickView();
      navigate("/login");
      return;
    }
    try {
      if (wishlisted) {
        await removeFromWishlist(product.id);
        showToast("Removed from wishlist", "info");
      } else {
        await addToWishlist(product);
        showToast("Saved to your wishlist");
      }
    } catch (error) {
      showToast(error.message || "Wishlist update failed", "error");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view: ${product.title}`}
      className="fixed inset-0 z-[1050] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4 print:hidden"
      onClick={closeQuickView}
    >
      <div
        className="animate-modal relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeQuickView}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-500 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 sm:right-4 sm:top-4"
        >
          <FiX size={18} />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Image Gallery */}
          <div className="flex flex-col justify-between bg-[#F6F7FA] p-4 sm:p-6">
            <div className="relative flex aspect-[4/3] max-h-60 items-center justify-center overflow-hidden rounded-2xl bg-white p-4 sm:aspect-square sm:max-h-none sm:p-5">
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={product.title}
                  className="h-full w-full object-contain"
                />
              ) : (
                <FiPackage size={42} className="text-slate-300" />
              )}

              {discount > 0 && (
                <span className="absolute left-3 top-3 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                  -{Math.round(discount)}%
                </span>
              )}
            </div>

            {uniqueGallery.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {uniqueGallery.map((imgUrl, idx) => (
                  <button
                    key={imgUrl + idx}
                    type="button"
                    onClick={() => setSelectedImgIndex(idx)}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-xl border bg-white p-1 transition ${
                      selectedImgIndex === idx
                        ? "border-indigo-600 ring-2 ring-indigo-600/20"
                        : "border-slate-200 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt=""
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex flex-col p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-7">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                {product.category || "ShopEase"}
              </span>
              {product.brand && (
                <span className="text-[11px] font-medium text-slate-400">
                  • {product.brand}
                </span>
              )}
            </div>

            <h2 className="mt-2 pr-8 text-xl font-bold leading-snug text-slate-900 sm:text-2xl">
              {product.title}
            </h2>

            <div className="mt-3 flex items-center gap-3">
              <div className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-amber-600">
                <FiStar size={13} className="fill-amber-400" />
                <span className="tabular-nums text-xs font-bold">
                  {rating ? rating.toFixed(1) : "New"}
                </span>
                {numReviews > 0 && (
                  <span className="text-[11px] font-medium text-amber-700/80">
                    ({numReviews})
                  </span>
                )}
              </div>
              {isOutOfStock ? (
                <span className="text-xs font-semibold text-rose-600">
                  Out of Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <FiCheckCircle size={13} />
                  {stock <= 5 ? `Only ${stock} left` : "In Stock"}
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-2 border-y border-slate-100 py-3 sm:gap-2.5 sm:py-3.5">
              <span className="tabular-nums text-2xl font-extrabold text-slate-900">
                ₹{effectivePrice.toLocaleString("en-IN")}
              </span>
              {discount > 0 && (
                <>
                  <span className="tabular-nums text-sm text-slate-400 line-through">
                    ₹{Math.round(price).toLocaleString("en-IN")}
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                    Save ₹{Math.round(price - effectivePrice).toLocaleString("en-IN")}
                  </span>
                </>
              )}
            </div>

            <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-slate-600">
              {product.description || "Curated quality product from ShopEase."}
            </p>

            <div className="mt-4 flex flex-wrap gap-3 text-[11px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <FiTruck className="text-indigo-600" /> Free shipping ₹999+
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiShield className="text-emerald-600" /> Secure checkout
              </span>
            </div>

            <div className="mt-auto space-y-2.5 pt-6">
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isOutOfStock || busy}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 sm:gap-2 sm:px-4 sm:py-3 sm:text-sm"
                >
                  <FiShoppingCart size={16} />
                  Add to Bag
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isOutOfStock || busy}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:gap-2 sm:px-4 sm:py-3 sm:text-sm"
                >
                  <FiZap size={16} />
                  Buy Now
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleWishlist}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition ${
                    wishlisted
                      ? "text-rose-600"
                      : "text-slate-600 hover:text-rose-600"
                  }`}
                >
                  <FiHeart
                    size={15}
                    className={wishlisted ? "fill-rose-500" : ""}
                  />
                  {wishlisted ? "Saved in Wishlist" : "Save to Wishlist"}
                </button>

                <Link
                  to={`/product/${product.id}`}
                  onClick={closeQuickView}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Full Details <FiArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
