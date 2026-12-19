import express from "express";

import {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  requestOrderReturn,
  rateOrderProduct,
  getAllOrders,
  getAdminOrderById,
  updateOrderStatus,
} from "../controllers/orderController.js";

import { protectAdmin, protectUser } from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin routes (before /:id to avoid shadowing)
router.get("/admin/all", protectAdmin, getAllOrders);
router.get("/admin/:id", protectAdmin, getAdminOrderById);
router.put("/admin/:id/status", protectAdmin, updateOrderStatus);

// Customer routes
router.post("/", protectUser, createOrder);
router.get("/my-orders", protectUser, getMyOrders);
router.put("/:id/cancel", protectUser, cancelMyOrder);
router.put("/:id/return", protectUser, requestOrderReturn);
router.post("/:id/rate", protectUser, rateOrderProduct);
router.get("/:id", protectUser, getOrderById);

export default router;
