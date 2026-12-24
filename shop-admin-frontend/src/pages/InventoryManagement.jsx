import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Boxes,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Save,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api, {
  formatCurrency,
  getErrorMessage,
  resolveMediaUrl,
} from "../services/api";
import { useToast } from "../context/contexts";

export default function InventoryManagement() {
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [lowStockThreshold, setLowStockThreshold] = useState(10);
  const [stockDrafts, setStockDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [summary, setSummary] = useState({
    lowStockCount: 0,
    outOfStockCount: 0,
    totalProducts: 0,
  });

  const loadSummaryAndCategories = useCallback(async () => {
    try {
      const [summaryRes, catRes] = await Promise.all([
        api.get("/products/admin/inventory-summary"),
        api.get("/categories/admin/all", { params: { limit: 100 } }),
      ]);
      const s = summaryRes.data.summary;
      setSummary({
        lowStockCount: s?.lowStockCount || 0,
        outOfStockCount: s?.outOfStockCount || 0,
        totalProducts: s?.totalProducts || 0,
      });
      if (s?.lowStockThreshold) setLowStockThreshold(s.lowStockThreshold);
      setCategories(catRes.data.categories || []);
    } catch {
      // Summary strip handles missing values gracefully
    }
  }, []);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/products/admin/all", {
        params: {
          search: search.trim(),
          category: categoryFilter,
          stockStatus: stockFilter,
          sort: "stock-low",
          page,
          limit: 12,
        },
      });
      const list = data.products || [];
      setProducts(list);
      setTotal(data.total || 0);
      setTotalPages(Math.max(1, data.totalPages || 1));
      if (data.lowStockThreshold) setLowStockThreshold(data.lowStockThreshold);

      const drafts = {};
      list.forEach((p) => {
        drafts[p._id] = String(p.stock ?? 0);
      });
      setStockDrafts(drafts);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load inventory"));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, stockFilter, page]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/products/admin/inventory-summary"),
      api.get("/categories/admin/all", { params: { limit: 100 } }),
    ])
      .then(([summaryRes, catRes]) => {
        if (cancelled) return;
        const s = summaryRes.data.summary;
        setSummary({
          lowStockCount: s?.lowStockCount || 0,
          outOfStockCount: s?.outOfStockCount || 0,
          totalProducts: s?.totalProducts || 0,
        });
        if (s?.lowStockThreshold) setLowStockThreshold(s.lowStockThreshold);
        setCategories(catRes.data.categories || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const delay = search.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      loadInventory();
    }, delay);
    return () => clearTimeout(timer);
  }, [loadInventory, search]);

  const handleSaveStock = async (product) => {
    const raw = stockDrafts[product._id];
    const trimmed = raw === undefined || raw === null ? "" : String(raw).trim();
    if (!trimmed) {
      toast.error("Please enter a stock quantity");
      return;
    }
    const nextStock = Number(trimmed);
    if (!Number.isInteger(nextStock) || nextStock < 0) {
      toast.error("Stock must be a whole number (0 or greater)");
      return;
    }
    if (
      nextStock === 0 &&
      Number(product.stock) > 0 &&
      !window.confirm(`Set stock for "${product.title}" to 0 (Out of Stock)?`)
    ) {
      return;
    }

    setSavingId(product._id);
    try {
      await api.put(`/products/${product._id}`, { stock: nextStock });
      toast.success(`Updated stock for "${product.title}" to ${nextStock}`);
      await Promise.all([loadInventory(), loadSummaryAndCategories()]);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update stock"));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Inventory Management
        </h2>
        <p className="text-sm text-slate-500">
          Monitor stock levels, identify low/out-of-stock SKUs, and adjust quantities in real time.
        </p>
      </div>

      {/* Alert Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => {
            setStockFilter("all");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-center justify-between hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Tracked SKUs
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {summary.totalProducts}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStockFilter("low-stock");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-amber-200/90 p-5 shadow-xs flex items-center justify-between hover:border-amber-400 hover:shadow-md transition-all cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Low Stock Alerts (&le; {lowStockThreshold})
            </p>
            <p className="text-2xl font-extrabold text-amber-800 mt-1.5 tabular-nums">
              {summary.lowStockCount}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStockFilter("out-of-stock");
            setPage(1);
          }}
          className="text-left bg-white rounded-2xl border border-rose-200/90 p-5 shadow-xs flex items-center justify-between hover:border-rose-400 hover:shadow-md transition-all cursor-pointer"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Out of Stock
            </p>
            <p className="text-2xl font-extrabold text-rose-800 mt-1.5 tabular-nums">
              {summary.outOfStockCount}
            </p>
          </div>
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shadow-md">
            <XCircle className="h-5 w-5" />
          </div>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by product name, SKU, or brand..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat.name}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          value={stockFilter}
          onChange={(e) => {
            setStockFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">All Stock Statuses</option>
          <option value="in-stock">In Stock (&gt; {lowStockThreshold})</option>
          <option value="low-stock">Low Stock (1 - {lowStockThreshold})</option>
          <option value="out-of-stock">Out of Stock (0)</option>
        </select>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading inventory...
          </div>
        ) : products.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Boxes className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">
              No inventory items match your filter
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Product</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Price</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Stock Quantity</th>
                  <th className="py-3.5 px-5 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {products.map((prod) => {
                  const statusBadge =
                    prod.stock === 0
                      ? {
                          label: "Out of Stock",
                          cls: "bg-rose-50 text-rose-700 border border-rose-200",
                        }
                      : prod.stock <= lowStockThreshold
                      ? {
                          label: "Low Stock",
                          cls: "bg-amber-50 text-amber-800 border border-amber-200",
                        }
                      : {
                          label: "In Stock",
                          cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
                        };

                  return (
                    <tr
                      key={prod._id}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              resolveMediaUrl(prod.image) ||
                              "https://placehold.co/44x44?text=SKU"
                            }
                            alt={prod.title}
                            className="h-10 w-10 rounded-xl object-cover border border-slate-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate max-w-[220px]">
                              {prod.title}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400">
                              {prod.sku || "No SKU"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium">
                        {prod.category}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 tabular-nums">
                        {formatCurrency(prod.price)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={stockDrafts[prod._id] ?? String(prod.stock)}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [prod._id]: e.target.value,
                            }))
                          }
                          className="w-24 px-3 py-1.5 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                        />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          disabled={
                            savingId === prod._id ||
                            String(stockDrafts[prod._id] ?? "").trim() === "" ||
                            Number(prod.stock) === Number(stockDrafts[prod._id])
                          }
                          onClick={() => handleSaveStock(prod)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-2xs cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {savingId === prod._id ? "Saving..." : "Save"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">
              Page {page} of {totalPages} ({total} products)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
