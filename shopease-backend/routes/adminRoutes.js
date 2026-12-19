import express from "express";

import {
  adminLogin,
    verifyAdminLoginOTP,

  adminLogout,
  adminTabClosing,
  getAdminMe,
  updateAdminProfile,
  getDashboardStats,
  getAdmins,
  createAdmin,
  deleteAdmin,
  deleteUser,
  getCustomerDetails,
  updateCustomerStatus,
  getAdminActivityLogs,
  getStoreSettings,
  updateStoreSettings,
} from "../controllers/adminController.js";

import { protectAdmin } from "../middleware/authMiddleware.js";
import {
  authRateLimiter,
  tabClosingRateLimiter,
} from "../middleware/securityMiddleware.js";

const router = express.Router();

// Admin authentication
router.post("/login", authRateLimiter, adminLogin);
router.post("/logout", protectAdmin, adminLogout);
router.post(
  "/tab-closing",
  tabClosingRateLimiter,
  express.text({ type: "text/plain", limit: "16kb" }),
  adminTabClosing
);
router.get("/me", protectAdmin, getAdminMe);
router.put("/profile", protectAdmin, updateAdminProfile);

router.post(
  "/verify-login-otp",
  authRateLimiter,
  verifyAdminLoginOTP
);

// Admin dashboard
router.get("/dashboard", protectAdmin, getDashboardStats);

// Admin activity logs
router.get("/activity-logs", protectAdmin, getAdminActivityLogs);

// Store settings
router.get("/settings", protectAdmin, getStoreSettings);
router.put("/settings", protectAdmin, updateStoreSettings);

// Admin accounts management
router.get("/admins", protectAdmin, getAdmins);
router.post("/admins", protectAdmin, createAdmin);
router.delete("/admins/:id", protectAdmin, deleteAdmin);

// Customer management
router.get("/users/:id", protectAdmin, getCustomerDetails);
router.patch("/users/:id/status", protectAdmin, updateCustomerStatus);
router.delete("/users/:id", protectAdmin, deleteUser);

export default router;
