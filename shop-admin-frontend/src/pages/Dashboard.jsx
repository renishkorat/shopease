import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Info,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Sparkles,
  Package,
  TicketPercent,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import api, {
  formatCurrency,
  formatDate,
  getErrorMessage,
  resolveMediaUrl,
} from "../services/api";
import { useAdminSearch } from "../context/contexts";

const STATUS_PILL = {
  DELIVERED: {
    label: "Completed",
    cls: "bg-[#3C9E64] text-[#F4FBF6]",
  },
  SHIPPED: {
    label: "On delivery",
    cls: "bg-[#8B75D8] text-[#F7F5FF]",
  },
  CANCELLED: {
    label: "Canceled",
    cls: "bg-[#E05A47] text-[#FFF5F3]",
  },
  CONFIRMED: {
    label: "Confirmed",
    cls: "bg-[#3D82D6] text-[#F2F8FF]",
  },
  PLACED: {
    label: "Pending",
    cls: "bg-[#D99B38] text-[#0E1110]",
  },
  RETURN_REQUESTED: {
    label: "Return req.",
    cls: "bg-[#EA7A3A] text-[#FFF7F2]",
  },
  RETURNED: {
    label: "Returned",
    cls: "bg-[#A855F7] text-[#FAF5FF]",
  },
};

function SemiCircleGauge({ value, total, completed, pending }) {
  const safeTotal = Math.max(1, total);
  const ratio = Math.min(1, Math.max(0.08, completed / safeTotal));
  const radius = 78;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-52 h-30 flex items-end justify-center">
        <svg viewBox="0 0 200 115" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="obsidianGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2FA866" />
              <stop offset="55%" stopColor="#4ADE80" />
              <stop offset="100%" stopColor="#2DD4BF" />
            </linearGradient>
            <filter id="gaugeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow
                dx="0"
                dy="0"
                stdDeviation="4"
                floodColor="#34D399"
                floodOpacity="0.35"
              />
            </filter>
          </defs>

          {/* Background track */}
          <path
            d="M 22 98 A 78 78 0 0 1 178 98"
            fill="none"
            stroke="#242927"
            strokeWidth="22"
            strokeLinecap="round"
          />

          {/* Active emerald gradient arc */}
          <path
            d="M 22 98 A 78 78 0 0 1 178 98"
            fill="none"
            stroke="url(#obsidianGaugeGrad)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            filter="url(#gaugeGlow)"
            style={{ transition: "stroke-dashoffset 600ms ease-out" }}
          />
        </svg>

        <div className="absolute bottom-2 text-center">
          <p className="text-[28px] font-bold text-[#F5F7F6] leading-none tracking-tight tabular-nums">
            {value.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] font-medium text-[#8B928E] mt-1.5">
            Total activity
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 mt-3 text-[11px] text-[#9BA39F]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
          Completed ({completed})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#2DD4BF]/70" />
          In pipeline ({pending})
        </span>
      </div>
    </div>
  );
}

function TrendBadge({ pct, positive = true }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
        positive ? "text-[#4ADE80]" : "text-rose-400"
      }`}
    >
      <span
        className={`inline-flex items-center justify-center h-4 w-4 rounded-[5px] ${
          positive ? "bg-[#4ADE80] text-[#07140C]" : "bg-rose-500 text-white"
        }`}
      >
        {positive ? (
          <ArrowUpRight className="h-3 w-3 stroke-[2.5]" />
        ) : (
          <ArrowDownRight className="h-3 w-3 stroke-[2.5]" />
        )}
      </span>
      <span>{pct}</span>
    </span>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { searchQuery, period } = useAdminSearch();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/admin/dashboard");
      setDashboard(data.dashboard);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard data"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/admin/dashboard")
      .then(({ data }) => {
        if (!cancelled) setDashboard(data.dashboard);
      })
      .catch((err) => {
        if (!cancelled)
          setError(getErrorMessage(err, "Failed to load dashboard data"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const derived = useMemo(() => {
    if (!dashboard) return null;

    const totalOrders = dashboard.totalOrders || 0;
    const delivered = dashboard.deliveredOrders || 0;
    const pipeline =
      (dashboard.pendingOrders || 0) +
      (dashboard.processingOrders || 0) +
      (dashboard.shippedOrders || 0);

    const completionRate =
      totalOrders > 0 ? ((delivered / totalOrders) * 100).toFixed(1) : "0.0";

    const weeklySeries = dashboard.weeklySales || [];
    const monthlySeries = dashboard.monthlySales || [];

    const weeklyRevenue = weeklySeries.reduce(
      (sum, d) => sum + (Number(d.revenue) || 0),
      0
    );
    const weeklyOrders = weeklySeries.reduce(
      (sum, d) => sum + (Number(d.orders) || 0),
      0
    );

    // Compare last 3 days vs first 4 days in the 7-day window for a real velocity indicator
    const recentHalfRev = weeklySeries
      .slice(-3)
      .reduce((s, d) => s + (Number(d.revenue) || 0), 0);
    const earlierHalfRev = weeklySeries
      .slice(0, 4)
      .reduce((s, d) => s + (Number(d.revenue) || 0), 0);

    const velocityDelta =
      earlierHalfRev > 0
        ? (((recentHalfRev - earlierHalfRev) / earlierHalfRev) * 100).toFixed(1)
        : recentHalfRev > 0
          ? "100.0"
          : "0.0";

    const rawChart =
      period === "week"
        ? weeklySeries
        : period === "month"
          ? monthlySeries.slice(-6)
          : monthlySeries;
    const maxRev = Math.max(
      1,
      ...rawChart.map((item) => Number(item.revenue) || 0)
    );
    const maxOrd = Math.max(
      1,
      ...rawChart.map((item) => Number(item.orders) || 0)
    );

    // Normalize orders onto revenue scale for the dashed secondary trajectory line
    const trajectoryData = rawChart.map((item) => ({
      label: item.label,
      revenue: Number(item.revenue) || 0,
      orders: Number(item.orders) || 0,
      ordersBaseline: Math.round(((Number(item.orders) || 0) / maxOrd) * maxRev * 0.88),
    }));

    const midIndex = Math.floor(trajectoryData.length / 2);
    const midLabel = trajectoryData[midIndex]?.label;

    let aiTip =
      "Store operations look balanced. Launch a limited-time deal or coupon to lift repeat conversion.";
    if ((dashboard.outOfStockCount || 0) > 0) {
      aiTip = `${dashboard.outOfStockCount} product${
        dashboard.outOfStockCount > 1 ? "s are" : " is"
      } out of stock. Restock top items quickly to prevent missed orders.`;
    } else if ((dashboard.lowStockCount || 0) > 0) {
      aiTip = `${dashboard.lowStockCount} SKU${
        dashboard.lowStockCount > 1 ? "s are" : " is"
      } running low on stock. Review inventory levels before demand spikes.`;
    } else if ((dashboard.pendingOrders || 0) > 0) {
      aiTip = `${dashboard.pendingOrders} pending order${
        dashboard.pendingOrders > 1 ? "s need" : " needs"
      } confirmation to keep fulfillment speed high.`;
    }

    const q = searchQuery.trim().toLowerCase();
    const filteredOrders = (dashboard.recentOrders || []).filter((order) => {
      if (!q) return true;
      const orderCode = String(order._id || "").toLowerCase();
      const customerName = (
        order.shippingAddress?.fullName ||
        order.user?.name ||
        ""
      ).toLowerCase();
      const firstItem = (order.items?.[0]?.title || "").toLowerCase();
      const status = (order.orderStatus || "").toLowerCase();
      return (
        orderCode.includes(q) ||
        customerName.includes(q) ||
        firstItem.includes(q) ||
        status.includes(q)
      );
    });

    return {
      totalOrders,
      delivered,
      pipeline,
      completionRate,
      weeklyRevenue,
      weeklyOrders,
      velocityDelta,
      trajectoryData,
      midLabel,
      aiTip,
      filteredOrders,
    };
  }, [dashboard, period, searchQuery]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-30 rounded-[20px] bg-[#151817] border border-white/[0.06] animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-3 h-92 rounded-[20px] bg-[#151817] border border-white/[0.06] animate-pulse" />
          <div className="lg:col-span-6 h-92 rounded-[20px] bg-[#151817] border border-white/[0.06] animate-pulse" />
          <div className="lg:col-span-3 h-92 rounded-[20px] bg-[#151817] border border-white/[0.06] animate-pulse" />
        </div>
        <div className="h-80 rounded-[20px] bg-[#151817] border border-white/[0.06] animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="obsidian-card rounded-[20px] p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-400">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#42B874] text-[#07140C] text-xs font-semibold hover:bg-[#38A466] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const kpiCards = [
    {
      label: "Total Revenue",
      value: formatCurrency(dashboard?.totalRevenue || 0),
      info: "Cumulative revenue from paid and delivered orders",
      pct: `${Number(derived.velocityDelta) >= 0 ? "+" : ""}${derived.velocityDelta}%`,
      positive: Number(derived.velocityDelta) >= 0,
      sub: "from last week",
    },
    {
      label: "Total customers",
      value: (dashboard?.totalUsers ?? 0).toLocaleString("en-IN"),
      info: "Registered customer accounts across ShopEase",
      pct: `${dashboard?.recentCustomers?.length || 0} new`,
      positive: true,
      sub: "recent signups",
    },
    {
      label: "Total transactions",
      value: (dashboard?.totalOrders ?? 0).toLocaleString("en-IN"),
      info: "Total orders placed across all payment methods",
      pct: `${derived.weeklyOrders} orders`,
      positive: true,
      sub: "in last 7 days",
    },
    {
      label: "Completed orders",
      value: (dashboard?.deliveredOrders ?? 0).toLocaleString("en-IN"),
      info: "Orders successfully delivered to customers",
      pct: `${derived.completionRate}%`,
      positive: Number(derived.completionRate) >= 40,
      sub: `${dashboard?.pendingOrders ?? 0} pending`,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Row 1: Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="obsidian-card rounded-[20px] px-5 py-4.5 transition-all duration-200 flex flex-col justify-between min-h-[116px]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-[#D5DCD8]">
                {card.label}
              </p>
              <span
                title={card.info}
                className="text-[#6F7873] hover:text-[#B8C0BC] transition-colors cursor-help"
              >
                <Info className="h-4 w-4" />
              </span>
            </div>

            <div className="flex items-end justify-between gap-3 mt-4">
              <p className="text-[28px] sm:text-[30px] font-semibold text-[#F5F7F6] leading-none tracking-tight tabular-nums">
                {card.value}
              </p>

              <div className="text-right shrink-0">
                <TrendBadge pct={card.pct} positive={card.positive} />
                <p className="text-[11px] text-[#7D8681] mt-0.5 leading-tight">
                  {card.sub}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Row 2: 3-Column Bento Grid (Statistics Gauge + All Time Spending + Revenue Pulse) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Statistics Gauge + AI Tips */}
        <div className="lg:col-span-5 xl:col-span-3 obsidian-card rounded-[20px] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-semibold text-[#F3F5F4]">
                Statistics
              </h2>
              <span className="text-[11px] font-medium text-[#7A837E]">
                Live pulse
              </span>
            </div>

            <SemiCircleGauge
              value={derived.totalOrders}
              total={derived.totalOrders}
              completed={derived.delivered}
              pending={derived.pipeline}
            />

            {/* Nested AI Tips Box */}
            <div className="obsidian-subcard rounded-xl p-3.5 mt-4">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#4ADE80]" />
                <p className="text-xs font-semibold text-[#E8ECEA]">AI Tips</p>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[#8B928E]">
                {derived.aiTip}
              </p>
            </div>
          </div>

          <Link
            to="/analytics"
            className="mt-4 w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl bg-[#42B874] hover:bg-[#38A466] text-[#07140D] text-xs font-semibold transition-colors shadow-[0_6px_20px_rgba(66,184,116,0.25)]"
          >
            Show all
          </Link>
        </div>

        {/* Center: All time spending / Growth Curve */}
        <div className="lg:col-span-7 xl:col-span-6 obsidian-card rounded-[20px] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#F3F5F4]">
              All time spending
            </h2>
            <Link
              to="/analytics"
              className="text-xs font-medium text-[#8B928E] hover:text-[#4ADE80] transition-colors"
            >
              Show all
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-2 text-xs text-[#A3ABA7]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#4ADE80]" />
              <strong className="font-semibold text-[#E8ECEA]">
                {formatCurrency(dashboard?.totalRevenue || 0)}
              </strong>{" "}
              Total revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#8CE9B5]" />
              <strong className="font-semibold text-[#E8ECEA]">
                {formatCurrency(derived.weeklyRevenue)}
              </strong>{" "}
              7-day sales
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end mt-5 flex-1">
            {/* Left numeric summary stack */}
            <div className="sm:col-span-4 grid grid-cols-2 sm:grid-cols-1 gap-4 pb-2">
              <div>
                <p className="text-2xl font-semibold text-[#F5F7F6] tabular-nums leading-none">
                  {(dashboard?.totalUsers ?? 0).toLocaleString("en-IN")}
                </p>
                <p className="text-[11px] text-[#7D8681] mt-1">Users</p>
              </div>
              <div>
                <p className="text-2xl font-semibold text-[#F5F7F6] tabular-nums leading-none">
                  {(dashboard?.totalOrders ?? 0).toLocaleString("en-IN")}
                </p>
                <p className="text-[11px] text-[#7D8681] mt-1">Orders</p>
              </div>
              <div className="col-span-2 sm:col-span-1 pt-1">
                <p className="text-2xl font-semibold text-[#F5F7F6] tabular-nums leading-none">
                  {derived.completionRate}%
                </p>
                <p className="text-[11px] text-[#7D8681] mt-1">
                  Delivery rate
                </p>
              </div>
            </div>

            {/* Right smooth dual-curve chart */}
            <div className="sm:col-span-8 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={derived.trajectoryData}
                  margin={{ top: 14, right: 10, left: 4, bottom: 6 }}
                >
                  <defs>
                    <filter id="lineGlow" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow
                        dx="0"
                        dy="0"
                        stdDeviation="4"
                        floodColor="#4ADE80"
                        floodOpacity="0.55"
                      />
                    </filter>
                  </defs>
                  <XAxis dataKey="label" hide />
                  <YAxis hide domain={["dataMin", "dataMax"]} />
                  {derived.midLabel && (
                    <ReferenceLine
                      x={derived.midLabel}
                      stroke="rgba(110, 231, 183, 0.35)"
                      strokeWidth={1.5}
                    />
                  )}
                  <Tooltip
                    cursor={{
                      stroke: "rgba(74, 222, 128, 0.45)",
                      strokeWidth: 1.5,
                    }}
                    contentStyle={{
                      backgroundColor: "#141816",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F3F5F4",
                      boxShadow: "0 12px 30px rgba(0,0,0,0.6)",
                    }}
                    formatter={(val, name) => [
                      name === "revenue"
                        ? formatCurrency(val)
                        : `${val} scaled`,
                      name === "revenue" ? "Revenue" : "Order pace",
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="ordersBaseline"
                    stroke="#2B6143"
                    strokeWidth={1.75}
                    strokeDasharray="4 4"
                    dot={false}
                    activeDot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#6EE7A0"
                    strokeWidth={2.6}
                    filter="url(#lineGlow)"
                    dot={false}
                    activeDot={{
                      r: 5,
                      fill: "#4ADE80",
                      stroke: "#E8FFF1",
                      strokeWidth: 2,
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right: Revenue Velocity & Catalog Health */}
        <div className="lg:col-span-12 xl:col-span-3 obsidian-card rounded-[20px] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#F3F5F4]">
                Revenue
              </h2>
              <button
                type="button"
                onClick={loadDashboard}
                title="Refresh metrics"
                className="text-[#7D8681] hover:text-[#4ADE80] transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3">
              <div className="flex items-center gap-2">
                <TrendBadge
                  pct={`${Number(derived.velocityDelta) >= 0 ? "+" : ""}${derived.velocityDelta}%`}
                  positive={Number(derived.velocityDelta) >= 0}
                />
                <span className="text-[11px] text-[#7D8681]">7-day trend</span>
              </div>
              <p className="text-2xl font-semibold text-[#F5F7F6] tabular-nums mt-1.5">
                {formatCurrency(derived.weeklyRevenue)}
              </p>
            </div>

            <div className="h-28 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard?.weeklySales || []}>
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.03)" }}
                    contentStyle={{
                      backgroundColor: "#141816",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "10px",
                      fontSize: "11px",
                      color: "#F3F5F4",
                    }}
                    formatter={(val) => [formatCurrency(val), "Revenue"]}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#42B874"
                    radius={[6, 6, 3, 3]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3 border-t border-white/[0.06]">
            <Link
              to="/products"
              className="obsidian-subcard rounded-xl p-2.5 hover:border-emerald-500/30 transition-colors"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[#7D8681]">
                <Package className="h-3 w-3 text-[#4ADE80]" />
                Products
              </div>
              <p className="text-sm font-semibold text-[#F3F5F4] mt-0.5 tabular-nums">
                {dashboard?.totalProducts ?? 0}
              </p>
            </Link>

            <Link
              to="/coupons"
              className="obsidian-subcard rounded-xl p-2.5 hover:border-emerald-500/30 transition-colors"
            >
              <div className="flex items-center gap-1.5 text-[11px] text-[#7D8681]">
                <TicketPercent className="h-3 w-3 text-[#2DD4BF]" />
                Coupons
              </div>
              <p className="text-sm font-semibold text-[#F3F5F4] mt-0.5 tabular-nums">
                {dashboard?.activeCoupons ?? 0} live
              </p>
            </Link>
          </div>
        </div>
      </div>

      {/* Row 3: Top Transactions Table */}
      <div className="obsidian-card rounded-[20px] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[15px] font-semibold text-[#F3F5F4]">
              Top transactions
            </h2>
            {searchQuery.trim() && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                Filtered: &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            )}
          </div>
          <Link
            to="/orders"
            className="text-xs font-medium text-[#8B928E] hover:text-[#4ADE80] transition-colors"
          >
            Show all
          </Link>
        </div>

        {!derived.filteredOrders.length ? (
          <div className="py-10 text-center text-sm text-[#7A837E]">
            {searchQuery.trim()
              ? "No recent transactions match your search."
              : "No recent orders recorded yet."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[12px] font-medium text-[#7D8681]">
                  <th className="pb-3 pr-4 font-medium">Order ID</th>
                  <th className="pb-3 px-4 font-medium">Customer &amp; Items</th>
                  <th className="pb-3 px-4 font-medium">Date</th>
                  <th className="pb-3 px-4 font-medium">Price</th>
                  <th className="pb-3 pl-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="text-[13px]">
                {derived.filteredOrders.map((order) => {
                  const pill = STATUS_PILL[order.orderStatus] || {
                    label: order.orderStatus,
                    cls: "bg-white/10 text-[#E5E8E6]",
                  };
                  const customerName =
                    order.shippingAddress?.fullName ||
                    order.user?.name ||
                    "Customer";
                  const itemLabel = order.items?.[0]?.title
                    ? `${order.items[0].title}${
                        order.items.length > 1
                          ? ` +${order.items.length - 1}`
                          : ""
                      }`
                    : customerName;

                  return (
                    <tr
                      key={order._id}
                      onClick={() => navigate("/orders")}
                      className="group hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      <td className="py-3 pr-4 font-mono text-xs text-[#D5DCD8] rounded-l-xl">
                        #{order._id.slice(-8).toUpperCase()}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#ECEFED] truncate max-w-[260px]">
                          {customerName}
                        </p>
                        <p className="text-[11px] text-[#77807B] truncate max-w-[260px]">
                          {itemLabel}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-[#B8C0BC] tabular-nums whitespace-nowrap">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#ECEFED] tabular-nums whitespace-nowrap">
                        {formatCurrency(order.totalAmount)}
                      </td>
                      <td className="py-3 pl-4 text-right rounded-r-xl">
                        <span
                          className={`inline-flex items-center justify-center min-w-[92px] px-3 py-1 rounded-full text-[11px] font-semibold ${pill.cls}`}
                        >
                          {pill.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Row 4: Best Selling Products & Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="obsidian-card rounded-[20px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[15px] font-semibold text-[#F3F5F4]">
                Best selling products
              </h3>
              <p className="text-xs text-[#7D8681] mt-0.5">
                Top performing items by units sold
              </p>
            </div>
            <Link
              to="/products"
              className="text-xs font-medium text-[#8B928E] hover:text-[#4ADE80]"
            >
              Show all
            </Link>
          </div>

          {!dashboard?.bestSellingProducts?.length ? (
            <p className="text-sm text-[#7A837E] py-8 text-center">
              No sales recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {dashboard.bestSellingProducts.map((item, idx) => (
                <div
                  key={String(item._id)}
                  className="obsidian-subcard rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-mono font-semibold text-[#6F7873] w-5 shrink-0">
                      0{idx + 1}
                    </span>
                    <img
                      src={resolveMediaUrl(item.image) || "https://placehold.co/48x48?text=Item"}
                      alt={item.title}
                      className="h-9 w-9 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#ECEFED] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#7D8681]">
                        {item.unitsSold} units sold
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#4ADE80] tabular-nums shrink-0">
                    {formatCurrency(item.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="obsidian-card rounded-[20px] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[15px] font-semibold text-[#F3F5F4] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Low stock alerts
            </h3>
            <Link
              to="/inventory"
              className="text-xs font-medium text-[#8B928E] hover:text-[#4ADE80]"
            >
              Inventory
            </Link>
          </div>

          {!dashboard?.lowStockProducts?.length ? (
            <p className="text-sm text-[#7A837E] py-8 text-center">
              All products are well stocked.
            </p>
          ) : (
            <div className="space-y-2.5">
              {dashboard.lowStockProducts.slice(0, 5).map((prod) => (
                <div
                  key={prod._id}
                  className="obsidian-subcard rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={resolveMediaUrl(prod.image) || "https://placehold.co/40x40?text=P"}
                      alt={prod.title}
                      className="h-9 w-9 rounded-lg object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#ECEFED] truncate">
                        {prod.title}
                      </p>
                      <p className="text-[11px] text-[#7D8681]">
                        {prod.category}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                      prod.stock === 0
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                    }`}
                  >
                    {prod.stock === 0 ? "Out" : `${prod.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
