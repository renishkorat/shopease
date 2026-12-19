import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiChevronDown,
  FiChevronRight,
  FiGrid,
  FiHeart,
  FiHome,
  FiLogOut,
  FiMenu,
  FiPackage,
  FiSearch,
  FiShield,
  FiShoppingBag,
  FiShoppingCart,
  FiTag,
  FiTruck,
  FiUser,
   FiMail,
  FiX,
  FiZap,
} from "react-icons/fi";

import { cachedGet } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { useWishlist } from "../hooks/useWishlist";
import { normalizeCategory } from "../utils/normalizers";
import shopEaseLogo from "../assets/ShopEase.png";

const CURATED_COLLECTIONS = [
  {
    label: "Featured Picks",
    desc: "Hand-selected flagship items",
    to: "/products?collection=featured",
  },
  {
    label: "Trending Now",
    desc: "Most loved by shoppers",
    to: "/products?collection=trending",
  },
  {
    label: "New Arrivals",
    desc: "Fresh drops in stock",
    to: "/products?collection=new-arrivals",
  },
  {
    label: "Best Sellers",
    desc: "Top rated essentials",
    to: "/products?collection=best-sellers",
  },
  {
    label: "Flash Deals",
    desc: "Limited-time savings",
    to: "/deals",
  },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const { wishlist } = useWishlist();

  const [menuOpen, setMenuOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");

  const megaTimeoutRef = useRef(null);
  const accountRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const urlSearch = new URLSearchParams(location.search).get("search") || "";
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);

  if (prevUrlSearch !== urlSearch) {
    setPrevUrlSearch(urlSearch);
    if (urlSearch !== search.trim()) {
      setSearch(urlSearch);
    }
  }

  // Load categories for the Mega Menu
  useEffect(() => {
    let cancelled = false;
    cachedGet("/categories", {}, { ttl: 60000 })
      .then((res) => {
        if (cancelled) return;
        const raw = Array.isArray(res.data)
          ? res.data
          : res.data?.categories || [];
        setCategories(raw.map(normalizeCategory));
      })
      .catch(() => {
        // Silently ignore in navbar; Categories page handles full error state
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Close menus on route change
  const [prevPath, setPrevPath] = useState(location.pathname + location.search);
  const currentFull = location.pathname + location.search;
  if (prevPath !== currentFull) {
    setPrevPath(currentFull);
    if (megaOpen) setMegaOpen(false);
    if (accountOpen) setAccountOpen(false);
    if (menuOpen) setMenuOpen(false);
  }

  // Outside click for account dropdown
  useEffect(() => {
    if (!accountOpen) return;
    const handleClick = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [accountOpen]);

  // Body scroll lock & escape for mobile drawer
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleSearchChange = (value) => {
    setSearch(value);
    if (location.pathname !== "/products") return;

    const searchValue = value.trim();
    const params = new URLSearchParams(location.search);
    if (searchValue) params.set("search", searchValue);
    else params.delete("search");

    navigate(
      {
        pathname: "/products",
        search: params.toString() ? `?${params.toString()}` : "",
      },
      { replace: true }
    );
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const searchValue = search.trim();
    const params =
      location.pathname === "/products"
        ? new URLSearchParams(location.search)
        : new URLSearchParams();

    if (searchValue) params.set("search", searchValue);
    else params.delete("search");

    navigate({
      pathname: "/products",
      search: params.toString() ? `?${params.toString()}` : "",
    });
  };

  const clearSearch = () => {
    setSearch("");
    if (location.pathname === "/products") {
      const params = new URLSearchParams(location.search);
      params.delete("search");
      navigate(
        {
          pathname: "/products",
          search: params.toString() ? `?${params.toString()}` : "",
        },
        { replace: true }
      );
    }
  };

  const handleLogout = () => {
    setMenuOpen(false);
    setAccountOpen(false);
    logout();
    navigate("/");
  };

  const openMega = () => {
    if (megaTimeoutRef.current) clearTimeout(megaTimeoutRef.current);
    setMegaOpen(true);
  };

  const closeMegaDelayed = () => {
    if (megaTimeoutRef.current) clearTimeout(megaTimeoutRef.current);
    megaTimeoutRef.current = setTimeout(() => setMegaOpen(false), 160);
  };

  const isActive = (path) =>
    path === "/"
      ? location.pathname === "/"
      : location.pathname.startsWith(path);

  const navLinkClass = (path) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors whitespace-nowrap ${
      isActive(path)
        ? "bg-indigo-50/90 text-indigo-700"
        : "text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-700"
    }`;

  return (
    <>
      {/* TOP ANNOUNCEMENT BAR */}
      {showAnnouncement && (
        <div className="relative bg-slate-950 text-slate-200 print:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 text-xs sm:gap-4 sm:px-6 sm:py-2 lg:px-8">
            <div className="hidden items-center gap-2 text-slate-400 md:flex">
              <FiTruck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Free Express Shipping on orders above ₹999</span>
            </div>

            <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 text-center font-medium sm:gap-2">
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300 sm:inline-flex">
                <FiZap className="h-3 w-3" />
                Live
              </span>
              <span className="truncate text-[11px] sm:text-xs">
                Up to 50% off seasonal top picks
              </span>
              <Link
                to="/deals"
                className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-semibold text-white underline decoration-indigo-400 underline-offset-4 transition hover:text-indigo-300 sm:gap-1 sm:text-xs"
              >
                Shop Deals
                <FiArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-4">
              <Link
                to="/contact"
                className="hidden text-slate-400 transition hover:text-white lg:inline"
              >
                Support
              </Link>
              <button
                type="button"
                onClick={() => setShowAnnouncement(false)}
                aria-label="Dismiss announcement"
                className="rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <FiX size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STICKY HEADER */}
      <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md print:hidden">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          {/* MAIN ROW */}
          <div className="flex h-14 items-center justify-between gap-2 sm:h-[70px] sm:gap-5">
            {/* LEFT: HAMBURGER + LOGO */}
            <div className="flex min-w-0 shrink items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 sm:h-10 sm:w-10 lg:hidden"
              >
                <FiMenu size={19} />
              </button>

              <Link to="/" className="flex min-w-0 shrink items-center gap-2.5">
                <img
                  src={shopEaseLogo}
                  alt="ShopEase"
                  className="h-7 w-auto max-w-[125px] object-contain sm:h-9 sm:max-w-none md:h-10"
                />
              </Link>
            </div>

            {/* DESKTOP SEARCH */}
            <form
              onSubmit={handleSearchSubmit}
              className="hidden max-w-xl flex-1 md:flex xl:max-w-2xl"
            >
              <div className="flex w-full items-center rounded-full border border-slate-200 bg-slate-50/90 pl-4 pr-1.5 transition-all focus-within:border-indigo-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-500/10">
                <FiSearch className="shrink-0 text-slate-400" size={17} />

                <input
                  value={search}
                  maxLength={100}
                  aria-label="Search products"
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search electronics, fashion, essentials..."
                  className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none"
                />

                {search && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="mr-1 rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  >
                    <FiX size={15} />
                  </button>
                )}

                <button
                  type="submit"
                  className="my-1 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  Search
                </button>
              </div>
            </form>

            {/* RIGHT ACTIONS */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
              {/* WISHLIST */}
              <Link
                to="/wishlist"
                aria-label="Wishlist"
                className="relative flex h-9 w-9 items-center justify-center gap-2 rounded-full text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700 sm:h-10 sm:w-auto sm:px-3"
              >
                <div className="relative">
                  <FiHeart size={19} />
                  {wishlist.length > 0 && (
                    <span className="tabular-nums absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                      {wishlist.length}
                    </span>
                  )}
                </div>
                <span className="hidden text-xs font-semibold xl:inline">
                  Wishlist
                </span>
              </Link>

              {/* CART */}
              <Link
                to="/cart"
                aria-label="Shopping cart"
                className="relative flex h-9 w-9 items-center justify-center gap-2 rounded-full text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700 sm:h-10 sm:w-auto sm:px-3"
              >
                <div className="relative">
                  <FiShoppingCart size={19} />
                  <span className="tabular-nums absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {cartCount}
                  </span>
                </div>
                <span className="hidden text-xs font-semibold xl:inline">
                  Bag
                </span>
              </Link>

              {/* USER ACCOUNT */}
              {user ? (
                <div ref={accountRef} className="relative ml-0.5 sm:ml-1">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((prev) => !prev)}
                    aria-expanded={accountOpen}
                    aria-label="Account menu"
                    className="flex items-center gap-2 rounded-full border border-slate-200 bg-white p-0.5 text-left transition hover:border-slate-300 hover:bg-slate-50 sm:py-1 sm:pl-1 sm:pr-3"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {(user.name || "U").trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="hidden max-w-[110px] lg:block">
                      <p className="truncate text-xs font-semibold text-slate-800">
                        {user.name || "Account"}
                      </p>
                    </div>
                    <FiChevronDown
                      size={14}
                      className={`hidden text-slate-400 transition-transform sm:block ${
                        accountOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {accountOpen && (
                    <div className="animate-modal absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
                      <div className="border-b border-slate-100 px-3 py-2.5">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {user.name || "My Account"}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {user.email}
                        </p>
                      </div>

                      <div className="py-1">
                        <Link
                          to="/profile"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                        >
                          <FiUser size={16} />
                          My Profile
                        </Link>
                        <Link
                          to="/orders"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                        >
                          <FiPackage size={16} />
                          Order History
                        </Link>
                        <Link
                          to="/wishlist"
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                        >
                          <FiHeart size={16} />
                          Saved Wishlist ({wishlist.length})
                        </Link>
                      </div>

                      <div className="border-t border-slate-100 pt-1">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"
                        >
                          <FiLogOut size={16} />
                          Sign Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="ml-0.5 flex items-center sm:ml-1">
                  <Link
                    to="/login"
                    aria-label="Sign In"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-slate-900 px-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 min-[400px]:px-3.5 sm:h-auto sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    <FiUser size={15} />
                    <span className="hidden whitespace-nowrap min-[400px]:inline">Sign In</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* MOBILE SEARCH */}
          <form onSubmit={handleSearchSubmit} className="pb-2.5 md:hidden">
            <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 pl-3.5 pr-1.5 focus-within:border-indigo-400 focus-within:bg-white">
              <FiSearch className="shrink-0 text-slate-400" size={16} />
              <input
                value={search}
                maxLength={100}
                aria-label="Search products"
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search products..."
                className="min-w-0 flex-1 bg-transparent px-2.5 py-2 text-base outline-none sm:text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="p-1 text-slate-400"
                >
                  <FiX size={15} />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search"
                className="my-1 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                Search
              </button>
            </div>
          </form>

          {/* DESKTOP SUB-NAV WITH MEGA MENU */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center justify-between border-t border-slate-100 py-2 lg:flex"
          >
            <div className="flex items-center gap-1">
              <Link to="/" className={navLinkClass("/")}>
                <FiHome size={15} />
                Home
              </Link>

              {/* MEGA MENU TRIGGER */}
              <div
                className="relative"
                onMouseEnter={openMega}
                onMouseLeave={closeMegaDelayed}
              >
                <button
                  type="button"
                  onClick={() => setMegaOpen((prev) => !prev)}
                  aria-expanded={megaOpen}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                    megaOpen || isActive("/categories")
                      ? "bg-indigo-50/90 text-indigo-700"
                      : "text-slate-600 hover:bg-indigo-50/70 hover:text-indigo-700"
                  }`}
                >
                  <FiGrid size={15} />
                  Categories
                  <FiChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${
                      megaOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* MEGA MENU DROPDOWN */}
                {megaOpen && (
                  <div
                    onMouseEnter={openMega}
                    onMouseLeave={closeMegaDelayed}
                    className="animate-fade-up absolute left-0 top-full z-50 mt-2 w-[680px] max-w-[90vw] rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl shadow-slate-900/10"
                  >
                    <div className="grid grid-cols-12 gap-6">
                      {/* Categories Column */}
                      <div className="col-span-7">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                            Shop by Category
                          </p>
                          <Link
                            to="/categories"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                          >
                            View All <FiArrowRight size={12} />
                          </Link>
                        </div>

                        {categories.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2">
                            {categories.slice(0, 8).map((cat) => (
                              <Link
                                key={cat.id}
                                to={`/products?category=${encodeURIComponent(cat.name)}`}
                                className="group flex items-center gap-3 rounded-xl border border-transparent p-2 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                              >
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                                  {cat.image ? (
                                    <img
                                      src={cat.image}
                                      alt={cat.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <FiShoppingBag
                                      size={16}
                                      className="text-slate-400"
                                    />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-slate-800 group-hover:text-indigo-700">
                                    {cat.name}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-400">
                                    Browse items
                                  </p>
                                </div>
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                            Explore our full catalog across all categories.
                          </p>
                        )}
                      </div>

                      {/* Curated Collections Column */}
                      <div className="col-span-5 border-l border-slate-100 pl-6">
                        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                          Curated Edits
                        </p>
                        <div className="space-y-1">
                          {CURATED_COLLECTIONS.map((col) => (
                            <Link
                              key={col.label}
                              to={col.to}
                              className="group flex items-center justify-between rounded-xl px-3 py-2 transition hover:bg-indigo-50/70"
                            >
                              <div>
                                <p className="text-sm font-semibold text-slate-800 group-hover:text-indigo-700">
                                  {col.label}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {col.desc}
                                </p>
                              </div>
                              <FiChevronRight
                                size={15}
                                className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-600"
                              />
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Link to="/products" className={navLinkClass("/products")}>
                <FiShoppingBag size={15} />
                Shop All
              </Link>

              <Link to="/deals" className={navLinkClass("/deals")}>
                <FiTag size={15} />
                Special Deals
              </Link>

              <Link to="/about" className={navLinkClass("/about")}>
                <FiUser size={15} />
                About
              </Link>

              <Link to="/contact" className={navLinkClass("/contact")}>
                 <FiMail size={15} />
                Contact
              </Link>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <FiShield className="h-3.5 w-3.5 text-emerald-600" />
              <span>Verified Quality &amp; Secure Checkout</span>
            </div>
          </nav>
        </div>
      </header>

      {/* MOBILE DRAWER OVERLAY */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-xs lg:hidden print:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* MOBILE DRAWER */}
      {menuOpen && (
        <aside className="fixed inset-y-0 left-0 z-[70] flex h-dvh w-[310px] max-w-[86vw] flex-col overflow-hidden bg-white shadow-2xl lg:hidden print:hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <img
              src={shopEaseLogo}
              alt="ShopEase"
              className="h-8 w-auto object-contain"
            />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
            >
              <FiX size={19} />
            </button>
          </div>

          {/* USER CARD */}
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-4">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                  {(user.name || "U").trim().charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {user.name || "ShopEase Member"}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {user.email}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Welcome to ShopEase
                  </p>
                  <p className="text-xs text-slate-500">
                    Sign in for fast checkout &amp; orders
                  </p>
                </div>
                <Link
                  to="/login"
                  className="shrink-0 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <p className="mb-2 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Explore
            </p>
            <div className="space-y-1">
              <Link
                to="/"
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive("/")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700"
                }`}
              >
                <span className="flex items-center gap-3">
                  <FiHome size={17} /> Home
                </span>
                <FiChevronRight size={15} />
              </Link>

              <Link
                to="/products"
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive("/products")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700"
                }`}
              >
                <span className="flex items-center gap-3">
                  <FiShoppingBag size={17} /> Shop All Products
                </span>
                <FiChevronRight size={15} />
              </Link>

              {/* Expandable Categories */}
              <div>
                <button
                  type="button"
                  onClick={() => setMobileCatOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                >
                  <span className="flex items-center gap-3">
                    <FiGrid size={17} /> Categories
                  </span>
                  <FiChevronDown
                    size={16}
                    className={`transition-transform ${
                      mobileCatOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {mobileCatOpen && (
                  <div className="ml-7 mt-1 space-y-1 border-l border-slate-200 pl-3">
                    <Link
                      to="/categories"
                      className="block rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
                    >
                      All Categories
                    </Link>
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/products?category=${encodeURIComponent(cat.name)}`}
                        className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-indigo-50/60 hover:text-indigo-700"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <Link
                to="/deals"
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive("/deals")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700"
                }`}
              >
                <span className="flex items-center gap-3">
                  <FiTag size={17} /> Special Deals
                </span>
                <FiChevronRight size={15} />
              </Link>

              <Link
                to="/about"
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive("/about")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700"
                }`}
              >
                <span>About ShopEase</span>
                <FiChevronRight size={15} />
              </Link>

              <Link
                to="/contact"
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  isActive("/contact")
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-700 hover:bg-indigo-50/70 hover:text-indigo-700"
                }`}
              >
                <span>Contact Support</span>
                <FiChevronRight size={15} />
              </Link>
            </div>

            <div className="my-4 border-t border-slate-100" />

            <p className="mb-2 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Account
            </p>
            <div className="space-y-1">
              <Link
                to="/wishlist"
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
              >
                <span className="flex items-center gap-3">
                  <FiHeart size={17} /> Wishlist
                </span>
                <span className="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  {wishlist.length}
                </span>
              </Link>
              <Link
                to="/cart"
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
              >
                <span className="flex items-center gap-3">
                  <FiShoppingCart size={17} /> Shopping Bag
                </span>
                <span className="tabular-nums rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                  {cartCount}
                </span>
              </Link>

              {user && (
                <>
                  <Link
                    to="/profile"
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                  >
                    <FiUser size={17} /> My Profile
                  </Link>
                  <Link
                    to="/orders"
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-indigo-50/70 hover:text-indigo-700"
                  >
                    <FiPackage size={17} /> Order History
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <FiLogOut size={17} /> Sign Out
                  </button>
                </>
              )}
            </div>
          </div>
        </aside>
      )}
    </>
  );
}
