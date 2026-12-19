import express from "express";
import {
  createEnquiry,
  deleteEnquiry,
  getAdminEnquiries,
  updateEnquiry,
} from "../controllers/enquiryController.js";
import { protectAdmin } from "../middleware/authMiddleware.js";
import { enquiryRateLimiter } from "../middleware/securityMiddleware.js";

const router = express.Router();

// Public Contact / Enquiry submission
router.post("/", enquiryRateLimiter, createEnquiry);

// Admin Enquiry management
router.get("/admin/all", protectAdmin, getAdminEnquiries);
router.patch("/admin/:id", protectAdmin, updateEnquiry);
router.delete("/admin/:id", protectAdmin, deleteEnquiry);

export default router;
