
import express from "express";

import {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} from "../controllers/cartController.js";

import { protectUser } from "../middleware/authMiddleware.js";

const router = express.Router();

// All cart routes require customer login
router.use(protectUser);

router.get("/", getCart);
router.post("/", addToCart);
router.delete("/clear", clearCart);
router.put("/:productId", updateCartItem);
router.delete("/:productId", removeFromCart);

export default router;
