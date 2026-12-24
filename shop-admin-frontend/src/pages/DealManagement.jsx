import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Flame,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import api, {
  formatCurrency,
  formatDate,
  getErrorMessage,
  resolveMediaUrl,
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
  return Number.isNaN(d.getTime()) ? "" : formatLocalDate(d);
};

const todayInputDate = () => formatLocalDate(new Date());

const INITIAL_FORM = {
  title: "",
  description: "",
  product: "",
  discount: "15",
  image: "",
  startDate: todayInputDate(),
  endDate: "",
  isActive: true,
};

const isDealActive = (deal) => deal?.isActive !== false;

const getDealBadge = (deal) => {
  const now = new Date();
  const start = new Date(deal.startDate);
  const end = new Date(deal.endDate);

  if (!isDealActive(deal)) {
    return {
      label: "Inactive",
      cls: "bg-slate-100 text-slate-600 border border-slate-200",
    };
  }
  if (end <= now) {
    return {
      label: "Expired",
      cls: "bg-rose-50 text-rose-700 border border-rose-200",
    };
  }
  if (start > now) {
    return {
      label: "Scheduled",
      cls: "bg-amber-50 text-amber-800 border border-amber-200",
    };
  }
  return {
    label: "Live",
    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  };
};

export default function DealManagement() {
  const toast = useToast();

  const [deals, setDeals] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const ensureProducts = useCallback(async () => {
    if (products.length > 0) return products;
    try {
      const { data } = await api.get("/products/admin/all", {
        params: { limit: 200 },
      });
      const list = data.products || [];
      setProducts(list);
      return list;
    } catch {
      return [];
    }
  }, [products]);

  const loadDeals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/deals/admin/all", {
        params: {
          search: search.trim(),
          status: statusFilter,
          page,
          limit: 10,
        },
      });
      const nextTotalPages = Math.max(1, data.totalPages || 1);
      setDeals(data.deals || []);
      setTotal(data.total || 0);
      setTotalPages(nextTotalPages);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load deals"));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const delay = search.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      loadDeals();
    }, delay);
    return () => clearTimeout(timer);
  }, [loadDeals, search]);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...INITIAL_FORM,
      product: products[0]?._id || "",
      startDate: todayInputDate(),
    });
    setFormError("");
    setModalOpen(true);
    ensureProducts().then((list) => {
      if (list.length > 0) {
        setForm((prev) =>
          prev.product ? prev : { ...prev, product: list[0]._id }
        );
      }
    });
  };

  const openEditModal = (deal) => {
    ensureProducts();
    setEditingId(deal._id);
    setForm({
      title: deal.title || "",
      description: deal.description || "",
      product: deal.product?._id || deal.product || "",
      discount: String(deal.discount ?? 15),
      image: deal.image || "",
      startDate: toInputDate(deal.startDate),
      endDate: toInputDate(deal.endDate),
      isActive: deal.isActive !== false,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const trimmedTitle = form.title.trim();
    const trimmedDesc = form.description.trim();
    const trimmedImg = form.image.trim();

    if (trimmedTitle.length < 2 || trimmedTitle.length > 120) {
      setFormError("Deal title must be between 2 and 120 characters");
      return;
    }
    if (trimmedDesc.length > 500) {
      setFormError("Description cannot exceed 500 characters");
      return;
    }
    if (!form.product) {
      setFormError("Please select a related product");
      return;
    }
    const disc = form.discount === "" ? Number.NaN : Number(form.discount);
    if (!Number.isFinite(disc) || disc < 1 || disc > 100) {
      setFormError("Discount must be between 1% and 100%");
      return;
    }
    if (trimmedImg) {
      try {
        const parsedUrl = new URL(trimmedImg);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          setFormError("Banner image URL must use http:// or https://");
          return;
        }
      } catch {
        setFormError("Please enter a valid banner image URL");
        return;
      }
    }
    if (!form.endDate) {
      setFormError("Expiry date is required");
      return;
    }
    const start = new Date(
      `${form.startDate || todayInputDate()}T00:00:00`
    );
    const end = new Date(`${form.endDate}T23:59:59`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setFormError("Please enter valid deal dates");
      return;
    }
    if (end <= start) {
      setFormError("Expiry date must be after start date");
      return;
    }
    if (!editingId && end <= new Date()) {
      setFormError("Expiry date must be in the future");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        product: form.product,
        discount: disc,
        image: form.image.trim(),
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        isActive: Boolean(form.isActive),
      };

      if (editingId) {
        await api.put(`/deals/${editingId}`, payload);
        toast.success("Deal updated successfully");
      } else {
        await api.post("/deals", payload);
        toast.success("Deal created successfully");
      }
      setModalOpen(false);
      await loadDeals();
    } catch (err) {
      setFormError(getErrorMessage(err, "Failed to save deal"));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (deal) => {
    if (togglingId === deal._id) return;
    const nextActive = !isDealActive(deal);
    setTogglingId(deal._id);
    try {
      const { data } = await api.put(`/deals/${deal._id}`, {
        isActive: nextActive,
      });
      if (data?.deal) {
        setDeals((prev) =>
          prev.map((item) => (item._id === deal._id ? data.deal : item))
        );
      }
      toast.success(
        `Deal "${deal.title}" ${nextActive ? "activated" : "deactivated"}`
      );
      if (statusFilter !== "all") {
        await loadDeals();
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update deal status"));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/deals/${deleteTarget._id}`);
      toast.success(`Deal "${deleteTarget.title}" deleted`);
      setDeleteTarget(null);
      await loadDeals();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete deal"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Deals &amp; Offers
          </h2>
          <p className="text-sm text-slate-500">
            Schedule promotional deals linked to store products ({total} total).
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 self-start px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Create Deal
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
            placeholder="Search deals by title or description..."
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
          <option value="all">All Deals</option>
          <option value="active">Live Deals</option>
          <option value="scheduled">Scheduled</option>
          <option value="inactive">Inactive</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading deals...
          </div>
        ) : deals.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Flame className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">No deals found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Deal</th>
                  <th className="py-3.5 px-4">Related Product</th>
                  <th className="py-3.5 px-4">Discount</th>
                  <th className="py-3.5 px-4">Schedule</th>
                  <th className="py-3.5 pl-7 pr-8">Status</th>
                  <th className="py-3.5 pl-6 pr-4">Active</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {deals.map((deal) => {
                  const badge = getDealBadge(deal);
                  const prod = deal.product;
                  const active = isDealActive(deal);
                  const isToggling = togglingId === deal._id;
                  return (
                    <tr
                      key={deal._id}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3.5">
                          <img
                            src={
                              resolveMediaUrl(deal.image || prod?.image) ||
                              "https://placehold.co/48x48?text=Deal"
                            }
                            alt={deal.title}
                            onError={(e) => {
                              e.currentTarget.src =
                                "https://placehold.co/48x48?text=Deal";
                            }}
                            className="h-11 w-11 rounded-xl object-cover border border-slate-200 shadow-2xs shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate max-w-[200px]">
                              {deal.title}
                            </p>
                            <p className="text-xs text-slate-500 truncate max-w-[200px]">
                              {deal.description || "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {prod ? (
                          <div>
                            <p className="font-semibold text-slate-800 truncate max-w-[180px]">
                              {prod.title}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              Base: {formatCurrency(prod.price)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Product removed
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200/80 font-extrabold text-xs tabular-nums">
                          {deal.discount}% OFF
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <p>Start: {formatDate(deal.startDate)}</p>
                        <p>End: {formatDate(deal.endDate)}</p>
                      </td>
                      <td className="py-3.5 pl-4 pr-8">
                        <span
                          className={`inline-flex w-22 items-center justify-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-bold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 pl-6 pr-4">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={
                            active
                              ? `Deactivate deal ${deal.title}`
                              : `Activate deal ${deal.title}`
                          }
                          disabled={isToggling}
                          onClick={() => toggleStatus(deal)}
                          title={
                            active
                              ? "Active — click to deactivate"
                              : "Inactive — click to activate"
                          }
                          className={`inline-flex items-center rounded-full p-0.5 transition-opacity ${
                            isToggling
                              ? "opacity-60 cursor-wait"
                              : "cursor-pointer"
                          }`}
                        >
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                              active ? "bg-emerald-500" : "bg-slate-300"
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                                active ? "translate-x-4.5" : "translate-x-1"
                              }`}
                            />
                          </span>
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(deal)}
                            title="Edit Deal"
                            className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(deal)}
                            title="Delete Deal"
                            className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
              Page {page} of {totalPages}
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

      {/* Add / Edit Deal Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingId ? "Edit Deal" : "Create New Deal"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Deal Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Mega Weekend Electronics Offer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Related Product *
                  </label>
                  <select
                    value={form.product}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, product: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="">Select Product</option>
                    {products.map((prod) => (
                      <option key={prod._id} value={prod._id}>
                        {prod.title} ({formatCurrency(prod.price)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Discount (%) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={form.discount}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, discount: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Start Date *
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
                    value={form.endDate}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, endDate: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Custom Banner Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={form.image}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, image: e.target.value }))
                  }
                  placeholder="https://example.com/deal-banner.jpg"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-slate-700">
                    Deal Status
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {form.isActive
                      ? "Deal is active and visible during schedule"
                      : "Deal is inactive and hidden from storefront"}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(form.isActive)}
                  aria-label={form.isActive ? "Deactivate deal" : "Activate deal"}
                  onClick={() =>
                    setForm((prev) => ({ ...prev, isActive: !prev.isActive }))
                  }
                  className="inline-flex items-center rounded-full p-0.5 cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                      form.isActive ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${
                        form.isActive ? "translate-x-4.5" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              </div>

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
                    ? "Update Deal"
                    : "Create Deal"}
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
              Delete Deal?
            </h3>
            <p className="text-sm text-slate-600">
              Permanently delete deal{" "}
              <strong className="text-slate-900">{deleteTarget.title}</strong>?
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
