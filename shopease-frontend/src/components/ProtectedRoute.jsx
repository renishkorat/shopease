

import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Loader from "./Loader";

export default function ProtectedRoute() {
  const { user, initializing } = useAuth();

  if (initializing) {
    return <Loader />;
  }

  // Normal User Protected Routes
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
