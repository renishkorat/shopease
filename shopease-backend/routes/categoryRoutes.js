import express from "express";

import {
  getCategories,
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadCategoryImage,
} from "../controllers/categoryController.js";

import { protectAdmin } from "../middleware/authMiddleware.js";
import { ALLOWED_IMAGE_MIME_TYPES } from "../utils/imageUpload.js";

const router = express.Router();

// Public route
router.get("/", getCategories);

// Admin protected routes
router.get("/admin/all", protectAdmin, getAdminCategories);
router.post(
  "/upload",
  protectAdmin,
  express.raw({
    type: ALLOWED_IMAGE_MIME_TYPES,
    limit: "5mb",
  }),
  uploadCategoryImage
);
router.post("/", protectAdmin, createCategory);
router.put("/:id", protectAdmin, updateCategory);
router.delete("/:id", protectAdmin, deleteCategory);

export default router;
