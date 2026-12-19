import express from "express";

import {
  getProfile,
  updateProfile,
  getAllUsers,
} from "../controllers/userController.js";

import { protectAdmin, protectUser } from "../middleware/authMiddleware.js";

const router = express.Router();

// Logged-in user routes
router.get("/profile", protectUser, getProfile);
router.put("/profile", protectUser, updateProfile);

// Admin route
router.get("/admin/all", protectAdmin, getAllUsers);

export default router;