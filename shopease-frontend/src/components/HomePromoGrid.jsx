import { Link } from "react-router-dom";
import { FiArrowRight, FiShoppingBag, FiTag, FiZap } from "react-icons/fi";

const BUDGET_TIERS = [
  {
    maxPrice: 399,
    eyebrow: "Everyday Essentials",
    title: "Under ₹399",
    subtitle: "Smart daily picks & accessories",
    accent: "from-slate-900 to-slate-800",
    link: "/products?maxPrice=399",
  },
  {
    maxPrice: 599,
    eyebrow: "Style & Wardrobe",
    title: "Under ₹599",
    subtitle: "Curated fashion & lifestyle",
    accent: "from-indigo-900 to-indigo-800",
    link: "/products?maxPrice=599",
  },
  {
    maxPrice: 999,
    eyebrow: "Value Favorites",
    title: "Under ₹999",
    subtitle: "Top-rated gifts & gadgets",
    accent: "from-emerald-900 to-teal-900",
    link: "/products?maxPrice=999",
  },
  {
    maxPrice: 0,
    eyebrow: "Limited Time",
    title: "Up to 50% OFF",
    subtitle: "Flash deals & seasonal markdowns",
    accent: "from-rose-900 to-rose-800",
    link: "/deals",
  },
];

export default function HomePromoGrid({ products = [], deals = [], loading = false }) {
  if (loading) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white sm:h-44"
            />
          ))}
        </div>
      </section>
    );
  }

  const topDiscountProducts = [...products]
    .filter((p) => Number(p.discount) > 0)
    .sort((a, b) => Number(b.discount) - Number(a.discount))
    .slice(0, 4);

  const activeDealProducts = deals
    .filter((d) => d?.active && (d.productData || products.some((p) => String(p.id) === String(d.productId))))
    .slice(0, 3)
    .map((d) => {
      const matched =
        products.find((p) => String(p.id) === String(d.productId)) ||
        d.productData;
      return matched
        ? {
            ...matched,
            discount: Number(d.discount) || Number(matched.discount) || 0,
          }
        : null;
    })
    .filter(Boolean);

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">
            Special Offers
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Curated Value Edits
          </h2>
        </div>
        <Link
          to="/deals"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition hover:text-indigo-700"
        >
          View All Offers <FiArrowRight size={15} />
        </Link>
      </div>

      {/* 4 Editorial Offer Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {BUDGET_TIERS.map((tier) => (
          <Link
            key={tier.title}
            to={tier.link}
            className={`group relative flex min-h-[150px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br sm:min-h-[188px] ${tier.accent} p-4 text-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-6`}
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/5 transition-transform duration-500 group-hover:scale-125" />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90 sm:px-2.5 sm:py-1 sm:text-[10px]">
                <FiTag size={10} />
                <span className="truncate">{tier.eyebrow}</span>
              </span>
              <h3 className="mt-3 text-lg font-extrabold tracking-tight sm:mt-4 sm:text-2xl">
                {tier.title}
              </h3>
              <p className="mt-1 line-clamp-2 text-[11px] text-white/75 sm:text-sm">
                {tier.subtitle}
              </p>
            </div>

            <div className="relative z-10 mt-4 flex items-center gap-1 text-[11px] font-semibold text-white/90 transition group-hover:text-white sm:mt-6 sm:gap-1.5 sm:text-xs">
              <span>Explore edit</span>
              <FiArrowRight
                size={13}
                className="transition-transform group-hover:translate-x-1"
              />
            </div>
          </Link>
        ))}
      </div>

      {/* Deal & Top-Markdown Highlight Bento */}
      {(topDiscountProducts.length > 0 || activeDealProducts.length > 0) && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:mt-6 sm:gap-5 lg:grid-cols-12">
          {/* Active Flash Deals Showcase */}
          <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-600">
                  <FiZap size={12} /> Flash Deals
                </span>
                <Link
                  to="/deals"
                  className="text-xs font-semibold text-slate-600 transition hover:text-indigo-700"
                >
                  All Deals →
                </Link>
              </div>
              <h3 className="mt-3 text-xl font-bold text-slate-900">
                Limited-Time Markdowns
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Hand-picked products with special deal pricing while stock lasts.
              </p>
            </div>

            <div className="mt-5 space-y-3">
              {(activeDealProducts.length > 0
                ? activeDealProducts
                : topDiscountProducts.slice(0, 3)
              ).map((item) => {
                const itemPrice = Number(item?.price) || 0;
                const itemDiscount = Math.min(
                  Math.max(Number(item?.discount) || 0, 0),
                  100
                );
                const eff = Math.round(itemPrice * (1 - itemDiscount / 100));
                return (
                  <Link
                    key={item.id}
                    to={`/product/${item.id}`}
                    className="group flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-2.5 transition hover:border-indigo-200 hover:bg-indigo-50/30"
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <FiShoppingBag className="text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                        {item.title}
                      </p>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="tabular-nums text-sm font-bold text-slate-900">
                          ₹{eff.toLocaleString("en-IN")}
                        </span>
                        <span className="tabular-nums text-xs text-slate-400 line-through">
                          ₹{Math.round(itemPrice).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </div>
                    {Number(item.discount) > 0 && (
                      <span className="shrink-0 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white">
                        -{Math.round(Number(item.discount))}%
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Best Savings Grid */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                  Best Value
                </p>
                <h3 className="mt-0.5 text-xl font-bold text-slate-900">
                  Top Price Drops
                </h3>
              </div>
              <Link
                to="/products"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Shop All →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3.5">
              {topDiscountProducts.map((item) => {
                const itemPrice = Number(item?.price) || 0;
                const itemDiscount = Math.min(
                  Math.max(Number(item?.discount) || 0, 0),
                  100
                );
                const eff = Math.round(itemPrice * (1 - itemDiscount / 100));
                return (
                  <Link
                    key={item.id}
                    to={`/product/${item.id}`}
                    className="group flex flex-col rounded-2xl border border-slate-100 bg-[#F8F9FC] p-3 transition hover:border-indigo-200 hover:bg-white hover:shadow-md"
                  >
                    <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <FiShoppingBag className="text-slate-300" size={24} />
                      )}
                      {Number(item.discount) > 0 && (
                        <span className="absolute left-1.5 top-1.5 rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          -{Math.round(Number(item.discount))}%
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 line-clamp-1 text-xs font-semibold text-slate-800 group-hover:text-indigo-700">
                      {item.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-baseline gap-1 sm:gap-1.5">
                      <span className="tabular-nums text-sm font-extrabold text-slate-900">
                        ₹{eff.toLocaleString("en-IN")}
                      </span>
                      <span className="tabular-nums text-[11px] text-slate-400 line-through">
                        ₹{Math.round(itemPrice).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
