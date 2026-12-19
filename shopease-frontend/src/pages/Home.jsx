import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FiArrowRight,
  FiAward,
  FiCheckCircle,
  FiGrid,
  FiHeadphones,
  FiShield,
  FiShoppingBag,
  FiStar,
  FiTrendingUp,
  FiTruck,
  FiZap,
} from "react-icons/fi";

import { cachedGet } from "../services/api";
import ProductCard from "../components/ProductCard";
import HomePromoGrid from "../components/HomePromoGrid";
import Loader from "../components/Loader";
import {
  normalizeCategory,
  normalizeDeal,
  normalizeProduct,
} from "../utils/normalizers";

const COLLECTION_TABS = [
  { id: "featured", label: "Featured" },
  { id: "trending", label: "Trending" },
  { id: "new-arrivals", label: "New Arrivals" },
  { id: "best-sellers", label: "Best Sellers" },
];

const TESTIMONIALS = [
  {
    name: "Aarav Mehta",
    role: "Verified Buyer · Mumbai",
    rating: 5,
    quote:
      "The checkout experience and email OTP verification feel super secure, and my order arrived ahead of schedule in pristine packaging.",
  },
  {
    name: "Priya Sharma",
    role: "Repeat Customer · Bengaluru",
    rating: 5,
    quote:
      "Love how easy it is to compare deals, apply coupon codes directly in the bag, and print a clean receipt anytime from My Orders.",
  },
  {
    name: "Rohan Verma",
    role: "Verified Buyer · Delhi",
    rating: 5,
    quote:
      "Consistent product quality, transparent pricing with zero hidden fees, and fast responsive support when I needed an address update.",
  },
];

export default function Home() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("featured");

  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get("search") || "";

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      try {
        const [categoryRes, productRes, dealRes] = await Promise.all([
          cachedGet("/categories", {}, { ttl: 60000 }),
          cachedGet("/products", { params: { limit: 100 } }, { ttl: 30000 }),
          cachedGet("/deals", {}, { ttl: 30000 }).catch(() => ({
            data: { deals: [] },
          })),
        ]);

        if (cancelled) return;

        const rawCategories = Array.isArray(categoryRes.data)
          ? categoryRes.data
          : categoryRes.data?.categories;

        const rawProducts = Array.isArray(productRes.data)
          ? productRes.data
          : productRes.data?.products;

        const rawDeals = Array.isArray(dealRes.data)
          ? dealRes.data
          : dealRes.data?.deals;

        if (!Array.isArray(rawCategories)) {
          throw new Error("Invalid category data");
        }

        setCategories(rawCategories.map(normalizeCategory));
        setProducts(
          Array.isArray(rawProducts) ? rawProducts.map(normalizeProduct) : []
        );
        setDeals(Array.isArray(rawDeals) ? rawDeals.map(normalizeDeal) : []);
        setError("");
      } catch (err) {
        if (cancelled) return;
        console.error("Unable to load home data:", err);
        setError(
          err.response?.data?.message ||
            "Unable to connect to the ShopEase server. Please verify the backend is running."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  const enrichedProducts = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const dealMap = new Map();

    deals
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

    return products.map((product) => {
      const deal = dealMap.get(String(product.id));
      if (!deal) return product;
      return {
        ...product,
        discount: deal.discount || product.discount,
        isLimitedDeal: true,
        dealTitle: deal.dealTitle,
        dealEndDate: deal.dealEndDate,
      };
    });
  }, [products, deals]);

  // Derived collections from real API products
  const collections = useMemo(() => {
    const featured = enrichedProducts.filter((p) => p.isFeatured);
    const featuredList =
      featured.length >= 4 ? featured : enrichedProducts.slice(0, 8);

    const trending = [...enrichedProducts]
      .sort(
        (a, b) =>
          (Number(b.discount) || 0) * 2 +
          (Number(b.rating) || 0) * 10 -
          ((Number(a.discount) || 0) * 2 + (Number(a.rating) || 0) * 10)
      )
      .slice(0, 8);

    const newArrivals = [...enrichedProducts]
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      )
      .slice(0, 8);

    const bestSellers = [...enrichedProducts]
      .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
      .slice(0, 8);

    return {
      featured: featuredList.slice(0, 8),
      trending,
      "new-arrivals": newArrivals,
      "best-sellers": bestSellers,
    };
  }, [enrichedProducts]);

  const spotlightProduct =
    collections.featured[0] || enrichedProducts[0] || null;

  const filteredProducts = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return [];
    return enrichedProducts.filter(
      (product) =>
        product.title?.toLowerCase().includes(query) ||
        product.category?.toLowerCase().includes(query) ||
        product.brand?.toLowerCase().includes(query) ||
        product.description?.toLowerCase().includes(query)
    );
  }, [enrichedProducts, searchQuery]);

  // SEARCH RESULTS VIEW
  if (searchQuery.trim()) {
    return (
      <section className="mx-auto min-h-[65vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Search Results
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
              “{searchQuery}”
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "product" : "products"} found
            </p>
          </div>

          <Link
            to={`/products?search=${encodeURIComponent(searchQuery)}`}
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Open with Filters <FiArrowRight size={14} />
          </Link>
        </div>

        {loading ? (
          <Loader />
        ) : filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <FiShoppingBag size={28} />
            </div>
            <h2 className="mt-5 text-xl font-bold text-slate-900">
              No matching products
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Try a broader keyword or browse all categories.
            </p>
            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Browse Catalog <FiArrowRight size={15} />
            </Link>
          </div>
        )}
      </section>
    );
  }

  const activeCollectionProducts = collections[activeTab] || [];

  return (
    <div className="overflow-hidden bg-[#F8F9FC]">
      {error && (
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700">
            {error}
          </div>
        </div>
      )}

      {/* 1. HERO SECTION */}
      <section className="relative border-b border-slate-200/70 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-indigo-700 sm:px-3.5 sm:py-1.5 sm:text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                Curated Season 2026 Collection
              </div>

              <h1 className="mt-4 text-3xl font-extrabold leading-[1.1] tracking-tight text-slate-950 sm:mt-5 sm:text-5xl lg:text-[3.5rem]">
                Thoughtful products for{" "}
                <span className="text-indigo-700">everyday living.</span>
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:mt-5 sm:text-lg">
                Discover handpicked electronics, modern fashion, and lifestyle
                essentials backed by transparent pricing, instant OTP-secured
                accounts, and fast doorstep delivery.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
                <Link
                  to="/products"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow-md sm:w-auto sm:px-7"
                >
                  Shop Collection
                  <FiArrowRight size={16} />
                </Link>

                <Link
                  to="/deals"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-50 sm:w-auto sm:px-7"
                >
                  <FiZap size={15} className="text-rose-600" />
                  Explore Flash Deals
                </Link>
              </div>

              {/* Trust metrics */}
              <div className="mt-8 grid max-w-lg grid-cols-3 gap-3 border-t border-slate-100 pt-5 sm:mt-10 sm:gap-6 sm:pt-6">
                <div>
                  <p className="tabular-nums text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {products.length > 0 ? `${products.length}+` : "100+"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500 sm:text-xs">
                    Curated Products
                  </p>
                </div>
                <div>
                  <p className="tabular-nums text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {categories.length > 0 ? categories.length : "8+"}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500 sm:text-xs">
                    Departments
                  </p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                    ₹999+
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500 sm:text-xs">
                    Free Shipping
                  </p>
                </div>
              </div>
            </div>

            {/* Right Visual Showcase */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200/80 bg-[#F4F5F9] p-4 sm:p-7 lg:ml-auto lg:mr-0">
                {spotlightProduct ? (
                  <Link
                    to={`/product/${spotlightProduct.id}`}
                    className="group block"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-700 shadow-xs">
                        Editor’s Spotlight
                      </span>
                      {Number(spotlightProduct.discount) > 0 && (
                        <span className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white">
                          -{Math.round(Number(spotlightProduct.discount))}% OFF
                        </span>
                      )}
                    </div>

                    <div className="my-4 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-white p-4 sm:my-5 sm:p-6">
                      <img
                        src={spotlightProduct.image}
                        alt={spotlightProduct.title}
                        className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex items-end justify-between gap-4 rounded-2xl bg-white p-4 shadow-xs">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                          {spotlightProduct.category}
                        </p>
                        <h3 className="mt-0.5 truncate text-base font-bold text-slate-900">
                          {spotlightProduct.title}
                        </h3>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tabular-nums text-lg font-extrabold text-slate-900">
                          ₹
                          {Math.round(
                            (Number(spotlightProduct.price) || 0) *
                              (1 -
                                Math.min(
                                  Math.max(
                                    Number(spotlightProduct.discount) || 0,
                                    0
                                  ),
                                  100
                                ) /
                                  100)
                          ).toLocaleString("en-IN")}
                        </p>
                        {Number(spotlightProduct.discount) > 0 && (
                          <p className="tabular-nums text-xs text-slate-400 line-through">
                            ₹
                            {Math.round(
                              Number(spotlightProduct.price) || 0
                            ).toLocaleString("en-IN")}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                ) : loading ? (
                  <div className="animate-pulse space-y-5">
                    <div className="flex items-center justify-between">
                      <div className="h-6 w-28 rounded-full bg-slate-200" />
                      <div className="h-6 w-20 rounded-full bg-slate-200" />
                    </div>
                    <div className="aspect-[4/3] rounded-2xl bg-white/80" />
                    <div className="h-16 rounded-2xl bg-white/80" />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] flex-col items-center justify-center rounded-2xl bg-white p-6 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-indigo-600">
                      <FiShoppingBag size={26} />
                    </div>
                    <p className="mt-4 text-sm font-bold text-slate-900">
                      ShopEase Collection
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Explore curated products across all departments.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. VALUE PROPOSITION STRIP */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 lg:gap-4">
          {[
            {
              icon: FiTruck,
              title: "Free Express Shipping",
              desc: "Complimentary on ₹999+",
            },
            {
              icon: FiShield,
              title: "OTP & SSL Secured",
              desc: "Protected accounts & orders",
            },
            {
              icon: FiCheckCircle,
              title: "Quality Verified",
              desc: "Authentic curated inventory",
            },
            {
              icon: FiHeadphones,
              title: "Dedicated Support",
              desc: "Friendly care when you need it",
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="flex flex-col items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 transition hover:border-slate-300 sm:flex-row sm:items-center sm:gap-3.5 sm:p-4"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-indigo-700 sm:h-10 sm:w-10">
                <Icon size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-bold leading-snug text-slate-900 sm:truncate sm:text-sm">
                  {title}
                </h3>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500 sm:mt-0 sm:truncate sm:text-xs">
                  {desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. CATEGORIES SECTION */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8">
          <div className="mb-5 flex flex-col justify-between gap-2 sm:mb-6 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
                Departments
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Shop by Category
              </h2>
            </div>
            <Link
              to="/categories"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Browse All Categories <FiArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-6">
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="group flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white p-3 text-center transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-slate-900/5 sm:p-4"
              >
                <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[#F6F7FA]">
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={cat.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <FiGrid size={26} className="text-slate-400" />
                  )}
                </div>
                <span className="mt-3 line-clamp-1 text-sm font-bold text-slate-900 group-hover:text-indigo-700">
                  {cat.name}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-400">
                  Explore →
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. CURATED PRODUCT COLLECTIONS (FEATURED / TRENDING / NEW ARRIVALS / BEST SELLERS) */}
      <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
              Curated Storefront
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Discover Our Catalog
            </h2>
          </div>

          {/* Collection Filter Tabs */}
          <div className="no-scrollbar flex max-w-full flex-nowrap gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-1.5 sm:flex-wrap sm:overflow-visible">
            {COLLECTION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                  activeTab === tab.id
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Loader />
        ) : activeCollectionProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {activeCollectionProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            <div className="mt-8 text-center">
              <Link
                to={`/products?collection=${activeTab}`}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-7 py-3 text-sm font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
              >
                View All {COLLECTION_TABS.find((t) => t.id === activeTab)?.label}
                <FiArrowRight size={15} />
              </Link>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No products available yet.
          </div>
        )}
      </section>

      {/* 5. SPECIAL OFFERS & PROMO BENTO */}
      <HomePromoGrid
        products={enrichedProducts}
        deals={deals}
        loading={loading}
      />

      {/* 6. BEST SELLERS SPOTLIGHT ROW (when catalog has enough items) */}
      {!loading && collections["best-sellers"].length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
                <FiTrendingUp size={12} /> Customer Favorites
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Top Rated &amp; Best Sellers
              </h2>
            </div>
            <Link
              to="/products?collection=best-sellers"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              See All →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {collections["best-sellers"].slice(0, 4).map((product) => (
              <ProductCard key={`bs-${product.id}`} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 7. EDITORIAL PROMO BANNER */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-slate-950 px-5 py-9 text-white sm:px-12 sm:py-12 lg:px-16 lg:py-16">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-indigo-600/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-violet-600/20 blur-3xl" />

          <div className="relative z-10 flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center lg:gap-8">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                <FiAward size={12} /> The ShopEase Standard
              </span>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
                Elevate your daily routine.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:mt-4 sm:text-base">
                Every product in our catalog is vetted for value, durability,
                and everyday delight. Enjoy effortless returns and instant digital
                receipts on every order.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
              <Link
                to="/products"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-slate-100 sm:w-auto"
              >
                Shop All Products <FiArrowRight size={16} />
              </Link>
              <Link
                to="/about"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
              >
                Our Story
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. CUSTOMER TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 lg:px-8">
        <div className="mb-6 text-center sm:mb-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
            Community Reviews
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Trusted by Shoppers Across India
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((item) => (
            <article
              key={item.name}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6"
            >
              <div>
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: item.rating }).map((_, idx) => (
                    <FiStar key={idx} size={15} className="fill-amber-400" />
                  ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  “{item.quote}”
                </p>
              </div>
              <div className="mt-6 border-t border-slate-100 pt-4">
                <p className="text-sm font-bold text-slate-900">{item.name}</p>
                <p className="text-xs text-slate-400">{item.role}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
