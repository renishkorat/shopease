import { useCallback, useEffect, useState } from "react";
import {
  User,
  Shield,
  Store,
  Activity,
  Plus,
  Trash2,
} from "lucide-react";
import api, { formatDate, getErrorMessage } from "../services/api";
import { useAuth, useToast } from "../context/contexts";

export default function AdminSettings() {
  const { admin, refreshProfile } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState("profile");

  // Profile
  const [profileForm, setProfileForm] = useState({
    name: admin?.name || "",
    phone: admin?.phone || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Admin Team
  const [admins, setAdmins] = useState([]);
  const [newAdmin, setNewAdmin] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  // Store Settings
  const [storeForm, setStoreForm] = useState({
    storeName: "ShopEase",
    supportEmail: "",
    supportPhone: "",
    storeAddress: "",
    currency: "INR",
    currencySymbol: "₹",
    freeShippingThreshold: 999,
    shippingFee: 49,
    lowStockThreshold: 10,
    taxRate: 0,
    maintenanceMode: false,
  });
  const [savingStore, setSavingStore] = useState(false);

  // Activity Logs
  const [logs, setLogs] = useState([]);
  const [logModule, setLogModule] = useState("all");
  const [logPage, setLogPage] = useState(1);
  const [logTotalPages, setLogTotalPages] = useState(1);

  const loadAdmins = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/admins");
      setAdmins(data.admins || []);
    } catch {
      // Ignore if unauthorized
    }
  }, []);

  const loadStoreSettings = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/settings");
      if (data?.settings) {
        setStoreForm((prev) => ({ ...prev, ...data.settings }));
      }
    } catch {
      // Defaults remain
    }
  }, []);

  const loadActivityLogs = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/activity-logs", {
        params: { module: logModule, page: logPage, limit: 15 },
      });
      setLogs(data.logs || []);
      setLogTotalPages(Math.max(1, data.totalPages || 1));
    } catch {
      setLogs([]);
    }
  }, [logModule, logPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (tab === "team") loadAdmins();
      if (tab === "store") loadStoreSettings();
      if (tab === "logs") loadActivityLogs();
    }, 0);
    return () => clearTimeout(timer);
  }, [tab, loadAdmins, loadStoreSettings, loadActivityLogs]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmedName = profileForm.name.trim();
    const trimmedPhone = profileForm.phone.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      toast.error("Name must be between 2 and 100 characters");
      return;
    }
    if (trimmedPhone && !/^[0-9]{10}$/.test(trimmedPhone)) {
      toast.error("Phone number must be 10 digits");
      return;
    }
    setSavingProfile(true);
    try {
      await api.put("/admin/profile", {
        name: trimmedName,
        phone: trimmedPhone,
      });
      await refreshProfile();
      toast.success("Admin profile updated");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update profile"));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    const trimmedName = newAdmin.name.trim();
    const trimmedEmail = newAdmin.email.trim().toLowerCase();
    const trimmedPhone = newAdmin.phone.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      toast.error("Admin name must be between 2 and 100 characters");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (trimmedPhone && !/^[0-9]{10}$/.test(trimmedPhone)) {
      toast.error("Phone number must be 10 digits");
      return;
    }
    if (
      newAdmin.password.trim().length < 6 ||
      newAdmin.password.length > 128
    ) {
      toast.error("Password must be 6 to 128 characters (not spaces only)");
      return;
    }

    setCreatingAdmin(true);
    try {
      await api.post("/admin/admins", {
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        password: newAdmin.password,
      });
      toast.success(`Created admin ${trimmedEmail}`);
      setNewAdmin({ name: "", email: "", phone: "", password: "" });
      await loadAdmins();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create admin"));
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleDeleteAdmin = async (target) => {
    if (
      !window.confirm(
        `Are you sure you want to remove administrator "${target.email}"?`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/admin/admins/${target._id}`);
      toast.success(`Removed admin ${target.email}`);
      await loadAdmins();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to remove admin"));
    }
  };

  const handleSaveStoreSettings = async (e) => {
    e.preventDefault();
    const trimmedStoreName = String(storeForm.storeName || "").trim();
    const trimmedSupportEmail = String(storeForm.supportEmail || "")
      .trim()
      .toLowerCase();
    const trimmedSupportPhone = String(storeForm.supportPhone || "").trim();
    const trimmedAddress = String(storeForm.storeAddress || "").trim();

    if (trimmedStoreName.length < 2 || trimmedStoreName.length > 100) {
      toast.error("Store name must be between 2 and 100 characters");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedSupportEmail)) {
      toast.error("Please enter a valid support email address");
      return;
    }
    if (trimmedSupportPhone && !/^[0-9]{10}$/.test(trimmedSupportPhone)) {
      toast.error("Support phone must be 10 digits");
      return;
    }
    if (trimmedAddress.length > 300) {
      toast.error("Store address cannot exceed 300 characters");
      return;
    }

    const freeThreshold =
      storeForm.freeShippingThreshold === ""
        ? Number.NaN
        : Number(storeForm.freeShippingThreshold);
    const fee =
      storeForm.shippingFee === "" ? Number.NaN : Number(storeForm.shippingFee);
    const lowStock =
      storeForm.lowStockThreshold === ""
        ? Number.NaN
        : Number(storeForm.lowStockThreshold);

    if (!Number.isFinite(freeThreshold) || freeThreshold < 0) {
      toast.error("Free shipping threshold must be 0 or greater");
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      toast.error("Shipping fee must be 0 or greater");
      return;
    }
    if (!Number.isInteger(lowStock) || lowStock < 1) {
      toast.error("Low stock threshold must be a whole number (1 or greater)");
      return;
    }

    setSavingStore(true);
    try {
      const { data } = await api.put("/admin/settings", {
        ...storeForm,
        storeName: trimmedStoreName,
        supportEmail: trimmedSupportEmail,
        supportPhone: trimmedSupportPhone,
        storeAddress: trimmedAddress,
        freeShippingThreshold: freeThreshold,
        shippingFee: fee,
        lowStockThreshold: lowStock,
      });
      setStoreForm((prev) => ({ ...prev, ...data.settings }));
      toast.success("Store settings saved");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save store settings"));
    } finally {
      setSavingStore(false);
    }
  };

  const TABS = [
    { id: "profile", label: "Profile", icon: User },
    { id: "team", label: "Admin Accounts", icon: Shield },
    { id: "store", label: "Store Settings", icon: Store },
    { id: "logs", label: "Activity Logs", icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Admin Profile &amp; Settings
          </h2>
          <p className="text-sm text-slate-500">
            Manage your admin credentials, active session, store defaults, and audit logs.
          </p>
        </div>
      </div>

      {/* Pill Tab Bar */}
      <div className="inline-flex flex-wrap gap-2 p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Profile */}
      {tab === "profile" && (
        <div className="max-w-2xl">
          <form
            noValidate
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4"
          >
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <User className="h-4.5 w-4.5 text-indigo-600" />
              Administrator Profile
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Email (Read-Only)
              </label>
              <input
                type="email"
                value={admin?.email || ""}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={profileForm.name}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm((p) => ({ ...p, phone: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
              <p>
                <strong className="text-slate-800">
                  Rolling Session Expiry:
                </strong>{" "}
                {admin?.activeSessionExpiresAt
                  ? formatDate(admin.activeSessionExpiresAt, true)
                  : "Active (60 min sliding window)"}
              </p>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-indigo-500/20"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Admin Team */}
      {tab === "team" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            noValidate
            onSubmit={handleCreateAdmin}
            className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3 h-fit"
          >
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" />
              Create Admin Account
            </h3>
            <input
              type="text"
              placeholder="Name"
              value={newAdmin.name}
              onChange={(e) =>
                setNewAdmin((p) => ({ ...p, name: e.target.value }))
              }
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="email"
              placeholder="Email"
              value={newAdmin.email}
              onChange={(e) =>
                setNewAdmin((p) => ({ ...p, email: e.target.value }))
              }
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="number"
              placeholder="Phone (optional)"
              value={newAdmin.phone}
              onChange={(e) =>
                setNewAdmin((p) => ({ ...p, phone: e.target.value })) 
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <input
              type="password"
              minLength={6}
              maxLength={128}
              placeholder="Initial Password (min 6 chars)"
              value={newAdmin.password}
              onChange={(e) =>
                setNewAdmin((p) => ({ ...p, password: e.target.value }))
              }
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={creatingAdmin}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20"
            >
              {creatingAdmin ? "Creating..." : "Create Admin"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3.5 px-4">Admin</th>
                  <th className="py-3.5 px-4">Phone</th>
                  <th className="py-3.5 px-4">Created</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admins.map((a) => (
                  <tr key={a._id} className="hover:bg-indigo-50/30">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{a.name}</p>
                      <p className="text-xs text-slate-500">{a.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {a.phone || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {formatDate(a.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {String(a._id) === String(admin?._id || admin?.id) ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Current
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDeleteAdmin(a)}
                          className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete Admin"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Store Settings */}
      {tab === "store" && (
        <form
          noValidate
          onSubmit={handleSaveStoreSettings}
          className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4 max-w-3xl"
        >
          <h3 className="text-base font-extrabold text-slate-900">
            Store Configuration
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Store Name
              </label>
              <input
                type="text"
                value={storeForm.storeName}
                onChange={(e) =>
                  setStoreForm((p) => ({ ...p, storeName: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Support Email
              </label>
              <input
                type="email"
                value={storeForm.supportEmail}
                onChange={(e) =>
                  setStoreForm((p) => ({ ...p, supportEmail: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Support Phone
              </label>
              <input
                type="text"
                value={storeForm.supportPhone}
                onChange={(e) =>
                  setStoreForm((p) => ({ ...p, supportPhone: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Free Shipping Threshold (₹)
              </label>
              <input
                type="number"
                min="0"
                value={storeForm.freeShippingThreshold}
                onChange={(e) =>
                  setStoreForm((p) => ({
                    ...p,
                    freeShippingThreshold: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Standard Shipping Fee (₹)
              </label>
              <input
                type="number"
                min="0"
                value={storeForm.shippingFee}
                onChange={(e) =>
                  setStoreForm((p) => ({
                    ...p,
                    shippingFee: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Low Stock Alert Threshold
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={storeForm.lowStockThreshold}
                onChange={(e) =>
                  setStoreForm((p) => ({
                    ...p,
                    lowStockThreshold: e.target.value,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Store Address
            </label>
            <input
              type="text"
              value={storeForm.storeAddress}
              onChange={(e) =>
                setStoreForm((p) => ({ ...p, storeAddress: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingStore}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-indigo-500/20"
          >
            {savingStore ? "Saving..." : "Save Store Settings"}
          </button>
        </form>
      )}

      {/* Tab 4: Activity Logs */}
      {tab === "logs" && (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h3 className="text-base font-extrabold text-slate-900">
              Admin Audit &amp; Activity Logs
            </h3>
            <select
              value={logModule}
              onChange={(e) => {
                setLogModule(e.target.value);
                setLogPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Modules</option>
              <option value="auth">Authentication</option>
              <option value="product">Products</option>
              <option value="category">Categories</option>
              <option value="coupon">Coupons</option>
              <option value="order">Orders</option>
              <option value="customer">Customers</option>
              <option value="deal">Deals</option>
              <option value="admin">Admins</option>
              <option value="settings">Settings</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Admin</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-slate-400"
                    >
                      No activity logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log._id} className="hover:bg-indigo-50/30">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDate(log.createdAt, true)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {log.adminName || log.adminEmail}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 uppercase font-bold">
                          {log.module}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {log.details}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {logTotalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
              <span className="font-medium">
                Page {logPage} of {logTotalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={logPage <= 1}
                  onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={logPage >= logTotalPages}
                  onClick={() =>
                    setLogPage((p) => Math.min(logTotalPages, p + 1))
                  }
                  className="px-3 py-1 rounded-xl bg-white border border-slate-200 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
