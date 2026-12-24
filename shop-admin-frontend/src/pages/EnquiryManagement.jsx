import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Eye,
  Trash2,
  X,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Mail,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import api, { formatDate, getErrorMessage } from "../services/api";
import { useToast } from "../context/contexts";

const ENQUIRY_STATUS_META = {
  NEW: {
    label: "New",
    cls: "bg-amber-50 text-amber-800 border border-amber-200",
  },
  IN_PROGRESS: {
    label: "In Progress",
    cls: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  RESOLVED: {
    label: "Resolved",
    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
};

const SUMMARY_TABS = [
  { key: "ALL", label: "All Enquiries" },
  { key: "NEW", label: "New" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "RESOLVED", label: "Resolved" },
];

export default function EnquiryManagement() {
  const toast = useToast();

  const [enquiries, setEnquiries] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    NEW: 0,
    IN_PROGRESS: 0,
    RESOLVED: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [statusDraft, setStatusDraft] = useState("NEW");
  const [noteDraft, setNoteDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/enquiries/admin/all", {
        params: {
          search: search.trim(),
          status: statusFilter,
          page,
          limit: 12,
        },
      });
      const nextTotalPages = Math.max(1, data.totalPages || 1);
      setEnquiries(data.enquiries || []);
      setCounts(
        data.counts || {
          all: data.total || 0,
          NEW: 0,
          IN_PROGRESS: 0,
          RESOLVED: 0,
        }
      );
      setTotal(data.total || 0);
      setTotalPages(nextTotalPages);
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load enquiries"));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const delay = search.trim() ? 250 : 0;
    const timer = setTimeout(() => {
      loadEnquiries();
    }, delay);
    return () => clearTimeout(timer);
  }, [loadEnquiries, search]);

  const openDetails = (enquiry) => {
    setSelectedEnquiry(enquiry);
    setStatusDraft(enquiry.status || "NEW");
    setNoteDraft(enquiry.adminNote || "");
  };

  const handleSaveUpdate = async (e) => {
    e.preventDefault();
    if (!selectedEnquiry || saving) return;

    setSaving(true);
    try {
      const { data } = await api.patch(
        `/enquiries/admin/${selectedEnquiry._id}`,
        {
          status: statusDraft,
          adminNote: noteDraft.trim(),
        }
      );
      toast.success("Enquiry updated");
      if (data?.enquiry) {
        setSelectedEnquiry(data.enquiry);
      }
      await loadEnquiries();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update enquiry"));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickResolve = async (enquiry) => {
    if (enquiry.status === "RESOLVED") return;
    try {
      await api.patch(`/enquiries/admin/${enquiry._id}`, {
        status: "RESOLVED",
      });
      toast.success(`Marked enquiry from ${enquiry.name} as resolved`);
      await loadEnquiries();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update enquiry status"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/enquiries/admin/${deleteTarget._id}`);
      toast.success(`Enquiry from "${deleteTarget.name}" deleted`);
      if (selectedEnquiry?._id === deleteTarget._id) {
        setSelectedEnquiry(null);
      }
      setDeleteTarget(null);
      await loadEnquiries();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to delete enquiry"));
    } finally {
      setDeleting(false);
    }
  };

  const getTabCount = (key) => {
    if (key === "ALL") return counts.all || 0;
    return counts[key] || 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Customer Enquiries
          </h2>
          <p className="text-sm text-slate-500">
            Messages sent by users from the Contact page ({counts.all || 0} total,{" "}
            {counts.NEW || 0} new).
          </p>
        </div>

        <button
          type="button"
          onClick={loadEnquiries}
          className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Status Filter Summary Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {SUMMARY_TABS.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                active
                  ? "bg-indigo-50 border-indigo-200 shadow-xs"
                  : "bg-white border-slate-200/90 hover:border-slate-300"
              }`}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {tab.label}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                {getTabCount(tab.key)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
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
            placeholder="Search by sender name, email, subject, or message..."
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
          <option value="ALL">All Statuses</option>
          <option value="NEW">New</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      {/* Enquiries Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        {error ? (
          <div className="p-8 text-center text-sm text-rose-700">{error}</div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading enquiries...
          </div>
        ) : enquiries.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <MessageSquare className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-700">
              No enquiries found
            </p>
            <p className="text-xs text-slate-500">
              Messages submitted from the storefront Contact page will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Sender</th>
                  <th className="py-3.5 px-4">Subject & Message</th>
                  <th className="py-3.5 px-4">Received</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {enquiries.map((enquiry) => {
                  const statusMeta =
                    ENQUIRY_STATUS_META[enquiry.status] ||
                    ENQUIRY_STATUS_META.NEW;

                  return (
                    <tr
                      key={enquiry._id}
                      className="hover:bg-indigo-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="flex items-start gap-3">
                          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {(enquiry.name || "U")[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900 truncate">
                                {enquiry.name}
                              </p>
                              {enquiry.user && (
                                <span
                                  title="Registered customer"
                                  className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200"
                                >
                                  <UserCheck className="h-2.5 w-2.5" />
                                  User
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 truncate">
                              {enquiry.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 align-top max-w-md">
                        <p className="font-bold text-slate-900 truncate">
                          {enquiry.subject || "General Enquiry"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                          {enquiry.message}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-top text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(enquiry.createdAt, true)}
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 align-top text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetails(enquiry)}
                            className="p-2 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="View & Manage Enquiry"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {enquiry.status !== "RESOLVED" && (
                            <button
                              type="button"
                              onClick={() => handleQuickResolve(enquiry)}
                              className="p-2 rounded-xl text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                              title="Mark as Resolved"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(enquiry)}
                            className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Enquiry"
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
              Page {page} of {totalPages} ({total} enquiries)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Enquiry Detail & Update Modal */}
      {selectedEnquiry && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold text-slate-900 truncate">
                  {selectedEnquiry.subject || "Customer Enquiry"}
                </h3>
                <p className="text-xs text-slate-500">
                  From {selectedEnquiry.name} · {selectedEnquiry.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEnquiry(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveUpdate}
              className="flex-1 overflow-y-auto p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-bold uppercase text-slate-400 text-[10px]">
                    Sender Details
                  </p>
                  <p className="font-bold text-slate-900 text-sm">
                    {selectedEnquiry.name}
                  </p>
                  <a
                    href={`mailto:${selectedEnquiry.email}?subject=${encodeURIComponent(
                      `Re: ${selectedEnquiry.subject || "Your ShopEase Enquiry"}`
                    )}`}
                    className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline font-medium"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {selectedEnquiry.email}
                  </a>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <p className="font-bold uppercase text-slate-400 text-[10px]">
                    Timeline
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    Received {formatDate(selectedEnquiry.createdAt, true)}
                  </p>
                  {selectedEnquiry.resolvedAt && (
                    <p className="text-emerald-700 font-medium">
                      Resolved {formatDate(selectedEnquiry.resolvedAt, true)}
                      {selectedEnquiry.resolvedBy?.name
                        ? ` by ${selectedEnquiry.resolvedBy.name}`
                        : ""}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Message
                </p>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {selectedEnquiry.message}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="NEW">New</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Internal Admin Note (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add follow-up notes or resolution details..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectedEnquiry(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="animate-modal bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-600">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Delete Enquiry?
              </h3>
            </div>
            <p className="text-sm text-slate-600">
              Permanently remove the enquiry from{" "}
              <strong className="text-slate-900">{deleteTarget.name}</strong> (
              {deleteTarget.email})? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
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
