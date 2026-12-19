import express from "express";

import {
  getDeals,
  getAdminDeals,
  createDeal,
  updateDeal,
  deleteDeal,
} from "../controllers/dealController.js";

import { protectAdmin } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public route
router.get("/", getDeals);

// Admin routes
router.get("/admin/all", protectAdmin, getAdminDeals);
router.post("/", protectAdmin, createDeal);
router.put("/:id", protectAdmin, updateDeal);
router.delete("/:id", protectAdmin, deleteDeal);

export default router;
