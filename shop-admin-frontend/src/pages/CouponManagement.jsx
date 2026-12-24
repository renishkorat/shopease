import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  TicketPercent,
  Power,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api, {
  formatCurrency,
  formatDate,
  getErrorMessage,
} from "../services/api";
import { useToast } from "../context/contexts";

const formatLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toInputDate = (val) => {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  return formatLocalDate(d);
};

const todayInputDate = () => formatLocalDate(new Date());

const INITIAL_FORM = {
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "",
  minOrderAmount: "0",
  maxDiscount: "",
  startDate: todayInputDate(),
  expiryDate: "",
  usageLimit: "",
  perUserLimit: "1",
  isActive: true,
  applicableCategories: [],
  applicableProducts: [],
};

const getCouponBadge = (coupon) => {
  const now = new Date();
  const start = coupon.startDate ? new Date(coupon.startDate) : null;
  const expiry = new Date(coupon.expiryDate);

  if (!coupon.isActive) {
    return {
      label: "Inactive",
      cls: "bg-slate-100 text-slate-600 border border-slate-200",
    };
  }
  if (expiry <= now) {
    return {
      label: "Expired",
      cls: "bg-rose-50 text-rose-700 border border-rose-200",
    };
  }
  if (start && start > now) {
    return {
      label: "Scheduled",
      cls: "bg-amber-50 text-amber-800 border border-amber-200",
    };
  }
  if (
    coupon.usageLimit !== null &&
    coupon.usageLimit !== undefined &&
    coupon.usedCount >= coupon.usageLimit
  ) {
    return {
      label: "Limit Reached",
      cls: "bg-orange-50 text-orange-800 border border-orange-200",
    };
  }
  return {
    label: "Active",
    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  };
};

export default function CouponManagement() {
  const toast = useToast();

  const [coupons, setCoupons] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Form modal inside single file
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [productSearch, setProductSearch] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const ensureScopeOptions = useCallback(async () => {
    if (categories.length > 0 && products.length > 0) return;
    try {
      const [catRes, prodRes] = await Promise.all([
        api.get("/categories/admin/all", { params: { limit: 100 } }),
        api.get("/products/admin/all", { params: { limit: 200 } }),
      ]);
      setCategories(catRes.data.categories || []);
      setProducts(prodRes.data.products || []);
    } catch {
      // Modal can still be used for store-wide coupons
    }
  }, [categories.length, products.length]);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/coupons/admin/all", {
        params: {
          search: search.trim(),
          status: statusFilter,
          page,
          limit: 10,
        },
      });
      const nextTotalPages = Math.max(1, data.totalPages || 1);
      setCoupons(data.coupons || []);
      setTotal(data.total || 0);
      setTotalPages(nextTotalPages);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load coupons"));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const delay = search.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      loadCoupons();
    }, delay);
    return () => clearTimeout(timer);
  }, [loadCoupons, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({ ...INITIAL_FORM, startDate: todayInputDate() });
    setProductSearch("");
    setFormErrors({});
    setModalOpen(true);
    ensureScopeOptions();
  };

  const openEditModal = (coupon) => {
    ensureScopeOptions();
    setEditingId(coupon._id);
    setForm({
      code: coupon.code || "",
      description: coupon.description || "",
      discountType: coupon.discountType || "percentage",
      discountValue: String(coupon.discountValue ?? ""),
      minOrderAmount: String(coupon.minOrderAmount ?? 0),
      maxDiscount:
        coupon.maxDiscount !== null && coupon.maxDiscount !== undefined
          ? String(coupon.maxDiscount)
          : "",
      startDate: toInputDate(coupon.startDate) || todayInputDate(),
      expiryDate: toInputDate(coupon.expiryDate),
      usageLimit:
        coupon.usageLimit !== null && coupon.usageLimit !== undefined
          ? String(coupon.usageLimit)
          : "",
      perUserLimit: String(coupon.perUserLimit ?? 1),
      isActive: coupon.isActive !== false,
      applicableCategories: Array.isArray(coupon.applicableCategories)
        ? coupon.applicableCategories
        : [],
      applicableProducts: Array.isArray(coupon.applicableProducts)
        ? coupon.applicableProducts.filter(Boolean).map((p) => String(p._id || p))
        : [],
    });
    setProductSearch("");
    setFormErrors({});
    setModalOpen(true);
  };

  const toggleCategoryScope = (catName) => {
    setForm((prev) => ({
      ...prev,
      applicableCategories: prev.applicableCategories.includes(catName)
        ? prev.applicableCategories.filter((c) => c !== catName)
        : [...prev.applicableCategories, catName],
    }));
  };

  const toggleProductScope = (prodId) => {
    setForm((prev) => ({
      ...prev,
      applicableProducts: prev.applicableProducts.includes(prodId)
        ? prev.applicableProducts.filter((p) => p !== prodId)
        : [...prev.applicableProducts, prodId],
    }));
  };

  const validateForm = () => {
    const errs = {};
    const code = form.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
      errs.code =
        "Coupon code must be 3-30 characters (letters, numbers, - or _)";
    }
    if (form.description.trim().length > 300) {
      errs.description = "Description cannot exceed 300 characters";
    }
    const val = form.discountValue === "" ? Number.NaN : Number(form.discountValue);
    if (!Number.isFinite(val) || val <= 0) {
      errs.discountValue = "Discount value must be greater than 0";
    } else if (form.discountType === "percentage" && val > 100) {
      errs.discountValue = "Percentage discount cannot exceed 100%";
    }
    const minOrderRaw = String(form.minOrderAmount ?? "").trim();
    const minOrder = minOrderRaw === "" ? 0 : Number(minOrderRaw);
    if (!Number.isFinite(minOrder) || minOrder < 0) {
      errs.minOrderAmount = "Minimum order amount cannot be negative";
    }
    if (form.discountType === "percentage" && form.maxDiscount !== "") {
      const maxD = Number(form.maxDiscount);
      if (!Number.isFinite(maxD) || maxD <= 0) {
        errs.maxDiscount = "Maximum discount must be greater than 0";
      }
    }
    let uLimit = null;
    if (form.usageLimit !== "") {
      uLimit = Number(form.usageLimit);
      if (!Number.isInteger(uLimit) || uLimit < 1) {
        errs.usageLimit = "Usage limit must be a positive whole number";
      }
    }
    const perUserRaw = String(form.perUserLimit ?? "").trim();
    const perUser = perUserRaw === "" ? Number.NaN : Number(perUserRaw);
    if (!Number.isInteger(perUser) || perUser < 1) {
      errs.perUserLimit = "Per-user limit must be at least 1";
    } else if (uLimit !== null && Number.isInteger(uLimit) && perUser > uLimit) {
      errs.perUserLimit = "Per-user limit cannot exceed total usage limit";
    }
    if (!form.expiryDate) {
      errs.expiryDate = "Expiry date is required";
    } else {
      const start = new Date(`${form.startDate || todayInputDate()}T00:00:00`);
      const expiry = new Date(`${form.expiryDate}T23:59:59`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(expiry.getTime())) {
        errs.expiryDate = "Please enter valid start and expiry dates";
      } else if (expiry <= start) {
        errs.expiryDate = "Expiry date must be after start date";
      } else if (!editingId && expiry <= new Date()) {
        errs.expiryDate = "Expiry date must be in the future";
      }
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount || 0),
        maxDiscount:
          form.discountType === "fixed" || form.maxDiscount === ""
            ? null
            : Number(form.maxDiscount),
        startDate: form.startDate
          ? new Date(`${form.startDate}T00:00:00`).toISOString()
          : new Date().toISOString(),
        expiryDate: new Date(`${form.expiryDate}T23:59:59`).toISOString(),
        usageLimit: form.usageLimit === "" ? null : Number(form.usageLimit),
        perUserLimit: Number(form.perUserLimit || 1),
        isActive: Boolean(form.isActive),
        applicableCategories: form.applicableCategories,
        applicableProducts: form.applicableProducts,
      };

      if (editingId) {
        await api.put(`/coupons/${editingId}`, payload);
        toast.success(`Coupon ${payload.code} updated`);
      } else {
        await api.post("/coupons", payload);
        toast.success(`Coupon ${payload.code} created`);
      }

      setModalOpen(false);
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save coupon"));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (coupon) => {
    try {
      await api.put(`/coupons/${coupon._id}`, { isActive: !coupon.isActive });
      toast.success(
        `Coupon ${coupon.code} ${!coupon.isActive ? "activated" : "deactivated"}`
      );
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to toggle coupon status"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/coupons/${deleteTarget._id}`);
      toast.success(`Coupon ${deleteTarget.code} deleted`);
      setDeleteTarget(null);
      await loadCoupons();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete coupon"));
    } finally {
      setDeleting(false);
    }
  };

  const filteredProducts = products.filter((p) =>
    p.title.toLowerCase().includes(productSearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Coupon Management
          </h2>
          <p className="text-sm text-slate-500">
            Full control over promo codes, limits, category/product scope &amp; validity ({total} coupons).
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 self-start px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Create Coupon
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by coupon code or description..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">All Coupons</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="scheduled">Scheduled</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {/* Coupons Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading coupons...
          </div>
        ) : coupons.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <TicketPercent className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">
              No coupons found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Code &amp; Scope</th>
                  <th className="py-3.5 px-4">Discount</th>
                  <th className="py-3.5 px-4">Rules &amp; Limits</th>
                  <th className="py-3.5 px-4">Validity</th>
                  <th className="py-3.5 px-4">Used</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {coupons.map((coupon) => {
                  const badge = getCouponBadge(coupon);
                  const catCount = coupon.applicableCategories?.length || 0;
                  const prodCount = coupon.applicableProducts?.length || 0;
                  return (
                    <tr
                      key={coupon._id}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 rounded-lg text-xs">
                          {coupon.code}
                        </span>
                        {coupon.description && (
                          <p className="text-xs text-slate-600 mt-1.5 max-w-[220px] truncate">
                            {coupon.description}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {catCount === 0 && prodCount === 0
                            ? "All products & categories"
                            : `${catCount} cat(s), ${prodCount} product(s)`}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums">
                        <p className="font-extrabold text-slate-900">
                          {coupon.discountType === "percentage"
                            ? `${coupon.discountValue}% OFF`
                            : `${formatCurrency(coupon.discountValue)} OFF`}
                        </p>
                        {coupon.maxDiscount !== null &&
                          coupon.maxDiscount !== undefined && (
                            <p className="text-xs text-slate-500">
                              Max: {formatCurrency(coupon.maxDiscount)}
                            </p>
                          )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                        <p>Min order: {formatCurrency(coupon.minOrderAmount)}</p>
                        <p>Per user: {coupon.perUserLimit || 1}x</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p>Start: {formatDate(coupon.startDate)}</p>
                        <p>Exp: {formatDate(coupon.expiryDate)}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-bold text-slate-800 tabular-nums">
                        {coupon.usedCount || 0}
                        {coupon.usageLimit ? ` / ${coupon.usageLimit}` : " / ∞"}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleStatus(coupon)}
                            title={coupon.isActive ? "Deactivate" : "Activate"}
                            className={`p-2 rounded-xl transition-colors cursor-pointer ${
                              coupon.isActive
                                ? "text-emerald-600 hover:bg-emerald-50"
                                : "text-slate-400 hover:bg-slate-100"
                            }`}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(coupon)}
                            className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="Edit Coupon"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(coupon)}
                            className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Coupon"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
              Page {page} of {totalPages} ({total} coupons)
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingId ? "Edit Coupon" : "Create New Coupon"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="e.g. SAVE20"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  />
                  {formErrors.code && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.code}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="e.g. Weekend flash sale discount"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={form.discountType}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        discountType: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Discount Value *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.discountValue}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        discountValue: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.discountValue && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.discountValue}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Min Order Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.minOrderAmount}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        minOrderAmount: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.minOrderAmount && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.minOrderAmount}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Max Discount Cap (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.maxDiscount}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        maxDiscount: e.target.value,
                      }))
                    }
                    placeholder="No cap"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.maxDiscount && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.maxDiscount}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Expiry Date *
                  </label>
                  <input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        expiryDate: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.expiryDate && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.expiryDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Total Usage Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.usageLimit}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        usageLimit: e.target.value,
                      }))
                    }
                    placeholder="Unlimited"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.usageLimit && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.usageLimit}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Per User Limit *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.perUserLimit}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        perUserLimit: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                  {formErrors.perUserLimit && (
                    <p className="text-xs text-rose-600 mt-1">
                      {formErrors.perUserLimit}
                    </p>
                  )}
                </div>
              </div>

              {/* Applicable Categories & Products */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    Applicable Categories (leave unchecked for all)
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {categories.length === 0 ? (
                      <p className="text-xs text-slate-400">No categories</p>
                    ) : (
                      categories.map((cat) => (
                        <label
                          key={cat._id}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={form.applicableCategories.includes(
                              cat.name
                            )}
                            onChange={() => toggleCategoryScope(cat.name)}
                            className="rounded text-indigo-600"
                          />
                          <span>{cat.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    Applicable Products (leave unchecked for all)
                  </p>
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Filter products..."
                    className="w-full px-2.5 py-1.5 mb-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <div className="max-h-28 overflow-y-auto space-y-1.5">
                    {filteredProducts.length === 0 ? (
                      <p className="text-xs text-slate-400">No products</p>
                    ) : (
                      filteredProducts.map((prod) => (
                        <label
                          key={prod._id}
                          className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={form.applicableProducts.includes(prod._id)}
                            onChange={() => toggleProductScope(prod._id)}
                            className="rounded text-indigo-600"
                          />
                          <span className="truncate">{prod.title}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="h-4 w-4 rounded text-indigo-600"
                />
                Coupon Active
              </label>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-indigo-500/20"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Coupon"
                    : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Delete Coupon?
            </h3>
            <p className="text-sm text-slate-600">
              Permanently delete promo code{" "}
              <strong className="font-mono text-slate-900">
                {deleteTarget.code}
              </strong>
              ?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold"
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
