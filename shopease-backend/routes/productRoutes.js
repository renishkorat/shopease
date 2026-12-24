import express from "express";

import {
  getProducts,
  getAdminProducts,
  getInventorySummary,
  getProductById,
  getProductReviews,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../controllers/productController.js";

import { protectAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin protected routes (place static /admin/* before /:id)
router.get("/admin/all", protectAdmin, getAdminProducts);
router.get("/admin/inventory-summary", protectAdmin, getInventorySummary);
router.post("/", protectAdmin, createProduct);
router.put("/:id", protectAdmin, updateProduct);
router.delete("/:id", protectAdmin, deleteProduct);

// Public routes
router.get("/", getProducts);
router.get("/:id/reviews", getProductReviews);
router.get("/:id", getProductById);

export default router;
