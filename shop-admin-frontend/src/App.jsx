import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLayout from "./layouts/AdminLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ProductManagement from "./pages/ProductManagement";
import CategoryManagement from "./pages/CategoryManagement";
import OrderManagement from "./pages/OrderManagement";
import CustomerManagement from "./pages/CustomerManagement";
import EnquiryManagement from "./pages/EnquiryManagement";
import CouponManagement from "./pages/CouponManagement";
import DealManagement from "./pages/DealManagement";
import InventoryManagement from "./pages/InventoryManagement";
import Analytics from "./pages/Analytics";
import AdminSettings from "./pages/AdminSettings";

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AdminLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/products" element={<ProductManagement />} />
                <Route path="/categories" element={<CategoryManagement />} />
                <Route path="/orders" element={<OrderManagement />} />
                <Route path="/customers" element={<CustomerManagement />} />
                <Route path="/enquiries" element={<EnquiryManagement />} />
                <Route path="/coupons" element={<CouponManagement />} />
                <Route path="/deals" element={<DealManagement />} />
                <Route path="/inventory" element={<InventoryManagement />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/settings" element={<AdminSettings />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
