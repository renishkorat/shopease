
import express from "express";

import {
  registerUser,
  loginUser,
  verifyRegisterOTP,
  verifyLoginOTP,
  getMe,
  forgotPassword,
  verifyForgotPasswordOTP,
  resetPassword,
} from "../controllers/authController.js";

import { protectUser } from "../middleware/authMiddleware.js";
import { authRateLimiter } from "../middleware/securityMiddleware.js";

const router = express.Router();

// Register
router.post("/register", authRateLimiter, registerUser);

// Login
router.post("/login", authRateLimiter, loginUser);

router.post("/verify-register-otp", authRateLimiter, verifyRegisterOTP);

router.post("/verify-login-otp", authRateLimiter, verifyLoginOTP);

// Forgot & Reset Password
router.post("/forgot-password", authRateLimiter, forgotPassword);
router.post("/verify-forgot-password-otp", authRateLimiter, verifyForgotPasswordOTP);
router.post("/reset-password/:token", authRateLimiter, resetPassword);

// Get logged-in user
router.get("/me", protectUser, getMe);

export default router;
