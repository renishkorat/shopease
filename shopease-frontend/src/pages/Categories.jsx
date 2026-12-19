import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowRight,
  FiGrid,
  FiRefreshCw,
  FiSearch,
} from "react-icons/fi";

import { cachedGet } from "../services/api";
import Loader from "../components/Loader";
import { normalizeCategory } from "../utils/normalizers";

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterText, setFilterText] = useState("");
  const [imageErrors, setImageErrors] = useState({});

  const fetchCategories = useCallback(async () => {
    try {
      const res = await cachedGet("/categories", {}, { ttl: 60000, force: true });
      const rawCategories = Array.isArray(res.data)
        ? res.data
        : res.data?.categories;

      if (!Array.isArray(rawCategories)) {
        throw new Error("Invalid category data");
      }

      setCategories(rawCategories.map(normalizeCategory));
      setError("");
    } catch (err) {
      console.error("Categories loading error:", err);
      setError("We couldn't load categories. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadCategories = async () => {
      try {
        const res = await cachedGet("/categories", {}, { ttl: 60000 });
        const rawCategories = Array.isArray(res.data)
          ? res.data
          : res.data?.categories;

        if (!Array.isArray(rawCategories)) {
          throw new Error("Invalid category data");
        }

        if (!cancelled) {
          setCategories(rawCategories.map(normalizeCategory));
          setError("");
        }
      } catch (err) {
        console.error("Categories loading error:", err);
        if (!cancelled) {
          setError("We couldn't load categories. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadCategories();

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCategories = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q)
    );
  }, [categories, filterText]);

  if (loading) return <Loader label="Loading departments..." />;

  return (
    <main className="min-h-screen bg-[#F8F9FC]">
      {/* Header */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-4 py-7 sm:flex-row sm:items-end sm:gap-6 sm:px-6 sm:py-10 lg:px-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              <FiGrid size={12} /> Departments
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Shop by Category
            </h1>
            <p className="mt-1.5 max-w-xl text-xs text-slate-500 sm:mt-2 sm:text-base">
              Browse curated departments and jump directly to the products you need.
            </p>
          </div>

          <div className="flex w-full items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 focus-within:border-indigo-400 focus-within:bg-white sm:w-72 sm:max-w-xs">
            <FiSearch className="shrink-0 text-slate-400" size={16} />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Find a category..."
              aria-label="Filter categories"
              className="min-w-0 flex-1 bg-transparent px-2.5 text-base text-slate-800 placeholder:text-slate-400 outline-none sm:text-sm"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {error ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
              <FiAlertCircle size={26} />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              Categories Unavailable
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-500">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                fetchCategories();
              }}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <FiRefreshCw size={14} /> Try Again
            </button>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <FiGrid size={26} />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              No Categories Found
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-500">
              Try a different keyword or browse our entire product catalog.
            </p>
            <Link
              to="/products"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Explore All Products <FiArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCategories.map((category) => (
              <Link
                key={category.id}
                to={`/products?category=${encodeURIComponent(category.name)}`}
                className="group relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:rounded-3xl"
              >
                {category.image && !imageErrors[category.id] ? (
                  <img
                    src={category.image}
                    alt={category.name}
                    loading="lazy"
                    onError={() =>
                      setImageErrors((prev) => ({
                        ...prev,
                        [category.id]: true,
                      }))
                    }
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-indigo-950">
                    <FiGrid className="h-10 w-10 text-white/25 sm:h-14 sm:w-14" />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

                <div className="relative z-10 flex items-end justify-between gap-2 p-3.5 sm:gap-3 sm:p-5">
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-extrabold leading-tight text-white sm:text-xl">
                      {category.name}
                    </h3>
                    {category.description && (
                      <p className="mt-1 hidden line-clamp-1 text-xs text-slate-200/80 sm:block">
                        {category.description}
                      </p>
                    )}
                  </div>

                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition group-hover:bg-white group-hover:text-slate-950 sm:h-10 sm:w-10">
                    <FiArrowRight size={15} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
