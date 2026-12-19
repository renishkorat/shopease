import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";

import connectDB from "./config/db.js";
import { migrateLegacyAdmins } from "./utils/migrateLegacyAdmins.js";
import {
  sanitizeRequest,
  apiRateLimiter,
} from "./middleware/securityMiddleware.js";
import authRoutes from "./routes/authRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import couponRoutes from "./routes/couponRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import dealRoutes from "./routes/dealRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import enquiryRoutes from "./routes/enquiryRoutes.js";
import { protectAdmin } from "./middleware/authMiddleware.js";
import { notFoundHandler, errorHandler } from "./middleware/errorMiddleware.js";

dotenv.config();

const app = express();

// Security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// Multi-origin CORS (storefront + admin panel)
const allowedOrigins = new Set(
  [
    process.env.CLIENT_URL,
    process.env.ADMIN_URL,
    ...(process.env.CORS_ORIGINS || "").split(","),
    ...(process.env.NODE_ENV !== "production"
      ? [
        "https://shopease-dusky-tau.vercel.app",
          "http://localhost:5173",
          "http://localhost:5174",
          "http://127.0.0.1:5173",
          "http://127.0.0.1:5174",
        ]
      : []),
  ]
    .map((origin) => String(origin || "").trim())
    .filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS: Origin not allowed"));
    },
    credentials: true,
  })
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, "uploads");
fs.mkdirSync(path.join(uploadsDir, "products"), { recursive: true });
fs.mkdirSync(path.join(uploadsDir, "categories"), { recursive: true });
app.use("/api/uploads", express.static(uploadsDir, { maxAge: "7d" }));

app.use(express.json({ limit: "1mb" }));
app.use(sanitizeRequest);
app.use("/api", apiRateLimiter);

// Test route
app.get("/", (req, res) => {
  res.send("ShopEase Backend is Running!");
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Product routes
app.use("/api/products", productRoutes);

app.use("/api/categories", categoryRoutes);

app.use("/api/coupons", couponRoutes);

app.use("/api/cart", cartRoutes);

app.use("/api/wishlist", wishlistRoutes);

app.use("/api/orders", orderRoutes);

app.use("/api/deals", dealRoutes);

app.use("/api/users", userRoutes);

app.use("/api/enquiries", enquiryRoutes);

app.use("/api/admin", adminRoutes);

// Admin test route
app.get("/api/admin/test", protectAdmin, (req, res) => {
  res.json({
    success: true,
    message: "Welcome Admin! Access Granted.",
    admin: req.admin.name,
  });
});

// 404 & Global Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Database & Server
const PORT = process.env.PORT || 5000;

connectDB()
  .then(async () => {
    await migrateLegacyAdmins();
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
