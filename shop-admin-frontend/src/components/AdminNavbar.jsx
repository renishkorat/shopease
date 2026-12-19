import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  LogOut,
  Search,
  Calendar,
  ChevronDown,
  X,
  ArrowUpRight,
} from "lucide-react";
import { useAdminSearch, useAuth, useToast } from "../context/contexts";

const PAGE_META = {
  "/": { title: "Overview" },
  "/products": { title: "Product Catalog" },
  "/categories": { title: "Categories" },
  "/orders": { title: "Order Fulfillment" },
  "/customers": { title: "Customers" },
  "/enquiries": { title: "Enquiries" },
  "/coupons": { title: "Coupon Engine" },
  "/deals": { title: "Deals & Offers" },
  "/inventory": { title: "Inventory" },
  "/analytics": { title: "Analytics" },
  "/settings": { title: "Settings" },
};

const QUICK_ROUTES = [
  { label: "Dashboard Overview", path: "/", keywords: "overview home kpi revenue" },
  { label: "Revenue & Sales Analytics", path: "/analytics", keywords: "analytics chart growth" },
  { label: "Order Fulfillment", path: "/orders", keywords: "orders transactions shipping" },
  { label: "Product Catalog", path: "/products", keywords: "products items sku" },
  { label: "Inventory Control", path: "/inventory", keywords: "stock low inventory" },
  { label: "Customer Directory", path: "/customers", keywords: "customers users" },
  { label: "Customer Enquiries", path: "/enquiries", keywords: "enquiries contact messages support" },
  { label: "Category Management", path: "/categories", keywords: "categories taxonomy" },
  { label: "Coupon Engine", path: "/coupons", keywords: "coupons promo discount" },
  { label: "Deals & Flash Offers", path: "/deals", keywords: "deals flash sale" },
  { label: "Admin Settings", path: "/settings", keywords: "settings profile security" },
];

const PERIOD_OPTIONS = [
  { id: "month", label: "Last 6 Months" },
  { id: "week", label: "Last 7 Days" },
  { id: "year", label: "Last 12 Months" },
];

export default function AdminNavbar({ setOpen }) {
  const { admin, logout } = useAuth();
  const { searchQuery, setSearchQuery, period, setPeriod } = useAdminSearch();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchFocused, setSearchFocused] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const searchInputRef = useRef(null);
  const periodRef = useRef(null);

  const meta = PAGE_META[location.pathname] || { title: "Overview" };

  const initials = (admin?.name || "A")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setSearchFocused(false);
        setPeriodOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (periodRef.current && !periodRef.current.contains(e.target)) {
        setPeriodOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out");
    navigate("/login", { replace: true });
  };

  const activePeriodLabel =
    PERIOD_OPTIONS.find((p) => p.id === period)?.label || "Last 6 Months";

  const trimmed = searchQuery.trim().toLowerCase();
  const matchedRoutes = trimmed
    ? QUICK_ROUTES.filter(
        (r) =>
          r.label.toLowerCase().includes(trimmed) ||
          r.keywords.includes(trimmed)
      ).slice(0, 5)
    : [];

  return (
    <header className="sticky top-0 z-20 h-18 bg-[#0B0D0C]/85 backdrop-blur-xl border-b border-white/[0.06] px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-4 no-print">
      {/* Left: Mobile Menu + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="lg:hidden p-2 rounded-xl border border-white/[0.08] bg-[#151817] text-[#C4CBC7] hover:text-white hover:border-white/15 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <h1 className="text-xl sm:text-[22px] font-semibold text-[#F3F5F4] tracking-tight truncate">
          {meta.title}
        </h1>
      </div>

      {/* Right: Search Command Input + Period Dropdown + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Sleek Search Bar with Shortcut Pill */}
        <div className="relative hidden md:block w-64 lg:w-80">
          <Search className="h-4 w-4 text-[#737C77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-10 pl-10 pr-14 rounded-xl bg-[#151817] border border-white/[0.08] text-sm text-[#F3F5F4] placeholder-[#6D7671] focus:outline-none focus:border-emerald-500/40 focus:ring-2 focus:ring-emerald-500/15 transition-all"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#737C77] hover:text-white cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => searchInputRef.current?.focus()}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#202422] border border-white/[0.08] text-[10px] font-mono font-medium text-[#8B928E] hover:text-white cursor-pointer"
              title="Press Ctrl+K to search"
            >
              ⌘ K
            </button>
          )}

          {/* Quick Command Jump Dropdown */}
          {searchFocused && matchedRoutes.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 rounded-xl bg-[#161918] border border-white/[0.09] shadow-2xl p-1.5 z-50">
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#6D7671]">
                Quick Jump
              </p>
              {matchedRoutes.map((route) => (
                <button
                  key={route.path}
                  type="button"
                  onMouseDown={() => {
                    navigate(route.path);
                    setSearchFocused(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-[#D6DCD9] hover:bg-emerald-500/10 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <span>{route.label}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Period / Month Selector Pill */}
        <div className="relative" ref={periodRef}>
          <button
            type="button"
            onClick={() => setPeriodOpen((prev) => !prev)}
            className="h-10 inline-flex items-center gap-2 px-3.5 rounded-xl bg-[#151817] hover:bg-[#1A1E1C] border border-white/[0.08] text-xs sm:text-[13px] font-medium text-[#E5E8E6] transition-colors cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-[#8B928E]" />
            <span>{activePeriodLabel}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#737C77]" />
          </button>

          {periodOpen && (
            <div className="absolute right-0 mt-2 w-44 rounded-xl bg-[#161918] border border-white/[0.09] shadow-2xl p-1.5 z-50">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPeriod(opt.id);
                    setPeriodOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    period === opt.id
                      ? "bg-[#1D2822] text-[#4ADE80]"
                      : "text-[#B8C0BC] hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Profile Pill */}
        <Link
          to="/settings"
          title={`${admin?.name || "Admin"} — Settings`}
          className="h-10 flex items-center gap-2 pl-1.5 pr-2.5 rounded-xl border border-white/[0.08] bg-[#151817] hover:border-emerald-500/35 transition-all"
        >
          <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-[#4ADE80] to-[#0D9488] text-[#07140D] text-[11px] font-bold flex items-center justify-center">
            {initials}
          </div>
          <span className="hidden xl:block text-xs font-medium text-[#DCE2DF] max-w-24 truncate">
            {admin?.name?.split(" ")[0] || "Admin"}
          </span>
        </Link>

        {/* Compact Logout Button */}
        <button
          type="button"
          onClick={handleLogout}
          title="Logout"
          className="h-10 w-10 sm:w-auto sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#9BA39F] hover:text-rose-300 bg-[#151817] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/25 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden 2xl:inline">Logout</span>
        </button>
      </div>
    </header>
  );
}
