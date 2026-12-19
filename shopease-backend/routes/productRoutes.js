import express from "express";

import {
  getProducts,
  getAdminProducts,
  getProductById,
  getProductReviews,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
} from "../controllers/productController.js";

import { protectAdmin } from "../middleware/authMiddleware.js";
import { ALLOWED_IMAGE_MIME_TYPES } from "../utils/imageUpload.js";

const router = express.Router();

// Admin protected routes (place static /admin/* and /upload before /:id)
router.get("/admin/all", protectAdmin, getAdminProducts);
router.post(
  "/upload",
  protectAdmin,
  express.raw({
    type: ALLOWED_IMAGE_MIME_TYPES,
    limit: "5mb",
  }),
  uploadProductImage
);
router.post("/", protectAdmin, createProduct);
router.put("/:id", protectAdmin, updateProduct);
router.delete("/:id", protectAdmin, deleteProduct);

// Public routes
router.get("/", getProducts);
router.get("/:id/reviews", getProductReviews);
router.get("/:id", getProductById);

export default router;
