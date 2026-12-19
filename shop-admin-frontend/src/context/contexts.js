import { createContext, useContext } from "react";

export const AuthContext = createContext(null);
export const ToastContext = createContext(null);
export const AdminSearchContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function useAdminSearch() {
  const ctx = useContext(AdminSearchContext);
  if (!ctx) throw new Error("useAdminSearch must be used within AdminLayout");
  return ctx;
}
