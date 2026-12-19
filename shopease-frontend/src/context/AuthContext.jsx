

import { useEffect, useState } from "react";
import api, { invalidateCache } from "../services/api";
import { AuthContext } from "./contexts";

// Convert MongoDB _id into id for frontend compatibility
const normalizeUser = (user) => {
  if (!user) return null;

  return {
    ...user,
    id: user._id || user.id,
  };
};

const getErrorMessage = (error, fallback) => {
  return (
    error.response?.data?.message ||
    error.message ||
    fallback
  );
};

const readStoredAccount = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? normalizeUser(JSON.parse(raw)) : null;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
};

const clearStoredSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("admin");
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);

  const applyAccountState = (account, isAdminAccount = false) => {
    if (!account) {
      setUser(null);
      setAdmin(null);
      return;
    }

    if (isAdminAccount) {
      setAdmin(account);
      setUser(null);
      localStorage.setItem("admin", JSON.stringify(account));
      localStorage.removeItem("user");
    } else {
      setUser(account);
      setAdmin(null);
      localStorage.setItem("user", JSON.stringify(account));
      localStorage.removeItem("admin");
    }
  };

  // Save session only after successful OTP verification
  const saveSession = (userData, token, isAdminAccount = false) => {
    const formattedUser = normalizeUser(userData);

    if (!formattedUser || !token) {
      throw new Error("Authentication data not received from backend");
    }

    localStorage.setItem("token", token);
    applyAccountState(formattedUser, isAdminAccount);

    return formattedUser;
  };

  // Verify existing session when app loads
  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setUser(null);
        setAdmin(null);
        localStorage.removeItem("user");
        localStorage.removeItem("admin");
        setInitializing(false);
        return;
      }

      try {
        const cachedAdmin = readStoredAccount("admin");
        const isAdminSession = Boolean(cachedAdmin);

        const endpoint = isAdminSession
          ? "/admin/me"
          : "/auth/me";

        const { data } = await api.get(endpoint);

        if (!data || typeof data !== "object") {
          throw new Error("Unexpected server response");
        }

        const currentAccount = normalizeUser(
          isAdminSession ? data.admin : data.user
        );

        if (!currentAccount) {
          throw new Error("Session is invalid");
        }

        applyAccountState(currentAccount, isAdminSession);
      } catch (error) {
        console.error("Session verification failed:", error);

        const status = error.response?.status;

        if (
          status === 401 ||
          status === 403 ||
          error.message === "Session is invalid"
        ) {
          clearStoredSession();
          setUser(null);
          setAdmin(null);
        } else {
          // Keep stored token and cached account on network/proxy/5xx errors
          // so users aren't logged out when the backend server is down.
          const cachedAdmin = readStoredAccount("admin");
          const cachedUser = readStoredAccount("user");

          setAdmin(cachedAdmin);
          setUser(cachedAdmin ? null : cachedUser);
        }
      } finally {
        setInitializing(false);
      }
    };

    verifySession();
  }, []);

  // Clear session automatically if backend returns 401/403 on a protected request
  useEffect(() => {
    const handleUnauthorized = () => {
      clearStoredSession();
      sessionStorage.removeItem("lastOrderReceipt");
      invalidateCache();
      setUser(null);
      setAdmin(null);
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, []);

  // Sync login/logout across browser tabs
  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key === "token" && !event.newValue) {
        setUser(null);
        setAdmin(null);
        return;
      }

      if (
        event.key === "token" ||
        event.key === "user" ||
        event.key === "admin"
      ) {
        const token = localStorage.getItem("token");

        if (!token) {
          setUser(null);
          setAdmin(null);
          return;
        }

        const cachedAdmin = readStoredAccount("admin");
        const cachedUser = readStoredAccount("user");

        setAdmin(cachedAdmin);
        setUser(cachedAdmin ? null : cachedUser);
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // USER LOGIN: Password check and send OTP
  const login = async (email, password) => {
    setLoading(true);

    try {
      const { data } = await api.post("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });

      if (!data.requiresOTP) {
        throw new Error("Login OTP was not requested by backend");
      }

      return {
        requiresOTP: true,
        email: data.email || email.trim().toLowerCase(),
        message: data.message || "OTP sent to your email",
      };
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Login failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // USER LOGIN: Verify OTP and create session
  const verifyLoginOTP = async (email, otp) => {
    setLoading(true);

    try {
      const { data } = await api.post("/auth/verify-login-otp", {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });

      if (!data.user || !data.token) {
        throw new Error("User session not received");
      }

      let account = saveSession(data.user, data.token);

      try {
        const profileRes = await api.get("/auth/me");

        if (profileRes.data?.user) {
          account = saveSession(profileRes.data.user, data.token);
        }
      } catch {
        // Keep basic user data if profile request fails
      }

      return account;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "OTP verification failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // ADMIN LOGIN: Password check and send OTP
  const adminLogin = async (email, password, forceLogin = false) => {
    setLoading(true);

    try {
      const { data } = await api.post("/admin/login", {
        email: email.trim().toLowerCase(),
        password,
        forceLogin,
      });

      if (!data.requiresOTP) {
        throw new Error("Admin OTP was not requested by backend");
      }

      return {
        requiresOTP: true,
        email: data.email || email.trim().toLowerCase(),
        message: data.message || "Admin OTP sent to your email",
      };
    } catch (error) {
      // Preserve 409 status for existing admin session conflict UI
      if (error.response?.status === 409) {
        throw error;
      }

      throw new Error(
        getErrorMessage(error, "Admin login failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // ADMIN LOGIN: Verify OTP and create admin session
  const verifyAdminLoginOTP = async (email, otp) => {
    setLoading(true);

    try {
      const { data } = await api.post("/admin/verify-login-otp", {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });

      const loggedInAdmin = data.admin;

      if (!loggedInAdmin || !data.token) {
        throw new Error("Admin session not received");
      }

      let account = saveSession(loggedInAdmin, data.token, true);

      try {
        const profileRes = await api.get("/admin/me");

        const fullAdmin = profileRes.data?.admin;

        if (fullAdmin) {
          account = saveSession(fullAdmin, data.token, true);
        }
      } catch {
        // Keep basic admin data if profile request fails
      }

      return account;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Admin OTP verification failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // REGISTER: Send OTP instead of creating account immediately
  const register = async (name, email, password) => {
    setLoading(true);

    try {
      const { data } = await api.post("/auth/register", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      if (!data.requiresOTP) {
        throw new Error("Registration OTP was not requested by backend");
      }

      return {
        requiresOTP: true,
        email: data.email || email.trim().toLowerCase(),
        message: data.message || "Registration OTP sent to your email",
      };
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Registration failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // REGISTER: Verify OTP and create account
  const verifyRegisterOTP = async (email, otp) => {
    setLoading(true);

    try {
      const { data } = await api.post("/auth/verify-register-otp", {
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
      });

      if (!data.user || !data.token) {
        throw new Error("Registration session not received");
      }

      let account = saveSession(data.user, data.token);

      try {
        const profileRes = await api.get("/auth/me");

        if (profileRes.data?.user) {
          account = saveSession(profileRes.data.user, data.token);
        }
      } catch {
        // Keep basic account data if profile request fails
      }

      return account;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Registration OTP failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // Update Profile
  const updateProfile = async (updatedData) => {
    if (!user && !admin) {
      throw new Error("Please login first");
    }

    setLoading(true);

    try {
      const isAdminSession = Boolean(admin);
      const endpoint = isAdminSession ? "/admin/profile" : "/users/profile";
      const { data } = await api.put(endpoint, updatedData);

      const updatedAccount = normalizeUser(
        isAdminSession ? data.admin : data.user
      );

      if (!updatedAccount) {
        throw new Error("Updated profile not received");
      }

      if (isAdminSession) {
        setAdmin(updatedAccount);
        localStorage.setItem("admin", JSON.stringify(updatedAccount));
      } else {
        setUser(updatedAccount);
        localStorage.setItem("user", JSON.stringify(updatedAccount));
      }

      return updatedAccount;
    } catch (error) {
      throw new Error(
        getErrorMessage(error, "Profile update failed"),
        { cause: error }
      );
    } finally {
      setLoading(false);
    }
  };

  // User Logout
  const logout = () => {
    setUser(null);
    setAdmin(null);
    clearStoredSession();
    sessionStorage.removeItem("lastOrderReceipt");
    invalidateCache();
  };

  // Admin Logout
  const adminLogout = async () => {
    const token = localStorage.getItem("token");

    if (token) {
      try {
        await api.post("/admin/logout");
      } catch {
        // Clear local session even if server session expired
      }
    }

    setAdmin(null);
    setUser(null);
    clearStoredSession();
    sessionStorage.removeItem("lastOrderReceipt");
    invalidateCache();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        initializing,
        loading,

        login,
        verifyLoginOTP,

        adminLogin,
        verifyAdminLoginOTP,

        register,
        verifyRegisterOTP,

        logout,
        adminLogout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
