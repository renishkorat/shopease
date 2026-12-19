import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingCart,
  Users,
  MessageSquare,
  TicketPercent,
  Flame,
  Boxes,
  BarChart3,
  Settings,
  LogOut,
  X,
  Sparkles,
} from "lucide-react";
import { useAuth, useToast } from "../context/contexts";

const NAV_GROUPS = [
  {
    title: "Overview",
    items: [
      { label: "Overview", path: "/", icon: LayoutDashboard, end: true },
      { label: "Analytics", path: "/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "Catalog & Stock",
    items: [
      { label: "Products", path: "/products", icon: Package },
      { label: "Categories", path: "/categories", icon: FolderTree },
      { label: "Inventory", path: "/inventory", icon: Boxes },
    ],
  },
  {
    title: "Sales & Growth",
    items: [
      { label: "Orders", path: "/orders", icon: ShoppingCart },
      { label: "Customers", path: "/customers", icon: Users },
      { label: "Enquiries", path: "/enquiries", icon: MessageSquare },
      { label: "Coupons", path: "/coupons", icon: TicketPercent },
      { label: "Deals", path: "/deals", icon: Flame },
    ],
  },
  {
    title: "System",
    items: [{ label: "Settings", path: "/settings", icon: Settings }],
  },
];

export default function AdminSidebar({ open, setOpen }) {
  const { logout, admin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const initials = (admin?.name || "A")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out safely");
    navigate("/login", { replace: true });
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0E1110] text-[#E6EAE8] border-r border-white/[0.06] flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="h-18 px-5 flex items-center justify-between border-b border-white/[0.06] shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#4ADE80] via-[#34D399] to-[#0D9488] flex items-center justify-center shadow-[0_0_24px_rgba(52,211,153,0.28)] ring-1 ring-white/15">
              <Sparkles className="h-4.5 w-4.5 text-[#06140D]" />
            </div>
            <div>
              <span className="font-bold text-[15px] tracking-tight text-white block leading-none">
                ShopEase
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400/80 mt-1 block">
                Admin Suite
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#8B928E] hover:text-white hover:bg-white/[0.06]"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5D6661] mb-2">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.end}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                        isActive
                          ? "bg-[#19231E] text-[#4ADE80] border border-emerald-500/25 shadow-[0_0_24px_rgba(52,211,153,0.08)]"
                          : "text-[#8B928E] border border-transparent hover:bg-white/[0.04] hover:text-[#F3F5F4]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                            isActive
                              ? "text-[#4ADE80]"
                              : "text-[#6D7571] group-hover:text-emerald-300 group-hover:scale-105"
                          }`}
                        />
                        <span className="flex-1">{item.label}</span>
                        {isActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]" />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Admin Card + Logout */}
        <div className="p-3.5 border-t border-white/[0.06] shrink-0 space-y-2 bg-[#0B0D0C]/70">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#151817] border border-white/[0.06]">
            <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500/25 to-teal-500/20 border border-emerald-500/30 flex items-center justify-center text-xs font-bold text-emerald-300 shrink-0">
              {initials}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#42B874] ring-2 ring-[#0E1110]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#F3F5F4] truncate">
                {admin?.name || "Administrator"}
              </p>
              <p className="text-[11px] text-[#7A837E] truncate">
                {admin?.email || ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium text-rose-300/90 bg-rose-500/[0.08] hover:bg-rose-500/[0.15] border border-rose-500/20 transition-all cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
