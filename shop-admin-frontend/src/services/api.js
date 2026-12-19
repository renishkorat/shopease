import axios from "axios";

export const TOKEN_KEY = "shopease_admin_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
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

export const getErrorMessage = (error, fallback = "Something went wrong") =>
  error?.response?.data?.message || error?.message || fallback;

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

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const uploadAdminImage = async (endpoint, file) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Only JPG, PNG, WEBP, and GIF images are allowed");
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 5MB size limit`);
  }
  const { data } = await api.post(endpoint, file, {
    headers: { "Content-Type": file.type },
  });
  if (!data?.url) {
    throw new Error("Image upload did not return an image path");
  }
  return data.url;
};

export default api;
