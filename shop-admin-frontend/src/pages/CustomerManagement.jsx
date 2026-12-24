import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Eye,
  Ban,
  CheckCircle2,
  Trash2,
  X,
  Users,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";
import api, {
  formatCurrency,
  formatDate,
  getErrorMessage,
} from "../services/api";
import { useToast } from "../context/contexts";

export default function CustomerManagement() {
  const toast = useToast();

  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [detailCustomer, setDetailCustomer] = useState(null);
  const [detailOrders, setDetailOrders] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [statusTarget, setStatusTarget] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/users/admin/all", {
        params: {
          search: search.trim(),
          status: statusFilter,
          page,
          limit: 12,
        },
      });
      const nextTotalPages = Math.max(1, data.totalPages || data.pages || 1);
      setCustomers(data.users || []);
      setTotal(data.total || 0);
      setTotalPages(nextTotalPages);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load customers"));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const delay = search.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      loadCustomers();
    }, delay);
    return () => clearTimeout(timer);
  }, [loadCustomers, search]);

  const openDetails = async (customer) => {
    setDetailCustomer(customer);
    setDetailOrders([]);
    setLoadingDetail(true);
    try {
      const { data } = await api.get(`/admin/users/${customer._id}`);
      if (data?.customer) setDetailCustomer(data.customer);
      setDetailOrders(data?.orders || []);
    } catch (err) {
      toast.error(
        getErrorMessage(err, "Failed to fetch customer order history")
      );
    } finally {
      setLoadingDetail(false);
    }
  };

  const STATUS_ACTION_META = {
    activated: {
      title: "Activate Customer?",
      confirmLabel: "Confirm Activate",
      loadingLabel: "Activating...",
      iconColor: "text-emerald-600",
      buttonClass: "bg-emerald-600 hover:bg-emerald-700",
      Icon: CheckCircle2,
    },
    deactivated: {
      title: "Deactivate Customer?",
      confirmLabel: "Confirm Deactivate",
      loadingLabel: "Deactivating...",
      iconColor: "text-amber-600",
      buttonClass: "bg-amber-600 hover:bg-amber-700",
      Icon: ShieldAlert,
    },
    blocked: {
      title: "Block Customer?",
      confirmLabel: "Confirm Block",
      loadingLabel: "Blocking...",
      iconColor: "text-rose-600",
      buttonClass: "bg-rose-600 hover:bg-rose-700",
      Icon: Ban,
    },
    unblocked: {
      title: "Unblock Customer?",
      confirmLabel: "Confirm Unblock",
      loadingLabel: "Unblocking...",
      iconColor: "text-indigo-600",
      buttonClass: "bg-indigo-600 hover:bg-indigo-700",
      Icon: CheckCircle2,
    },
  };

  const handleStatusConfirm = async () => {
    if (!statusTarget) return;
    const { customer, updates, label } = statusTarget;
    setUpdatingStatus(true);
    try {
      const { data } = await api.patch(
        `/admin/users/${customer._id}/status`,
        updates
      );
      toast.success(`${customer.name} ${label}`);
      setStatusTarget(null);
      if (detailCustomer && detailCustomer._id === customer._id) {
        setDetailCustomer((prev) => ({ ...prev, ...data.customer }));
      }
      await loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update customer status"));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/users/${deleteTarget._id}`);
      toast.success(`Customer "${deleteTarget.name}" removed`);
      setDeleteTarget(null);
      if (detailCustomer?._id === deleteTarget._id) {
        setDetailCustomer(null);
      }
      await loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete customer"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
          Customer Management
        </h2>
        <p className="text-sm text-slate-500">
          View registered customers, spending totals, order histories, and access status ({total} total).
        </p>
      </div>

      {/* Search & Status Filter */}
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
            placeholder="Search customers by name, email, or phone..."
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
          <option value="all">All Customers</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
          <option value="blocked">Blocked</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading customers...
          </div>
        ) : customers.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Users className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">
              No customers found
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Customer</th>
                  <th className="py-3.5 px-4">Registered</th>
                  <th className="py-3.5 px-4">Orders</th>
                  <th className="py-3.5 px-4">Total Spending</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {customers.map((customer) => (
                  <tr
                    key={customer._id}
                    className="hover:bg-indigo-50/30 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {(customer.name || "C")[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {customer.name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {customer.email}
                          </p>
                          {customer.phone && (
                            <p className="text-[11px] text-slate-400">
                              {customer.phone}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {formatDate(customer.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800 tabular-nums">
                      {customer.totalOrders || 0}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-emerald-700 tabular-nums">
                      {formatCurrency(customer.totalSpent || 0)}
                    </td>
                    <td className="py-3.5 px-4">
                      {customer.isBlocked ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Blocked
                        </span>
                      ) : customer.isActive === false ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Inactive
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetails(customer)}
                          className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="View Details & Orders"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setStatusTarget({
                              customer,
                              updates: { isActive: customer.isActive === false },
                              label:
                                customer.isActive === false
                                  ? "activated"
                                  : "deactivated",
                            })
                          }
                          className={`p-2 rounded-xl transition-colors cursor-pointer ${
                            customer.isActive === false
                              ? "text-emerald-600 hover:bg-emerald-50"
                              : "text-amber-600 hover:bg-amber-50"
                          }`}
                          title={
                            customer.isActive === false
                              ? "Activate Customer"
                              : "Deactivate Customer"
                          }
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setStatusTarget({
                              customer,
                              updates: { isBlocked: !customer.isBlocked },
                              label: customer.isBlocked ? "unblocked" : "blocked",
                            })
                          }
                          className={`p-2 rounded-xl transition-colors cursor-pointer ${
                            customer.isBlocked
                              ? "text-indigo-600 hover:bg-indigo-50"
                              : "text-rose-600 hover:bg-rose-50"
                          }`}
                          title={
                            customer.isBlocked
                              ? "Unblock Customer"
                              : "Block Customer"
                          }
                        >
                          <Ban className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(customer)}
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete Customer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-medium">
              Page {page} of {totalPages} ({total} customers)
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

      {/* Customer Details & Order History Modal */}
      {detailCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {detailCustomer.name}
                </h3>
                <p className="text-xs text-slate-500">{detailCustomer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Total Orders
                  </p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {detailCustomer.totalOrders || 0}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Total Spending
                  </p>
                  <p className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                    {formatCurrency(detailCustomer.totalSpent || 0)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    Joined On
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 mt-2">
                    {formatDate(detailCustomer.createdAt)}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 text-xs text-slate-600 space-y-1">
                <p>
                  <strong className="text-slate-800">Phone:</strong>{" "}
                  {detailCustomer.phone || "—"}
                </p>
                <p>
                  <strong className="text-slate-800">Address:</strong>{" "}
                  {[
                    detailCustomer.address,
                    detailCustomer.city,
                    detailCustomer.state,
                    detailCustomer.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </p>
              </div>

              <div>
                <h4 className="text-sm font-extrabold text-slate-900 mb-2">
                  Order History
                </h4>
                {loadingDetail ? (
                  <p className="text-xs text-slate-500 py-4">
                    Loading orders...
                  </p>
                ) : detailOrders.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    This customer has not placed any orders yet.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-2xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
                          <th className="py-2.5 px-3">Order</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailOrders.map((o) => (
                          <tr key={o._id}>
                            <td className="py-2.5 px-3 font-mono font-bold">
                              #{o._id.slice(-8).toUpperCase()}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {formatDate(o.createdAt)}
                            </td>
                            <td className="py-2.5 px-3 font-semibold">
                              {o.orderStatus} · {o.paymentStatus}
                            </td>
                            <td className="py-2.5 px-3 text-right font-extrabold tabular-nums">
                              {formatCurrency(o.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Update Confirmation */}
      {statusTarget && (() => {
        const meta = STATUS_ACTION_META[statusTarget.label] || STATUS_ACTION_META.deactivated;
        const StatusIcon = meta.Icon;
        return (
          <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
              <div className={`flex items-center gap-2 ${meta.iconColor}`}>
                <StatusIcon className="h-5 w-5" />
                <h3 className="text-lg font-extrabold text-slate-900">
                  {meta.title}
                </h3>
              </div>
              <p className="text-sm text-slate-600">
                Are you sure you want to mark{" "}
                <strong className="text-slate-900">
                  {statusTarget.customer.name}
                </strong>{" "}
                ({statusTarget.customer.email}) as{" "}
                <span className="font-semibold text-slate-800">
                  {statusTarget.label}
                </span>
                ?
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => setStatusTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={handleStatusConfirm}
                  className={`px-4 py-2 rounded-xl ${meta.buttonClass} disabled:opacity-60 text-white text-sm font-bold cursor-pointer`}
                >
                  {updatingStatus ? meta.loadingLabel : meta.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-600">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Delete Customer Account?
              </h3>
            </div>
            <p className="text-sm text-slate-600">
              Permanently delete{" "}
              <strong className="text-slate-900">{deleteTarget.name}</strong> (
              {deleteTarget.email})? This removes their account, cart, and
              wishlist.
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
