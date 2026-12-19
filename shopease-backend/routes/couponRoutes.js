import express from "express";

import {
  getCoupons,
  getAdminCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateCoupon,
} from "../controllers/couponController.js";

import { protectAdmin, protectUser } from "../middleware/authMiddleware.js";
import { couponValidateRateLimiter } from "../middleware/securityMiddleware.js";

const router = express.Router();

// Public route
router.get("/", getCoupons);

// Customer route
router.post("/validate", protectUser, couponValidateRateLimiter, validateCoupon);

// Admin routes
router.get("/admin/all", protectAdmin, getAdminCoupons);
router.post("/", protectAdmin, createCoupon);
router.put("/:id", protectAdmin, updateCoupon);
router.delete("/:id", protectAdmin, deleteCoupon);

export default router;
