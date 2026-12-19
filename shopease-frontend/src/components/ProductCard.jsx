import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowUpRight,
  FiEye,
  FiHeart,
  FiMinus,
  FiPackage,
  FiPlus,
  FiShoppingBag,
  FiShoppingCart,
  FiStar,
  FiZap,
} from "react-icons/fi";

import { useCart } from "../hooks/useCart";
import { useWishlist } from "../hooks/useWishlist";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { useQuickView } from "../hooks/useQuickView";

export default function ProductCard({ product, layout = "grid" }) {
  const { cart, addToCart, updateQuantity, removeFromCart } = useCart();
  const { addToWishlist, isWishlisted, removeFromWishlist } = useWishlist();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { openQuickView } = useQuickView();

  const navigate = useNavigate();

  const [imageError, setImageError] = useState(false);
  const [prevImage, setPrevImage] = useState(product.image);
  if (prevImage !== product.image) {
    setPrevImage(product.image);
    setImageError(false);
  }
  const [busy, setBusy] = useState(false);

  const price = Number(product.price) || 0;
  const discount = Math.min(Math.max(Number(product.discount) || 0, 0), 100);
  const stock = Number(product.stock) || 0;
  const rating = Number(product.rating) || 0;
  const numReviews = Number(product.numReviews) || 0;
  const discountPrice = Math.round(price * (1 - discount / 100));

  const isOutOfStock = stock <= 0;
  const wishlisted = isWishlisted(product.id);

  const cartItem = cart.find(
    (item) => String(item.productId) === String(product.id)
  );
  const quantity = cartItem?.quantity || 0;

  const handleCart = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isOutOfStock || busy) return;

    setBusy(true);
    try {
      await addToCart(product);
      showToast(`${product.title} added to bag`);
    } catch (error) {
      showToast(error.message || "Could not add to bag", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleBuyNow = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isOutOfStock || busy) return;

    setBusy(true);
    try {
      if (quantity === 0) {
        await addToCart(product);
      }
      navigate("/checkout");
    } catch (error) {
      showToast(error.message || "Checkout unavailable", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleIncrease = async () => {
    if (!cartItem || quantity >= stock || busy) return;
    setBusy(true);
    try {
      await updateQuantity(cartItem.id, quantity + 1);
    } catch (error) {
      showToast(error.message || "Quantity update failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDecrease = async () => {
    if (!cartItem || busy) return;
    setBusy(true);
    try {
      if (quantity > 1) {
        await updateQuantity(cartItem.id, quantity - 1);
      } else {
        await removeFromCart(cartItem.id);
        showToast("Item removed from bag", "info");
      }
    } catch (error) {
      showToast(error.message || "Quantity update failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      if (wishlisted) {
        await removeFromWishlist(product.id);
        showToast("Removed from wishlist", "info");
      } else {
        await addToWishlist(product);
        showToast("Saved to wishlist");
      }
    } catch (error) {
      showToast(error.message || "Wishlist update failed", "error");
    }
  };

  if (layout === "list") {
    return (
      <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all duration-300 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-900/5 sm:flex-row">
        {/* Studio Image Frame */}
        <div className="relative flex aspect-[4/3] w-full shrink-0 items-center justify-center overflow-hidden bg-[#F6F7FA] p-5 sm:aspect-auto sm:w-56 md:w-64">
          <Link
            to={`/product/${product.id}`}
            className="flex h-full w-full items-center justify-center"
            aria-label={`View ${product.title}`}
          >
            {product.image && !imageError ? (
              <img
                src={product.image}
                alt={product.title || "Product"}
                loading="lazy"
                onError={() => setImageError(true)}
                className="h-44 w-full object-contain transition-transform duration-500 group-hover:scale-105 sm:h-48"
              />
            ) : (
              <div className="flex h-44 w-full items-center justify-center text-slate-300">
                <FiPackage size={36} />
              </div>
            )}
          </Link>

          {discount > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
              -{Math.round(discount)}%
            </span>
          )}

          {isOutOfStock && (
            <span className="absolute bottom-3 left-3 rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-white">
              Out of Stock
            </span>
          )}

          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={handleWishlist}
              aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={wishlisted}
              className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-xs backdrop-blur-sm transition hover:scale-105 ${
                wishlisted
                  ? "border-rose-200 bg-rose-50 text-rose-600"
                  : "border-slate-200/80 bg-white/95 text-slate-600 hover:text-rose-600"
              }`}
            >
              <FiHeart size={16} className={wishlisted ? "fill-rose-500" : ""} />
            </button>

            <button
              type="button"
              onClick={() => openQuickView(product)}
              aria-label={`Quick view ${product.title}`}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white/95 text-slate-600 shadow-xs backdrop-blur-sm transition hover:scale-105 hover:text-indigo-600"
            >
              <FiEye size={16} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                  {product.category || "ShopEase"}
                </span>
                {product.brand && (
                  <span className="text-xs text-slate-400">• {product.brand}</span>
                )}
              </div>

              <Link
                to={`/product/${product.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-indigo-600"
              >
                Full details <FiArrowUpRight size={14} />
              </Link>
            </div>

            <Link
              to={`/product/${product.id}`}
              className="mt-1.5 block"
            >
              <h3 className="line-clamp-2 text-lg font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700">
                {product.title}
              </h3>
            </Link>

            {product.description && (
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">
                {product.description}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-amber-600">
                <FiStar size={12} className="fill-amber-400" />
                <span className="tabular-nums text-xs font-bold">
                  {rating ? rating.toFixed(1) : "New"}
                </span>
                {numReviews > 0 && (
                  <span className="text-[11px] font-medium text-amber-700/80">
                    ({numReviews})
                  </span>
                )}
              </div>

              {!isOutOfStock && stock <= 5 && (
                <span className="text-xs font-semibold text-amber-700">
                  Only {stock} left in stock
                </span>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="tabular-nums text-2xl font-extrabold text-slate-900">
                ₹{discountPrice.toLocaleString("en-IN")}
              </span>
              {discount > 0 && (
                <>
                  <span className="tabular-nums text-sm text-slate-400 line-through">
                    ₹{Math.round(price).toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700">
                    Save ₹{Math.round(price - discountPrice).toLocaleString("en-IN")}
                  </span>
                </>
              )}
            </div>

            <div className="w-full sm:w-auto sm:min-w-[240px]">
              {quantity > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center justify-between rounded-xl bg-slate-900 px-2 py-1.5 text-white">
                    <button
                      type="button"
                      onClick={handleDecrease}
                      disabled={busy}
                      aria-label="Decrease quantity"
                      className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15 disabled:opacity-40"
                    >
                      <FiMinus size={14} />
                    </button>
                    <span className="tabular-nums text-sm font-bold">{quantity}</span>
                    <button
                      type="button"
                      onClick={handleIncrease}
                      disabled={busy || quantity >= stock}
                      aria-label="Increase quantity"
                      className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15 disabled:opacity-40"
                    >
                      <FiPlus size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-indigo-600 px-2.5 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 sm:px-3 sm:text-sm"
                  >
                    <FiZap size={14} />
                    Buy Now
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCart}
                    disabled={isOutOfStock || busy}
                    className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-2.5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 sm:px-3 sm:text-sm"
                  >
                    <FiShoppingCart size={14} />
                    Add to Bag
                  </button>

                  <button
                    type="button"
                    onClick={handleBuyNow}
                    disabled={isOutOfStock || busy}
                    className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-sm"
                  >
                    <FiZap size={14} />
                    Buy Now
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  // GRID LAYOUT (DEFAULT)
  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-slate-900/5">
      {/* Studio Image Container */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#F6F7FA] p-2.5 sm:p-4">
        <Link
          to={`/product/${product.id}`}
          className="flex h-full w-full items-center justify-center"
          aria-label={`View ${product.title}`}
        >
          {product.image && !imageError ? (
            <img
              src={product.image}
              alt={product.title || "Product"}
              loading="lazy"
              onError={() => setImageError(true)}
              className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-300">
              <FiPackage size={36} />
            </div>
          )}
        </Link>

        {/* Top-left Badges */}
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1 sm:left-3 sm:top-3 sm:gap-1.5">
          {discount > 0 && (
            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs sm:px-2.5 sm:py-1 sm:text-[11px]">
              -{Math.round(discount)}%
            </span>
          )}
          {product.isFeatured && (
            <span className="rounded-full bg-slate-900/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white sm:px-2.5 sm:py-1 sm:text-[10px]">
              Featured
            </span>
          )}
        </div>

        {/* Top-right Action Stack */}
        <div className="absolute right-2 top-2 flex flex-col gap-1 sm:right-3 sm:top-3 sm:gap-1.5">
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={wishlisted}
            className={`flex h-8 w-8 items-center justify-center rounded-full border shadow-xs backdrop-blur-sm transition hover:scale-105 sm:h-9 sm:w-9 ${
              wishlisted
                ? "border-rose-200 bg-rose-50 text-rose-600"
                : "border-slate-200/80 bg-white/95 text-slate-600 hover:text-rose-600"
            }`}
          >
            <FiHeart size={14} className={`${wishlisted ? "fill-rose-500" : ""} sm:h-4 sm:w-4`} />
          </button>

          <button
            type="button"
            onClick={() => openQuickView(product)}
            aria-label={`Quick view ${product.title}`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/95 text-slate-600 shadow-xs backdrop-blur-sm transition hover:scale-105 hover:text-indigo-600 sm:h-9 sm:w-9 md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
          >
            <FiEye size={14} className="sm:h-4 sm:w-4" />
          </button>
        </div>

        {/* Out of stock badge */}
        {isOutOfStock && (
          <span className="absolute bottom-2 left-2 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-semibold text-white sm:bottom-3 sm:left-3 sm:px-3 sm:py-1 sm:text-[11px]">
            Out of Stock
          </span>
        )}
      </div>

      {/* Product Details */}
      <div className="flex flex-1 flex-col p-3 sm:p-5">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.1em] text-indigo-600 sm:text-[11px] sm:tracking-[0.12em]">
            {product.category || "Collection"}
          </p>
          <div className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-slate-600 sm:gap-1 sm:text-xs">
            <FiStar size={11} className="fill-amber-400 text-amber-400 sm:h-3 sm:w-3" />
            <span className="tabular-nums">
              {rating ? rating.toFixed(1) : "New"}
            </span>
            {numReviews > 0 && (
              <span className="hidden text-[11px] font-normal text-slate-400 sm:inline">
                ({numReviews})
              </span>
            )}
          </div>
        </div>

        <Link
          to={`/product/${product.id}`}
          className="mt-1 block sm:mt-1.5"
        >
          <h3 className="line-clamp-2 min-h-[2.2rem] text-xs font-bold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700 sm:min-h-[2.75rem] sm:text-[15px]">
            {product.title}
          </h3>
        </Link>

        {/* Price Row */}
        <div className="mt-2 flex flex-wrap items-baseline gap-1.5 sm:mt-3 sm:gap-2">
          <span className="tabular-nums text-base font-extrabold text-slate-900 sm:text-xl">
            ₹{discountPrice.toLocaleString("en-IN")}
          </span>
          {discount > 0 && (
            <span className="tabular-nums text-[11px] font-medium text-slate-400 line-through sm:text-xs">
              ₹{Math.round(price).toLocaleString("en-IN")}
            </span>
          )}
        </div>

        {!isOutOfStock && stock <= 5 && (
          <p className="mt-1 text-[10px] font-semibold text-amber-700 sm:mt-1.5 sm:text-[11px]">
            Only {stock} left
          </p>
        )}

        {/* Action Footer */}
        <div className="mt-auto pt-3 sm:pt-4">
          {quantity > 0 ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex min-w-0 flex-1 items-center justify-between rounded-xl bg-slate-900 px-1 py-1 text-white sm:px-2 sm:py-1.5">
                <button
                  type="button"
                  onClick={handleDecrease}
                  disabled={busy}
                  aria-label="Decrease quantity"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition hover:bg-white/15 disabled:opacity-40"
                >
                  <FiMinus size={13} />
                </button>
                <span className="tabular-nums truncate px-0.5 text-xs font-bold sm:text-sm">
                  <span className="sm:hidden">{quantity}</span>
                  <span className="hidden sm:inline">{quantity} in bag</span>
                </span>
                <button
                  type="button"
                  onClick={handleIncrease}
                  disabled={busy || quantity >= stock}
                  aria-label="Increase quantity"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition hover:bg-white/15 disabled:opacity-40"
                >
                  <FiPlus size={13} />
                </button>
              </div>
              <button
                type="button"
                onClick={handleBuyNow}
                aria-label="Buy now"
                title="Proceed to Checkout"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 sm:h-10 sm:w-10"
              >
                <FiZap size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleCart}
              disabled={isOutOfStock || busy}
              className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
            >
              <FiShoppingBag size={14} className="shrink-0 sm:h-[15px] sm:w-[15px]" />
              <span>{isOutOfStock ? "Out of Stock" : "Add to Bag"}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
