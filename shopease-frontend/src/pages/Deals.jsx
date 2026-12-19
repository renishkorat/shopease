import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiClock, FiTag, FiZap } from "react-icons/fi";

import { cachedGet } from "../services/api";
import ProductCard from "../components/ProductCard";
import Loader from "../components/Loader";
import dealsBanner from "../assets/Deals.png";
import { normalizeDeal, normalizeProduct } from "../utils/normalizers";

export default function Deals() {
  const [deals, setDeals] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const fetchDeals = async (forceRefresh = false) => {
      try {
        const [dealRes, productRes] = await Promise.all([
          cachedGet("/deals", {}, { ttl: 30000, force: forceRefresh }),
          cachedGet("/products", { params: { limit: 100 } }, { ttl: 60000 }),
        ]);

        if (cancelled) return;

        const rawDeals = Array.isArray(dealRes.data)
          ? dealRes.data
          : dealRes.data?.deals;
        const rawProducts = Array.isArray(productRes.data)
          ? productRes.data
          : productRes.data?.products;

        if (!Array.isArray(rawDeals) || !Array.isArray(rawProducts)) {
          throw new Error("The API returned invalid deal or product data");
        }

        setDeals(rawDeals.map(normalizeDeal));
        setProducts(rawProducts.map(normalizeProduct));
        setError("");
      } catch (err) {
        if (cancelled) return;
        console.error("Unable to load deals:", err);
        setError("Unable to load deals. Please try again.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchDeals(false);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchDeals(true);
      }
    }, 60000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const today = new Date().toISOString().slice(0, 10);

  const activeDeals = useMemo(() => {
    return deals
      .filter(
        (deal) =>
          deal.active === true &&
          (!deal.startDate || deal.startDate <= today) &&
          (!deal.endDate || deal.endDate >= today)
      )
      .map((deal) => {
        const product =
          products.find((item) => String(item.id) === String(deal.productId)) ||
          deal.productData;

        if (!product) return null;

        return {
          ...product,
          discount: Number(deal.discount),
        };
      })
      .filter(Boolean);
  }, [deals, products, today]);

  if (loading) return <Loader label="Loading active flash deals..." />;

  return (
    <main className="min-h-screen bg-[#F8F9FC]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-slate-950 text-white shadow-xl">
          <img
            src={dealsBanner}
            alt="ShopEase Flash Deals"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-indigo-950/60" />

          <div className="relative z-10 flex flex-col justify-between gap-5 px-5 py-8 sm:gap-6 sm:px-10 sm:py-14 lg:flex-row lg:items-end lg:px-14">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-rose-300 backdrop-blur-sm sm:px-3.5 sm:py-1.5 sm:text-[11px]">
                <FiZap size={12} /> Limited Time Offers
              </span>

              <h1 className="mt-3 text-2xl font-extrabold leading-tight tracking-tight sm:mt-4 sm:text-4xl lg:text-5xl">
                Flash Deals &amp; Special Markdowns
              </h1>

              <p className="mt-2.5 text-xs leading-relaxed text-slate-300 sm:mt-3 sm:text-base">
                Handpicked products with exclusive temporary price drops. Grab
                your favorites before the timer runs out.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-md sm:px-5 sm:py-3.5 lg:self-auto">
              <FiTag className="text-rose-400" size={22} />
              <div>
                <p className="tabular-nums text-2xl font-extrabold text-white">
                  {activeDeals.length}
                </p>
                <p className="text-xs text-slate-300">Active Offers</p>
              </div>
            </div>
          </div>
        </section>

        {/* Section Header */}
        <div className="mt-8">
          <h2 className="text-2xl font-extrabold text-slate-900">
            Today’s Deals
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Live pricing synced directly with our store promotions.
          </p>
        </div>

        {/* Deals Grid */}
        <div className="mt-6">
          {error ? (
            <div className="rounded-3xl border border-rose-200 bg-white p-12 text-center">
              <h3 className="text-lg font-bold text-slate-900">
                Deals Unavailable
              </h3>
              <p className="mt-2 text-sm text-slate-500">{error}</p>
            </div>
          ) : activeDeals.length === 0 ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-10 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FiClock size={26} />
              </div>
              <h3 className="mt-4 text-xl font-bold text-slate-900">
                No Active Deals Right Now
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-slate-500">
                Check back soon for new markdowns, or explore our full catalog.
              </p>
              <Link
                to="/products"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Explore Products <FiArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {activeDeals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
