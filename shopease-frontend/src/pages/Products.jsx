import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FiChevronLeft,
  FiChevronRight,
  FiFilter,
  FiGrid,
  FiList,
  FiRefreshCw,
  FiSearch,
  FiSliders,
  FiStar,
  FiX,
} from "react-icons/fi";

import { cachedGet } from "../services/api";
import ProductCard from "../components/ProductCard";
import Loader from "../components/Loader";
import { normalizeDeal, normalizeProduct } from "../utils/normalizers";

const PRODUCTS_PER_PAGE = 12;

const PRICE_OPTIONS = [
  { label: "All Prices", value: "" },
  { label: "Under ₹1,000", value: "under1000" },
  { label: "₹1,000 – ₹5,000", value: "1000-5000" },
  { label: "₹5,000 – ₹10,000", value: "5000-10000" },
  { label: "₹10,000 – ₹20,000", value: "10000-20000" },
  { label: "Above ₹20,000", value: "above20000" },
];

const COLLECTION_OPTIONS = [
  { label: "All Products", value: "" },
  { label: "Featured", value: "featured" },
  { label: "Trending", value: "trending" },
  { label: "New Arrivals", value: "new-arrivals" },
  { label: "Best Sellers", value: "best-sellers" },
];

function FilterPanel({
  categories,
  selectedCategory,
  onSelectCategory,
  selectedCollection,
  onSelectCollection,
  priceRange,
  onSelectPriceRange,
  inStockOnly,
  onToggleInStock,
  minRating,
  onSelectMinRating,
  onClearFilters,
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <FiSliders size={17} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Refine Catalog</h2>
            <p className="text-[11px] text-slate-400">Filter by preferences</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClearFilters}
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
        >
          Reset
        </button>
      </div>

      {/* Collection */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Collections
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {COLLECTION_OPTIONS.map((col) => (
            <button
              key={col.value || "all"}
              type="button"
              onClick={() => onSelectCollection(col.value)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                selectedCollection === col.value
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900"
              }`}
            >
              {col.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      {categories.length > 0 && (
        <div>
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            Categories
          </h3>
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600 hover:text-slate-900">
              <input
                type="radio"
                name="category"
                checked={selectedCategory === ""}
                onChange={() => onSelectCategory("")}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>All Categories</span>
            </label>
            {categories.map((cat) => (
              <label
                key={cat}
                className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600 hover:text-slate-900"
              >
                <input
                  type="radio"
                  name="category"
                  checked={selectedCategory.toLowerCase() === cat.toLowerCase()}
                  onChange={() => onSelectCategory(cat)}
                  className="h-4 w-4 accent-indigo-600"
                />
                <span className="truncate">{cat}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Price */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Price Range
        </h3>
        <div className="space-y-2">
          {PRICE_OPTIONS.map((opt) => (
            <label
              key={opt.value || "all-price"}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600 hover:text-slate-900"
            >
              <input
                type="radio"
                name="price"
                value={opt.value}
                checked={priceRange === opt.value}
                onChange={(e) => onSelectPriceRange(e.target.value)}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Rating */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Minimum Rating
        </h3>
        <div className="flex gap-2">
          {[0, 4, 3].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onSelectMinRating(r)}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-semibold transition ${
                minRating === r
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              {r === 0 ? (
                "Any"
              ) : (
                <>
                  {r} <FiStar size={11} className="fill-amber-400 text-amber-400" />+
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
        <span className="text-xs font-semibold text-slate-700">
          In Stock Only
        </span>
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => onToggleInStock(e.target.checked)}
          className="h-4 w-4 rounded accent-indigo-600"
        />
      </label>

      <button
        type="button"
        onClick={onClearFilters}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
      >
        <FiRefreshCw size={13} />
        Clear All Filters
      </button>
    </div>
  );
}

export default function Products() {
  const [products, setProducts] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";
  const selectedCategory = searchParams.get("category") || "";
  const maxPriceParam = Number(searchParams.get("maxPrice")) || 0;
  const selectedCollection = searchParams.get("collection") || "";

  const [priceRange, setPriceRange] = useState("");
  const [sort, setSort] = useState("default");
  const [layout, setLayout] = useState("grid");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Lock body scroll & close mobile filters on Escape
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMobileFiltersOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileFiltersOpen]);

  useEffect(() => {
    let isMounted = true;

    const fetchProducts = async () => {
      try {
        setLoading(true);
        const [productRes, dealRes] = await Promise.all([
          cachedGet("/products", { params: { limit: 100 } }, { ttl: 30000 }),
          cachedGet("/deals", {}, { ttl: 30000 }).catch(() => ({
            data: { deals: [] },
          })),
        ]);

        const productsData = Array.isArray(productRes.data)
          ? productRes.data
          : productRes.data?.products;

        const dealsData = Array.isArray(dealRes.data)
          ? dealRes.data
          : dealRes.data?.deals || [];

        if (!Array.isArray(productsData)) {
          throw new Error("Invalid product data from backend");
        }

        if (isMounted) {
          setProducts(productsData.map(normalizeProduct));
          setDeals(dealsData.map(normalizeDeal));
          setError("");
        }
      } catch (err) {
        console.error("Products loading error:", err);
        if (isMounted) {
          setError("Products could not be loaded. Please try again.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProducts();
    return () => {
      isMounted = false;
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

  const categories = useMemo(() => {
    const unique = new Set();
    enrichedProducts.forEach((p) => {
      if (p.category) unique.add(p.category);
    });
    return [...unique];
  }, [enrichedProducts]);

  const updateQueryParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, String(value));
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const normalizedCategory = selectedCategory.trim().toLowerCase();
    const calcEffectivePrice = (p) => {
      const pPrice = Number(p?.price) || 0;
      const pDiscount = Math.min(Math.max(Number(p?.discount) || 0, 0), 100);
      return Math.round(pPrice * (1 - pDiscount / 100));
    };

    const hasFeaturedProducts = enrichedProducts.some((p) => Boolean(p.isFeatured));
    const hasTrendingProducts = enrichedProducts.some(
      (p) => Number(p.discount) > 0 || Number(p.rating) >= 4
    );

    const result = enrichedProducts.filter((product) => {
      const title = String(product.title || "").toLowerCase();
      const category = String(product.category || "").toLowerCase();
      const brand = String(product.brand || "").toLowerCase();
      const description = String(product.description || "").toLowerCase();
      const effectivePrice = calcEffectivePrice(product);
      const stock = Number(product.stock) || 0;
      const rating = Number(product.rating) || 0;

      const matchSearch =
        !normalizedSearch ||
        title.includes(normalizedSearch) ||
        category.includes(normalizedSearch) ||
        brand.includes(normalizedSearch) ||
        description.includes(normalizedSearch);

      const matchCategory =
        !normalizedCategory || category === normalizedCategory;

      let matchCollection = true;
      if (selectedCollection === "featured" && hasFeaturedProducts) {
        matchCollection = Boolean(product.isFeatured);
      } else if (selectedCollection === "trending" && hasTrendingProducts) {
        matchCollection = Number(product.discount) > 0 || rating >= 4;
      }

      let matchPrice = true;
      if (priceRange === "under1000") matchPrice = effectivePrice < 1000;
      else if (priceRange === "1000-5000")
        matchPrice = effectivePrice >= 1000 && effectivePrice <= 5000;
      else if (priceRange === "5000-10000")
        matchPrice = effectivePrice > 5000 && effectivePrice <= 10000;
      else if (priceRange === "10000-20000")
        matchPrice = effectivePrice > 10000 && effectivePrice <= 20000;
      else if (priceRange === "above20000") matchPrice = effectivePrice > 20000;

      const matchMaxPrice =
        !(maxPriceParam > 0) || effectivePrice <= maxPriceParam;

      const matchStock = !inStockOnly || stock > 0;
      const matchRating = minRating <= 0 || rating >= minRating;

      return (
        matchSearch &&
        matchCategory &&
        matchCollection &&
        matchPrice &&
        matchMaxPrice &&
        matchStock &&
        matchRating
      );
    });

    const activeSort =
      sort !== "default"
        ? sort
        : selectedCollection === "new-arrivals"
          ? "newest"
          : selectedCollection === "best-sellers"
            ? "rating"
            : selectedCollection === "trending"
              ? "discount"
              : "default";

    if (activeSort === "low") {
      result.sort((a, b) => calcEffectivePrice(a) - calcEffectivePrice(b));
    } else if (activeSort === "high") {
      result.sort((a, b) => calcEffectivePrice(b) - calcEffectivePrice(a));
    } else if (activeSort === "rating") {
      result.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    } else if (activeSort === "discount") {
      result.sort(
        (a, b) => (Number(b.discount) || 0) - (Number(a.discount) || 0)
      );
    } else if (activeSort === "newest") {
      result.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      );
    }

    return result;
  }, [
    enrichedProducts,
    search,
    selectedCategory,
    selectedCollection,
    priceRange,
    maxPriceParam,
    inStockOnly,
    minRating,
    sort,
  ]);

  const clearFilters = () => {
    setPriceRange("");
    setSort("default");
    setInStockOnly(false);
    setMinRating(0);
    if (searchParams.toString()) {
      setSearchParams({}, { replace: true });
    }
  };

  const productsSectionRef = useRef(null);
  const filterKey = `${search}|${selectedCategory}|${selectedCollection}|${priceRange}|${maxPriceParam}|${inStockOnly}|${minRating}|${sort}`;
  const [pageState, setPageState] = useState({ page: 1, filterKey });

  const activePage = pageState.filterKey === filterKey ? pageState.page : 1;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / PRODUCTS_PER_PAGE)
  );
  const safePage = Math.min(activePage, totalPages);
  const startIndex = (safePage - 1) * PRODUCTS_PER_PAGE;
  const paginatedProducts = filteredProducts.slice(
    startIndex,
    startIndex + PRODUCTS_PER_PAGE
  );

  const goToPage = (page) => {
    const nextPage = Math.min(Math.max(1, page), totalPages);
    setPageState({ page: nextPage, filterKey });
    productsSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  if (loading) return <Loader label="Loading ShopEase catalog..." />;

  const activeCollectionLabel = COLLECTION_OPTIONS.find(
    (c) => c.value === selectedCollection
  )?.label;

  return (
    <div className="min-h-screen bg-[#F8F9FC]">
      {/* Page Header */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-6 sm:flex-row sm:items-end sm:px-6 sm:py-8 lg:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
              ShopEase Catalog
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {selectedCategory || activeCollectionLabel || "All Products"}
            </h1>
            <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">
              Explore curated products with transparent pricing and verified quality.
            </p>
          </div>

          <div className="flex w-full items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 focus-within:border-indigo-400 focus-within:bg-white sm:w-72 sm:max-w-xs">
            <FiSearch className="shrink-0 text-slate-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => updateQueryParam("search", e.target.value.trimStart())}
              placeholder="Filter products..."
              aria-label="Filter products by keyword"
              className="min-w-0 flex-1 bg-transparent px-2.5 text-base text-slate-800 placeholder:text-slate-400 outline-none sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => updateQueryParam("search", "")}
                aria-label="Clear search"
                className="text-slate-400 hover:text-slate-700"
              >
                <FiX size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)]">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 rounded-2xl border border-slate-200/80 bg-white p-5">
              <FilterPanel
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={(v) => updateQueryParam("category", v)}
                selectedCollection={selectedCollection}
                onSelectCollection={(v) => updateQueryParam("collection", v)}
                priceRange={priceRange}
                onSelectPriceRange={setPriceRange}
                inStockOnly={inStockOnly}
                onToggleInStock={setInStockOnly}
                minRating={minRating}
                onSelectMinRating={setMinRating}
                onClearFilters={clearFilters}
              />
            </div>
          </aside>

          {/* Product Grid Column */}
          <section ref={productsSectionRef} className="min-w-0 scroll-mt-32 lg:scroll-mt-28">
            {/* Toolbar */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 sm:text-sm">
                <span>
                  {filteredProducts.length > 0 ? (
                    <>
                      Showing{" "}
                      <strong className="tabular-nums text-slate-900">
                        {startIndex + 1}–
                        {Math.min(
                          startIndex + PRODUCTS_PER_PAGE,
                          filteredProducts.length
                        )}
                      </strong>{" "}
                      of{" "}
                      <strong className="tabular-nums text-slate-900">
                        {filteredProducts.length}
                      </strong>
                    </>
                  ) : (
                    "0 products"
                  )}
                </span>

                {selectedCategory && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                    {selectedCategory}
                    <button
                      type="button"
                      onClick={() => updateQueryParam("category", "")}
                      aria-label="Clear category filter"
                    >
                      <FiX size={13} />
                    </button>
                  </span>
                )}

                {selectedCollection && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {activeCollectionLabel}
                    <button
                      type="button"
                      onClick={() => updateQueryParam("collection", "")}
                      aria-label="Clear collection filter"
                    >
                      <FiX size={13} />
                    </button>
                  </span>
                )}

                {maxPriceParam > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                    Under ₹{maxPriceParam}
                    <button
                      type="button"
                      onClick={() => updateQueryParam("maxPrice", "")}
                      aria-label="Clear max price filter"
                    >
                      <FiX size={13} />
                    </button>
                  </span>
                )}
              </div>

              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 lg:hidden"
                >
                  <FiFilter size={14} /> Filters
                </button>

                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort products"
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-base font-semibold text-slate-700 outline-none focus:border-indigo-400 sm:flex-none sm:px-3 sm:text-sm"
                >
                  <option value="default">Featured Sort</option>
                  <option value="newest">Newest First</option>
                  <option value="low">Price: Low to High</option>
                  <option value="high">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                  <option value="discount">Biggest Discount</option>
                </select>

                <div className="flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setLayout("grid")}
                    aria-label="Grid view"
                    className={`rounded-lg p-1.5 transition ${
                      layout === "grid"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <FiGrid size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout("list")}
                    aria-label="List view"
                    className={`rounded-lg p-1.5 transition ${
                      layout === "list"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    <FiList size={16} />
                  </button>
                </div>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FiSearch size={24} />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  No matching products
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                  Try adjusting your filters or clearing the current search query.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 rounded-full bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <>
                <div
                  className={
                    layout === "list"
                      ? "grid grid-cols-1 gap-3.5 sm:gap-4"
                      : "grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3 2xl:grid-cols-4"
                  }
                >
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      layout={layout}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 sm:flex-row">
                    <p className="text-xs font-medium text-slate-500 sm:text-sm">
                      Page{" "}
                      <span className="tabular-nums font-bold text-slate-900">
                        {safePage}
                      </span>{" "}
                      of{" "}
                      <span className="tabular-nums font-bold text-slate-900">
                        {totalPages}
                      </span>
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => goToPage(safePage - 1)}
                        disabled={safePage === 1}
                        aria-label="Previous page"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                      >
                        <FiChevronLeft size={17} />
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (page) => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => goToPage(page)}
                            className={`tabular-nums flex h-9 min-w-9 items-center justify-center rounded-xl px-3 text-xs font-bold transition ${
                              safePage === page
                                ? "bg-slate-900 text-white"
                                : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {page}
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => goToPage(safePage + 1)}
                        disabled={safePage === totalPages}
                        aria-label="Next page"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                      >
                        <FiChevronRight size={17} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[100] lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="absolute right-0 top-0 flex h-dvh w-[min(90vw,360px)] flex-col bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <FiX size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <FilterPanel
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={(v) => updateQueryParam("category", v)}
                selectedCollection={selectedCollection}
                onSelectCollection={(v) => updateQueryParam("collection", v)}
                priceRange={priceRange}
                onSelectPriceRange={setPriceRange}
                inStockOnly={inStockOnly}
                onToggleInStock={setInStockOnly}
                minRating={minRating}
                onSelectMinRating={setMinRating}
                onClearFilters={clearFilters}
              />
            </div>

            <div className="shrink-0 border-t border-slate-100 bg-white px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white"
              >
                Show {filteredProducts.length} Products
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="fixed bottom-5 left-1/2 z-[110] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border border-rose-200 bg-white p-4 text-center text-sm font-medium text-rose-600 shadow-xl">
          {error}
        </div>
      )}
    </div>
  );
}
