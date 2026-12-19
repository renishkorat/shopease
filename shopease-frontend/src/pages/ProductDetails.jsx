import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiCheckCircle,
  FiHeart,
  FiMinus,
  FiPackage,
  FiPlus,
  FiRefreshCw,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiStar,
  FiTruck,
  FiZap,
} from "react-icons/fi";

import api, { cachedGet } from "../services/api";
import Loader from "../components/Loader";
import ProductCard from "../components/ProductCard";
import { useCart } from "../hooks/useCart";
import { useWishlist } from "../hooks/useWishlist";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { normalizeDeal, normalizeProduct } from "../utils/normalizers";

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewMeta, setReviewMeta] = useState({
    numReviews: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [imageError, setImageError] = useState(false);
  const [busy, setBusy] = useState(false);

  const { cart, addToCart, updateQuantity, removeFromCart } = useCart();
  const { addToWishlist, isWishlisted, removeFromWishlist } = useWishlist();
  const { user } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    let isMounted = true;

    const fetchProduct = async () => {
      try {
        setLoading(true);
        const [res, dealsRes, reviewsRes] = await Promise.all([
          api.get(`/products/${id}`),
          cachedGet("/deals", {}, { ttl: 30000 }).catch(() => ({
            data: { deals: [] },
          })),
          api.get(`/products/${id}/reviews`, { params: { limit: 12 } }).catch(() => ({
            data: {
              reviews: [],
              numReviews: 0,
              breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
            },
          })),
        ]);

        const rawProduct = res.data?.product || res.data;
        if (!rawProduct) throw new Error("Product not found");

        const normalized = normalizeProduct(rawProduct);
        const rawDeals = Array.isArray(dealsRes.data)
          ? dealsRes.data
          : dealsRes.data?.deals || [];
        const normalizedDeals = rawDeals.map(normalizeDeal);
        const today = new Date().toISOString().slice(0, 10);
        const dealMap = new Map();

        normalizedDeals
          .filter(
            (deal) =>
              deal?.active === true &&
              (!deal.startDate || deal.startDate <= today) &&
              (!deal.endDate || deal.endDate >= today)
          )
          .forEach((deal) => {
            const pid = String(deal.productId || "");
            if (!pid) return;
            dealMap.set(pid, {
              discount: Number(deal.discount) || 0,
              dealTitle: deal.title || "",
              dealEndDate: deal.endDate || "",
            });
          });

        const applyDeal = (item) => {
          const deal = dealMap.get(String(item.id));
          if (!deal) return item;
          return {
            ...item,
            discount: deal.discount || item.discount,
            isLimitedDeal: true,
            dealTitle: deal.dealTitle,
            dealEndDate: deal.dealEndDate,
          };
        };

        const mergedProduct = applyDeal(normalized);

        const relatedRes = mergedProduct.category
          ? await cachedGet(
              "/products",
              { params: { category: mergedProduct.category, limit: 5 } },
              { ttl: 60000 }
            ).catch(() => ({ data: { products: [] } }))
          : { data: { products: [] } };

        const rawRelated = Array.isArray(relatedRes.data)
          ? relatedRes.data
          : relatedRes.data?.products || [];
        const relatedEnriched = rawRelated
          .map(normalizeProduct)
          .map(applyDeal);

        const related = relatedEnriched
          .filter((p) => String(p.id) !== String(mergedProduct.id))
          .slice(0, 4);

        if (isMounted) {
          setProduct(mergedProduct);
          setRelatedProducts(related);
          setReviews(
            Array.isArray(reviewsRes.data?.reviews)
              ? reviewsRes.data.reviews
              : []
          );
          setReviewMeta({
            numReviews:
              Number(reviewsRes.data?.numReviews) ||
              Number(mergedProduct.numReviews) ||
              0,
            breakdown: reviewsRes.data?.breakdown || {
              5: 0,
              4: 0,
              3: 0,
              2: 0,
              1: 0,
            },
          });
          setSelectedImageIdx(0);
          setImageError(false);
        }
      } catch (error) {
        console.error("Product loading error:", error);
        if (isMounted) setProduct(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProduct();
    return () => {
      isMounted = false;
    };
  }, [id]);

  const gallery = useMemo(() => {
    if (!product) return [];
    const urls = [
      product.image,
      ...(Array.isArray(product.images) ? product.images : []),
    ].filter(Boolean);
    return [...new Set(urls)];
  }, [product]);

  if (loading) return <Loader label="Loading product details..." />;

  if (!product) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center bg-[#F8F9FC] px-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <FiShoppingBag size={28} />
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-slate-900">
          Product Not Found
        </h2>
        <p className="mt-2 max-w-sm text-sm text-slate-500">
          This product is unavailable or may have been removed from our catalog.
        </p>
        <Link
          to="/products"
          className="mt-6 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Back to Catalog
        </Link>
      </div>
    );
  }

  const price = Number(product.price) || 0;
  const discount = Math.min(Math.max(Number(product.discount) || 0, 0), 100);
  const stock = Number(product.stock) || 0;
  const rating = Number(product.rating) || 0;
  const numReviews = Number(reviewMeta.numReviews || product.numReviews) || 0;
  const discountedPrice = Math.round(price * (1 - discount / 100));
  const isOutOfStock = stock <= 0;
  const wishlisted = isWishlisted(product.id);
  const activeImage = gallery[selectedImageIdx] || product.image;
  const cartItem = cart.find(
    (item) => String(item.productId) === String(product.id)
  );
  const cartQty = cartItem?.quantity || 0;

  const handleAddToCart = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isOutOfStock || busy) return;

    setBusy(true);
    try {
      await addToCart(product);
      showToast(`${product.title} added to your bag`);
    } catch (error) {
      showToast(error.message || "Could not add to bag", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleIncrease = async () => {
    if (!cartItem || cartQty >= stock || busy) return;
    setBusy(true);
    try {
      await updateQuantity(cartItem.id, cartQty + 1);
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
      if (cartQty > 1) {
        await updateQuantity(cartItem.id, cartQty - 1);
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

  const handleBuyNow = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isOutOfStock || busy) return;

    setBusy(true);
    try {
      if (cartQty === 0) {
        await addToCart(product);
      }
      navigate("/checkout");
    } catch (error) {
      showToast(error.message || "Could not proceed to checkout", "error");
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
        showToast("Saved to your wishlist");
      }
    } catch (error) {
      showToast(error.message || "Wishlist update failed", "error");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] pb-24 lg:pb-0">
      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Breadcrumb */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
          <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs font-medium text-slate-500 sm:gap-2 sm:text-sm">
            <Link to="/" className="hover:text-slate-900">
              Home
            </Link>
            <span>/</span>
            <Link to="/products" className="hover:text-slate-900">
              Products
            </Link>
            {product.category && (
              <>
                <span>/</span>
                <Link
                  to={`/products?category=${encodeURIComponent(product.category)}`}
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  {product.category}
                </Link>
              </>
            )}
          </div>

          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiArrowLeft size={14} /> Back to Catalog
          </Link>
        </div>

        {/* Main Showcase Card */}
        <div className="grid grid-cols-1 gap-6 rounded-3xl border border-slate-200/80 bg-white p-4 sm:gap-8 sm:p-8 lg:grid-cols-12 lg:gap-12 lg:p-10">
          {/* Gallery */}
          <div className="lg:col-span-6">
            <div className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[#F6F7FA] p-4 sm:p-10">
              {activeImage && !imageError ? (
                <img
                  src={activeImage}
                  alt={product.title}
                  onError={() => setImageError(true)}
                  className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <FiPackage size={40} />
                  <span className="text-xs">Image unavailable</span>
                </div>
              )}

              {discount > 0 && (
                <span className="absolute left-4 top-4 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm">
                  -{Math.round(discount)}% OFF
                </span>
              )}

              <button
                type="button"
                onClick={handleWishlist}
                aria-label={
                  wishlisted ? "Remove from wishlist" : "Add to wishlist"
                }
                className={`absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full border shadow-sm transition hover:scale-105 ${
                  wishlisted
                    ? "border-rose-200 bg-rose-50 text-rose-600"
                    : "border-slate-200 bg-white text-slate-600 hover:text-rose-600"
                }`}
              >
                <FiHeart
                  size={19}
                  className={wishlisted ? "fill-rose-500" : ""}
                />
              </button>
            </div>

            {gallery.length > 1 && (
              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={imgUrl + idx}
                    type="button"
                    onClick={() => {
                      setSelectedImageIdx(idx);
                      setImageError(false);
                    }}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-[#F6F7FA] p-1.5 transition sm:h-20 sm:w-20 sm:p-2 ${
                      selectedImageIdx === idx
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

          {/* Product Details */}
          <div className="flex flex-col lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                {product.category || "ShopEase"}
              </span>
              {product.brand && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                  Brand: {product.brand}
                </span>
              )}
              {product.sku && (
                <span className="font-mono text-[11px] text-slate-400">
                  SKU: {product.sku}
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-3xl lg:text-4xl">
              {product.title}
            </h1>

            {/* Rating & Availability */}
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-amber-600">
                <FiStar size={15} className="fill-amber-400" />
                <span className="tabular-nums text-sm font-bold">
                  {rating ? rating.toFixed(1) : "New"}
                </span>
                <span className="text-xs font-medium text-amber-700/80">
                  {rating
                    ? numReviews > 0
                      ? `/ 5.0 (${numReviews} ${numReviews === 1 ? "review" : "reviews"})`
                      : "/ 5.0"
                    : "Release"}
                </span>
              </div>

              {isOutOfStock ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600">
                  <span className="h-2 w-2 rounded-full bg-rose-600" />
                  Out of Stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                  <FiCheckCircle size={16} />
                  In Stock ({stock} available)
                </span>
              )}
            </div>

            {/* Pricing */}
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-4 sm:mt-6 sm:p-5">
              <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
                <span className="tabular-nums text-2xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                  ₹{discountedPrice.toLocaleString("en-IN")}
                </span>
                {discount > 0 && (
                  <>
                    <span className="tabular-nums text-base text-slate-400 line-through">
                      ₹{Math.round(price).toLocaleString("en-IN")}
                    </span>
                    <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      Save {Math.round(discount)}% (₹
                      {Math.round(price - discountedPrice).toLocaleString("en-IN")})
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Inclusive of all taxes. Free shipping on orders over ₹999.
              </p>
            </div>

            {/* Description */}
            <div className="mt-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                About This Product
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 sm:text-base">
                {product.description || "No description provided."}
              </p>
            </div>

            {/* Quantity + Actions */}
            <div className="mt-8 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {cartQty > 0 ? (
                  <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-3 py-2.5 text-white">
                    <button
                      type="button"
                      onClick={handleDecrease}
                      disabled={busy}
                      aria-label="Decrease quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-xl transition hover:bg-white/15 disabled:opacity-40"
                    >
                      <FiMinus size={16} />
                    </button>
                    <span className="tabular-nums text-sm font-bold">
                      {cartQty} in bag
                    </span>
                    <button
                      type="button"
                      onClick={handleIncrease}
                      disabled={cartQty >= stock || busy}
                      aria-label="Increase quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-xl transition hover:bg-white/15 disabled:opacity-40"
                    >
                      <FiPlus size={16} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isOutOfStock || busy}
                    className="flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-4 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <FiShoppingCart size={18} />
                    {isOutOfStock ? "Out of Stock" : "Add to Bag"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isOutOfStock || busy}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-6 py-4 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <FiZap size={18} />
                  Buy Now
                </button>
              </div>
            </div>

            {/* Service Guarantees */}
            <div className="mt-7 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 sm:mt-8 sm:gap-3 sm:pt-6">
              <div className="flex flex-col items-center rounded-xl bg-slate-50 p-2.5 text-center sm:p-3">
                <FiTruck className="text-indigo-600" size={17} />
                <p className="mt-1 text-[11px] font-bold leading-tight text-slate-800 sm:mt-1.5 sm:text-xs">
                  Fast Delivery
                </p>
                <p className="mt-0.5 text-[10px] leading-tight text-slate-500 sm:text-[11px]">Tracked shipping</p>
              </div>
              <div className="flex flex-col items-center rounded-xl bg-slate-50 p-2.5 text-center sm:p-3">
                <FiShield className="text-emerald-600" size={17} />
                <p className="mt-1 text-[11px] font-bold leading-tight text-slate-800 sm:mt-1.5 sm:text-xs">
                  100% Authentic
                </p>
                <p className="mt-0.5 text-[10px] leading-tight text-slate-500 sm:text-[11px]">Quality checked</p>
              </div>
              <div className="flex flex-col items-center rounded-xl bg-slate-50 p-2.5 text-center sm:p-3">
                <FiRefreshCw className="text-amber-600" size={17} />
                <p className="mt-1 text-[11px] font-bold leading-tight text-slate-800 sm:mt-1.5 sm:text-xs">
                  Easy Returns
                </p>
                <p className="mt-0.5 text-[10px] leading-tight text-slate-500 sm:text-[11px]">From My Orders</p>
              </div>
            </div>
          </div>
        </div>

        {/* Customer Reviews */}
        <section className="mt-10 rounded-3xl border border-slate-200/80 bg-white p-4 sm:mt-14 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
                Verified Buyer Feedback
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                Customer Ratings &amp; Reviews
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Ratings can be submitted from{" "}
              <Link
                to="/orders"
                className="font-semibold text-indigo-600 hover:underline"
              >
                My Orders
              </Link>{" "}
              once an order is delivered.
            </p>
          </div>

          {numReviews === 0 ? (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
                <FiStar size={22} />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-800">
                No customer ratings yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Be the first to rate this product after your order is delivered.
              </p>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Summary & Star Breakdown */}
              <div className="rounded-2xl border border-slate-100 bg-[#F8F9FC] p-5 lg:col-span-4">
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-4xl font-extrabold text-slate-950">
                    {rating.toFixed(1)}
                  </span>
                  <span className="text-sm font-semibold text-slate-400">
                    / 5.0
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <FiStar
                      key={star}
                      size={16}
                      className={
                        star <= Math.round(rating)
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-300"
                      }
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs font-medium text-slate-500">
                  Based on {numReviews} verified{" "}
                  {numReviews === 1 ? "rating" : "ratings"}
                </p>

                <div className="mt-5 space-y-2">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = Number(reviewMeta.breakdown?.[star]) || 0;
                    const pct = numReviews > 0 ? Math.round((count / numReviews) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-2 text-xs">
                        <span className="w-7 font-semibold text-slate-600">
                          {star} ★
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-amber-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-right tabular-nums text-slate-500">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reviews List */}
              <div className="space-y-4 lg:col-span-8">
                {reviews.map((rev) => (
                  <article
                    key={rev._id}
                    className="rounded-2xl border border-slate-100 bg-[#F8F9FC] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {rev.user?.name || "Verified Shopper"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <FiCheckCircle size={10} /> Verified Purchase
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {rev.createdAt
                          ? new Date(rev.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })
                          : ""}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <FiStar
                          key={star}
                          size={14}
                          className={
                            star <= Number(rev.rating)
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300"
                          }
                        />
                      ))}
                      <span className="ml-1.5 text-xs font-bold text-slate-700">
                        {rev.rating}/5
                      </span>
                    </div>

                    {rev.comment && (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                        {rev.comment}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-14">
            <div className="mb-6 flex items-end justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
                  More in {product.category}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
                  You May Also Like
                </h2>
              </div>
              <Link
                to={`/products?category=${encodeURIComponent(product.category)}`}
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View Category →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md lg:hidden print:hidden">
        <div className="flex items-center gap-2.5">
          <div className="shrink-0">
            <p className="tabular-nums text-base font-extrabold leading-none text-slate-950">
              ₹{discountedPrice.toLocaleString("en-IN")}
            </p>
            {discount > 0 && (
              <p className="tabular-nums mt-0.5 text-[10px] font-medium text-slate-400 line-through">
                ₹{Math.round(price).toLocaleString("en-IN")}
              </p>
            )}
          </div>

          <div className="flex flex-1 items-center gap-2">
            {cartQty > 0 ? (
              <div className="flex flex-1 items-center justify-between rounded-xl bg-slate-900 px-1.5 py-1.5 text-white">
                <button
                  type="button"
                  onClick={handleDecrease}
                  disabled={busy}
                  aria-label="Decrease quantity"
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15 disabled:opacity-40"
                >
                  <FiMinus size={14} />
                </button>
                <span className="tabular-nums text-xs font-bold">{cartQty}</span>
                <button
                  type="button"
                  onClick={handleIncrease}
                  disabled={cartQty >= stock || busy}
                  aria-label="Increase quantity"
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/15 disabled:opacity-40"
                >
                  <FiPlus size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={isOutOfStock || busy}
                className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <FiShoppingCart size={15} />
                {isOutOfStock ? "Out of Stock" : "Add"}
              </button>
            )}

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={isOutOfStock || busy}
              className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <FiZap size={15} />
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
