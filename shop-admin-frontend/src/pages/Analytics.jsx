import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { RefreshCw, TrendingUp, ShoppingCart, Award } from "lucide-react";
import api, { formatCurrency, getErrorMessage } from "../services/api";

const COLORS = ["#4ADE80", "#2DD4BF", "#8B75D8", "#38BDF8", "#E05A47", "#D99B38"];

export default function Analytics() {
  const [dashboard, setDashboard] = useState(null);
  const [categoryStats, setCategoryStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashRes, catRes] = await Promise.all([
        api.get("/admin/dashboard"),
        api.get("/categories/admin/all", { params: { limit: 50 } }),
      ]);
      setDashboard(dashRes.data.dashboard);
      setCategoryStats(
        (catRes.data.categories || []).map((c) => ({
          name: c.name,
          products: c.productCount || 0,
        }))
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load analytics"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/admin/dashboard"),
      api.get("/categories/admin/all", { params: { limit: 50 } }),
    ])
      .then(([dashRes, catRes]) => {
        if (cancelled) return;
        setDashboard(dashRes.data.dashboard);
        setCategoryStats(
          (catRes.data.categories || []).map((c) => ({
            name: c.name,
            products: c.productCount || 0,
          }))
        );
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load analytics"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          <div className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-3">
        <p className="text-sm font-semibold text-rose-800">{error}</p>
        <button
          type="button"
          onClick={loadAnalytics}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  const avgOrderValue =
    dashboard?.totalOrders > 0
      ? dashboard.totalRevenue /
        Math.max(
          1,
          dashboard.totalOrders -
            (dashboard.cancelledOrders || 0) -
            (dashboard.returnedOrders || 0)
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Revenue &amp; Sales Analytics
          </h2>
          <p className="text-sm text-slate-500">
            Monthly revenue trajectory, weekly order velocity &amp; category catalog distribution.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAnalytics}
          className="inline-flex items-center gap-2 self-start px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Recognized Revenue
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {formatCurrency(dashboard?.totalRevenue || 0)}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Average Order Value
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {formatCurrency(avgOrderValue)}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md">
            <ShoppingCart className="h-5 w-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Delivery Completion
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {dashboard?.totalOrders
                ? `${Math.round(
                    ((dashboard.deliveredOrders || 0) / dashboard.totalOrders) * 100
                  )}%`
                : "0%"}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md">
            <Award className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Monthly Revenue & Orders */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-0.5">
          12-Month Revenue Trajectory
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Monthly recognized revenue from non-cancelled orders
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dashboard?.monthlySales || []}>
              <defs>
                <linearGradient id="analyticsRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4ADE80" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#4ADE80" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#8B928E" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "#8B928E" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#141816",
                  borderRadius: "12px",
                  border: "1px solid rgba(255,255,255,0.1)",
                  fontSize: "12px",
                  color: "#F3F5F4",
                }}
                formatter={(value, name) => {
                  const isRevenue = String(name).toLowerCase() === "revenue";
                  return [
                    isRevenue ? formatCurrency(value) : value,
                    isRevenue ? "Revenue" : "Orders",
                  ];
                }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#4ADE80"
                fill="url(#analyticsRev)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Weekly Sales & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-0.5">
            Weekly Order Volume &amp; Revenue
          </h3>
          <p className="text-xs text-slate-500 mb-4">Last 7 days</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard?.weeklySales || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#8B928E" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#8B928E" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#141816",
                    borderRadius: "12px",
                    border: "1px solid rgba(255,255,255,0.1)",
                    fontSize: "12px",
                    color: "#F3F5F4",
                  }}
                  formatter={(value, name) => {
                    const isRevenue = String(name).toLowerCase() === "revenue";
                    return [
                      isRevenue ? formatCurrency(value) : value,
                      isRevenue ? "Revenue" : "Orders",
                    ];
                  }}
                />
                <Legend />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill="#42B874"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="orders"
                  name="Orders"
                  fill="#8B75D8"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-0.5">
            Catalog Distribution by Category
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Products assigned per category
          </p>
          {categoryStats.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-400">
              No categories available.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryStats}
                    dataKey="products"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={92}
                    paddingAngle={3}
                    label
                  >
                    {categoryStats.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[idx % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#141816",
                      borderRadius: "12px",
                      border: "1px solid rgba(255,255,255,0.1)",
                      fontSize: "12px",
                      color: "#F3F5F4",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
