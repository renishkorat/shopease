import { useCallback, useEffect, useState } from "react";
import api, { TOKEN_KEY } from "../services/api";
import { AuthContext } from "./contexts";

const ADMIN_KEY = "shopease_admin_profile";

const readCachedAdmin = () => {
  try {
    const raw = sessionStorage.getItem(ADMIN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    sessionStorage.removeItem(ADMIN_KEY);
    return null;
  }
};

const clearStoredAdminSession = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(ADMIN_KEY);
};

const isAuthError = (error) => {
  const status = error?.response?.status;
  return status === 401 || status === 403;
};

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);

  const [loading, setLoading] = useState(() =>
    Boolean(sessionStorage.getItem(TOKEN_KEY))
  );

  const [sessionNotice, setSessionNotice] = useState("");

  // Fetch Admin Session
  const fetchAdminSession = useCallback(async () => {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
      clearStoredAdminSession();
      setAdmin(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get("/admin/me");

      if (data?.success && data.admin) {
        sessionStorage.setItem(ADMIN_KEY, JSON.stringify(data.admin));
        setAdmin(data.admin);
        setSessionNotice("");
      } else if (data && typeof data === "object") {
        clearStoredAdminSession();
        setAdmin(null);
      } else {
        setAdmin((prev) => prev || readCachedAdmin());
      }
    } catch (error) {
      if (isAuthError(error)) {
        clearStoredAdminSession();
        setAdmin(null);
      } else {
        // Preserve session on network/proxy/5xx errors when server is down
        setAdmin((prev) => prev || readCachedAdmin());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Check Admin Session on Page Load
  useEffect(() => {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      clearStoredAdminSession();
      return undefined;
    }

    let cancelled = false;
    api
      .get("/admin/me")
      .then(({ data }) => {
        if (cancelled) return;
        if (data?.success && data.admin) {
          sessionStorage.setItem(ADMIN_KEY, JSON.stringify(data.admin));
          setAdmin(data.admin);
          setSessionNotice("");
        } else if (data && typeof data === "object") {
          clearStoredAdminSession();
          setAdmin(null);
        } else {
          setAdmin((prev) => prev || readCachedAdmin());
        }
      })
      .catch((error) => {
        if (cancelled) return;
        if (isAuthError(error)) {
          clearStoredAdminSession();
          setAdmin(null);
        } else {
          // Preserve session on network/proxy/5xx errors when server is down
          setAdmin((prev) => prev || readCachedAdmin());
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Handle Unauthorized Admin Session
  useEffect(() => {
    const handleUnauthorized = (event) => {
      clearStoredAdminSession();
      setAdmin(null);

      setSessionNotice(
        event.detail?.message ||
          "Your admin session has ended. Please log in."
      );
    };

    window.addEventListener("admin:unauthorized", handleUnauthorized);

    return () => {
      window.removeEventListener(
        "admin:unauthorized",
        handleUnauthorized
      );
    };
  }, []);

  // Release Admin Session When Tab Closes
  useEffect(() => {
    if (!admin) return undefined;

    let beaconSent = false;

    const envBase = import.meta.env.VITE_API_URL || "/api";

    const isLocalViteProxy =
      typeof window !== "undefined" &&
      ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
      envBase.startsWith("http://localhost:5000");

    const baseUrl = (
      isLocalViteProxy ? "/api" : envBase
    ).replace(/\/$/, "");

    const endpoint = `${baseUrl}/admin/tab-closing`;

    const notifyTabClosing = () => {
      if (beaconSent) return;

      const token = sessionStorage.getItem(TOKEN_KEY);

      if (!token) return;

      beaconSent = true;

      const payload = JSON.stringify({ token });

      const sent =
        typeof navigator.sendBeacon === "function" &&
        navigator.sendBeacon(
          endpoint,
          new Blob([payload], {
            type: "text/plain",
          })
        );

      if (!sent) {
        fetch(endpoint, {
          method: "POST",
          keepalive: true,
          headers: {
            "Content-Type": "text/plain",
          },
          body: payload,
        }).catch(() => {});
      }
    };

    const handlePageShow = () => {
      beaconSent = false;
    };

    window.addEventListener("pagehide", notifyTabClosing);
    window.addEventListener("beforeunload", notifyTabClosing);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("pagehide", notifyTabClosing);
      window.removeEventListener("beforeunload", notifyTabClosing);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [admin]);

  // Admin Login: Verify Password and Send OTP
  const adminLogin = async (
    email,
    password,
    forceLogin = false
  ) => {
    const { data } = await api.post("/admin/login", {
      email,
      password,
      forceLogin,
    });

    // OTP is required before login completes
    if (data?.requiresOTP) {
      return data;
    }

    // Do not allow login without OTP verification
    throw new Error(
      data?.message || "Admin OTP verification is required."
    );
  };

  // Verify Admin Login OTP
  const verifyAdminLoginOTP = async (email, otp) => {
    const { data } = await api.post(
      "/admin/verify-login-otp",
      {
        email,
        otp,
      }
    );

    if (!data?.token || !data?.admin) {
      throw new Error(
        data?.message || "Admin OTP verification failed."
      );
    }

    sessionStorage.setItem(TOKEN_KEY, data.token);
    sessionStorage.setItem(ADMIN_KEY, JSON.stringify(data.admin));

    setAdmin(data.admin);
    setSessionNotice("");

    return data;
  };

  // Admin Logout
  const logout = async ({ skipApi = false } = {}) => {
    try {
      if (!skipApi) {
        await api.post("/admin/logout");
      }
    } catch {
      // Clear local session even if server session has expired
    } finally {
      clearStoredAdminSession();
      setAdmin(null);
    }
  };

  // Refresh Admin Profile
  const refreshProfile = async () => {
    await fetchAdminSession();
  };

  // Clear Session Notice
  const clearSessionNotice = () => {
    setSessionNotice("");
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,

        isAuthenticated: Boolean(admin),

        sessionNotice,
        clearSessionNotice,

        adminLogin,
        verifyAdminLoginOTP,

        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
