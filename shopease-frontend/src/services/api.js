import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Clear stale session & notify AuthContext when protected requests fail with 401/403
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    const isAuthAttempt =
      url.includes("/auth/login") ||
      url.includes("/auth/verify-login-otp") ||
      url.includes("/auth/register") ||
      url.includes("/auth/verify-register-otp") ||
      url.includes("/admin/login") ||
      url.includes("/admin/verify-login-otp");

    if ((status === 401 || status === 403) && !isAuthAttempt) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("admin");
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("auth:unauthorized", {
            detail: {
              message:
                error.response?.data?.message ||
                "Your session expired. Please sign in again.",
            },
          })
        );
      }
    }

    return Promise.reject(error);
  }
);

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

const responseCache = new Map();
const inflightRequests = new Map();

const buildCacheKey = (url, params) => {
  if (!params || typeof params !== "object") return url;
  const sortedEntries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([a], [b]) => a.localeCompare(b));

  if (sortedEntries.length === 0) return url;
  const search = new URLSearchParams(
    sortedEntries.map(([k, v]) => [k, String(v)])
  ).toString();
  return `${url}?${search}`;
};

/**
 * Deduplicate concurrent GET requests and cache responses in memory for `ttl` ms.
 */
export const cachedGet = async (
  url,
  config = {},
  { ttl = 30000, force = false } = {}
) => {
  const key = buildCacheKey(url, config?.params);
  const now = Date.now();

  if (!force) {
    const cached = responseCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.response;
    }
  }

  if (inflightRequests.has(key)) {
    return inflightRequests.get(key);
  }

  const requestPromise = api
    .get(url, config)
    .then((response) => {
      responseCache.set(key, {
        response,
        expiresAt: Date.now() + ttl,
      });
      return response;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, requestPromise);
  return requestPromise;
};

export const invalidateCache = (prefix) => {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
    }
  }
};

export default api;

