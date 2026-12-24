import axios from "axios";

export const TOKEN_KEY = "shopease_admin_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 45000,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";

    // Automatically clear stale token & notify app when protected admin requests return 401/403
    if ((status === 401 || status === 403) && !url.includes("/admin/login")) {
      sessionStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(
        new CustomEvent("admin:unauthorized", {
          detail: {
            message:
              error.response?.data?.message ||
              "Session expired or unauthorized. Please log in again.",
          },
        })
      );
    }

    return Promise.reject(error);
  }
);

export const formatCurrency = (amount, symbol = "₹") => {
  const num = Math.round(Number(amount) || 0);
  return `${symbol}${num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
};

export const formatDate = (dateValue, includeTime = false) => {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime && { hour: "2-digit", minute: "2-digit" }),
  });
};

export const getErrorMessage = (error, fallback = "Something went wrong") => {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === "ECONNABORTED" || /timeout/i.test(error?.message || "")) {
    return "Request timed out. The server may be waking up or slow — please try again.";
  }
  if (error?.code === "ERR_NETWORK" && !error?.response) {
    return "Cannot connect to the backend server. Please verify the server is running.";
  }
  return error?.message || fallback;
};

export const resolveMediaUrl = (url) => {
  if (!url) return "";
  if (url.startsWith("/api/") && import.meta.env.VITE_API_URL) {
    const apiBase = import.meta.env.VITE_API_URL.replace(/\/+$/, "");
    if (/^https?:\/\//i.test(apiBase)) {
      const origin = apiBase.replace(/\/api$/i, "");
      return `${origin}${url}`;
    }
  }
  return url;
};

export default api;
