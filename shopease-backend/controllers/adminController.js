import crypto from "crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import User from "../models/User.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Coupon from "../models/Coupon.js";
import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Wishlist from "../models/Wishlist.js";
import AdminActivityLog from "../models/AdminActivityLog.js";
import StoreSettings from "../models/StoreSettings.js";
import { getAdminSessionExpiry } from "../utils/adminSession.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import {
  createAndSendOTP,
  verifyOTP,
} from "../utils/emailOtp.js";
import {
  EMAIL_REGEX,
  OTP_REGEX,
  PHONE_REGEX,
  parsePagination,
  parseStrictBoolean,
  parseStrictNumber,
  validateString,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";
import { signAdminToken, verifyAdminToken } from "../utils/jwt.js";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Lightweight in-memory cache for StoreSettings to avoid an extra sequential round-trip
let cachedStoreSettings = null;
let cachedStoreSettingsAt = 0;
const SETTINGS_CACHE_TTL_MS = 60 * 1000;

const getCachedStoreSettings = async () => {
  const now = Date.now();
  if (cachedStoreSettings && now - cachedStoreSettingsAt < SETTINGS_CACHE_TTL_MS) {
    return cachedStoreSettings;
  }
  const settings = await StoreSettings.findOne({ key: "default" }).lean();
  cachedStoreSettings = settings;
  cachedStoreSettingsAt = now;
  return settings;
};

export const getDashboardStats = async (req, res) => {
  try {
    const settings = await getCachedStoreSettings();
    const lowStockThreshold = settings?.lowStockThreshold || 10;

    const now = new Date();
    const twelveMonthsAgo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)
    );
    const sevenDaysAgo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6)
    );

    const [
      totalUsers,
      totalCategories,
      couponStatsArr,
      productStatsArr,
      orderStatsArr,
      recentOrders,
      recentCustomers,
      bestSellingProducts,
    ] = await Promise.all([
      User.estimatedDocumentCount(),
      Category.estimatedDocumentCount(),

      Coupon.aggregate([
        {
          $group: {
            _id: null,
            totalCoupons: { $sum: 1 },
            activeCoupons: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$isActive", true] },
                      { $gt: ["$expiryDate", now] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),

      Product.aggregate([
        {
          $facet: {
            counts: [
              {
                $group: {
                  _id: null,
                  totalProducts: { $sum: 1 },
                  lowStockCount: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $gt: ["$stock", 0] },
                            { $lte: ["$stock", lowStockThreshold] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                  outOfStockCount: {
                    $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] },
                  },
                },
              },
            ],
            lowStockProducts: [
              { $match: { stock: { $lte: lowStockThreshold } } },
              { $sort: { stock: 1 } },
              { $limit: 8 },
              {
                $project: {
                  title: 1,
                  category: 1,
                  price: 1,
                  stock: 1,
                  image: 1,
                  isActive: 1,
                  sku: 1,
                },
              },
            ],
          },
        },
      ]),

      Order.aggregate([
        {
          $facet: {
            statusBreakdown: [
              {
                $group: {
                  _id: "$orderStatus",
                  count: { $sum: 1 },
                },
              },
            ],
            revenue: [
              {
                $match: {
                  orderStatus: { $nin: ["CANCELLED", "RETURNED"] },
                  $or: [{ paymentStatus: "PAID" }, { orderStatus: "DELIVERED" }],
                },
              },
              {
                $group: {
                  _id: null,
                  totalRevenue: { $sum: "$totalAmount" },
                },
              },
            ],
            monthlySales: [
              {
                $match: {
                  createdAt: { $gte: twelveMonthsAgo },
                  orderStatus: { $nin: ["CANCELLED", "RETURNED"] },
                },
              },
              {
                $group: {
                  _id: {
                    year: { $year: "$createdAt" },
                    month: { $month: "$createdAt" },
                  },
                  revenue: { $sum: "$totalAmount" },
                  orders: { $sum: 1 },
                },
              },
              { $sort: { "_id.year": 1, "_id.month": 1 } },
            ],
            weeklySales: [
              {
                $match: {
                  createdAt: { $gte: sevenDaysAgo },
                  orderStatus: { $nin: ["CANCELLED", "RETURNED"] },
                },
              },
              {
                $group: {
                  _id: {
                    $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                  },
                  revenue: { $sum: "$totalAmount" },
                  orders: { $sum: 1 },
                },
              },
              { $sort: { _id: 1 } },
            ],
          },
        },
      ]),

      Order.find()
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .limit(6)
        .select("-__v")
        .lean(),

      User.find()
        .select("-password -resetPasswordToken -resetPasswordExpire")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),

      Order.aggregate([
        { $match: { orderStatus: { $nin: ["CANCELLED", "RETURNED"] } } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.product",
            title: { $first: "$items.title" },
            image: { $first: "$items.image" },
            unitsSold: { $sum: "$items.quantity" },
            revenue: {
              $sum: { $multiply: ["$items.price", "$items.quantity"] },
            },
          },
        },
        { $sort: { unitsSold: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const couponStats = couponStatsArr[0] || {};
    const totalCoupons = couponStats.totalCoupons || 0;
    const activeCoupons = couponStats.activeCoupons || 0;

    const productFacet = productStatsArr[0] || {};
    const productCounts = productFacet.counts?.[0] || {};
    const totalProducts = productCounts.totalProducts || 0;
    const lowStockCount = productCounts.lowStockCount || 0;
    const outOfStockCount = productCounts.outOfStockCount || 0;
    const lowStockProducts = productFacet.lowStockProducts || [];

    const orderFacet = orderStatsArr[0] || {};
    const statusBreakdownRaw = orderFacet.statusBreakdown || [];
    const revenueResult = orderFacet.revenue || [];
    const monthlySalesRaw = orderFacet.monthlySales || [];
    const weeklySalesRaw = orderFacet.weeklySales || [];

    const statusMap = new Map(
      statusBreakdownRaw.map((s) => [s._id, s.count])
    );
    const pendingOrders = statusMap.get("PLACED") || 0;
    const processingOrders = statusMap.get("CONFIRMED") || 0;
    const shippedOrders = statusMap.get("SHIPPED") || 0;
    const deliveredOrders = statusMap.get("DELIVERED") || 0;
    const cancelledOrders = statusMap.get("CANCELLED") || 0;
    const returnRequestedOrders = statusMap.get("RETURN_REQUESTED") || 0;
    const returnedOrders = statusMap.get("RETURNED") || 0;
    const totalOrders = statusBreakdownRaw.reduce((sum, s) => sum + s.count, 0);

    // Build continuous 12-month series
    const monthlyMap = new Map(
      monthlySalesRaw.map((m) => [
        `${m._id.year}-${m._id.month}`,
        { revenue: Number(m.revenue.toFixed(2)), orders: m.orders },
      ])
    );
    const monthlySales = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)
      );
      const key = `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`;
      const match = monthlyMap.get(key) || { revenue: 0, orders: 0 };
      monthlySales.push({
        label: `${MONTH_NAMES[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(-2)}`,
        revenue: match.revenue,
        orders: match.orders,
      });
    }

    // Build continuous 7-day series (UTC aligned with $dateToString)
    const weeklyMap = new Map(
      weeklySalesRaw.map((w) => [
        w._id,
        { revenue: Number(w.revenue.toFixed(2)), orders: w.orders },
      ])
    );
    const weeklySales = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)
      );
      const isoDay = d.toISOString().slice(0, 10);
      const match = weeklyMap.get(isoDay) || { revenue: 0, orders: 0 };
      weeklySales.push({
        label: d.toLocaleDateString("en-US", {
          weekday: "short",
          timeZone: "UTC",
        }),
        date: isoDay,
        revenue: match.revenue,
        orders: match.orders,
      });
    }

    const orderStatusBreakdown = [
      "PLACED",
      "CONFIRMED",
      "SHIPPED",
      "DELIVERED",
      "RETURN_REQUESTED",
      "RETURNED",
      "CANCELLED",
    ].map((status) => ({
      status,
      count: statusMap.get(status) || 0,
    }));

    const totalRevenue = Number((revenueResult[0]?.totalRevenue || 0).toFixed(2));

    res.status(200).json({
      success: true,
      dashboard: {
        totalUsers,
        totalProducts,
        totalCategories,
        totalCoupons,
        activeCoupons,
        totalOrders,
        pendingOrders,
        processingOrders,
        shippedOrders,
        deliveredOrders,
        cancelledOrders,
        returnRequestedOrders,
        returnedOrders,
        totalRevenue,
        lowStockThreshold,
        lowStockCount,
        outOfStockCount,
        lowStockProducts,
        recentOrders,
        recentCustomers,
        bestSellingProducts: bestSellingProducts.map((item) => ({
          ...item,
          revenue: Number((item.revenue || 0).toFixed(2)),
        })),
        monthlySales,
        weeklySales,
        orderStatusBreakdown,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Return a single customer's profile (excluding password) and order history.
 */
export const getCustomerDetails = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const customer = await User.findById(id)
      .select("-password -resetPasswordToken -resetPasswordExpire")
      .lean();

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const orders = await Order.find({ user: customer._id })
      .sort({ createdAt: -1 })
      .lean();

    const totalOrders = orders.length;
    const totalSpent = Number(
      orders
        .filter((o) => !["CANCELLED", "RETURNED"].includes(o.orderStatus))
        .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0)
        .toFixed(2)
    );

    return res.status(200).json({
      success: true,
      customer: {
        ...customer,
        isActive: customer.isActive !== false,
        isBlocked: Boolean(customer.isBlocked),
        totalOrders,
        totalSpent,
      },
      orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Toggle customer active or blocked status (protected, admin-only).
 */
export const updateCustomerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const { isActive, isBlocked } = req.body || {};
    if (isActive === undefined && isBlocked === undefined) {
      return res.status(400).json({
        success: false,
        message: "Provide isActive or isBlocked to update",
      });
    }

    const customer = await User.findById(id).select(
      "-password -resetPasswordToken -resetPasswordExpire"
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    if (isActive !== undefined) {
      const parsedActive = parseStrictBoolean(isActive);
      if (parsedActive === null) {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }
      customer.isActive = parsedActive;
    }
    if (isBlocked !== undefined) {
      const parsedBlocked = parseStrictBoolean(isBlocked);
      if (parsedBlocked === null) {
        return res.status(400).json({
          success: false,
          message: "isBlocked must be a boolean",
        });
      }
      customer.isBlocked = parsedBlocked;
    }

    await customer.save({ validateBeforeSave: false });

    await logAdminActivity(req, {
      action: "UPDATE_CUSTOMER_STATUS",
      module: "customer",
      targetId: customer._id,
      details: `Updated customer ${customer.email} (active: ${customer.isActive}, blocked: ${customer.isBlocked})`,
    });

    return res.status(200).json({
      success: true,
      message: "Customer status updated successfully",
      customer,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update customer status");
  }
};

/**
 * Return all admin accounts from the `admins` collection (excluding password hashes).
 */
export const getAdmins = async (req, res) => {
  try {
    const admins = await Admin.find()
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      admins,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Create a new admin account in the `admins` collection (protected, admin-only).
 */
export const createAdmin = async (req, res) => {
  try {
    const { name, email, password, phone = "" } = req.body || {};

    const nameCheck = validateString(name, {
      field: "Name",
      min: 2,
      max: 100,
      required: true,
    });
    if (!nameCheck.ok) {
      return res.status(400).json({
        success: false,
        message: nameCheck.message,
      });
    }

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    if (
      typeof password !== "string" ||
      password.trim().length < 6 ||
      password.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must be 6 to 128 characters (not spaces only)",
      });
    }

    if (phone !== undefined && phone !== null && typeof phone !== "string") {
      return res.status(400).json({
        success: false,
        message: "Phone number must be a string",
      });
    }
    const trimmedPhone = typeof phone === "string" ? phone.trim() : "";
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: "Phone number must be 10 digits",
      });
    }

    const existingAdmin = await Admin.findOne({ email: normalizedEmail });

    if (existingAdmin) {
      return res.status(409).json({
        success: false,
        message: "Admin email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const admin = await Admin.create({
      name: nameCheck.value,
      email: normalizedEmail,
      password: hashedPassword,
      phone: trimmedPhone,
    });

    await logAdminActivity(req, {
      action: "CREATE_ADMIN",
      module: "admin",
      targetId: admin._id,
      details: `Created admin account "${admin.email}"`,
    });

    res.status(201).json({
      success: true,
      message: "Admin created successfully",
      admin: {
        _id: admin._id,
        id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        createdAt: admin.createdAt,
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to create admin");
  }
};

/**
 * Delete an administrator account from the `admins` collection (protected, admin-only).
 */
export const deleteAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid admin ID",
      });
    }

    const target = await Admin.findById(id);

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    if (String(req.admin._id) === String(target._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account",
      });
    }

    const adminCount = await Admin.countDocuments();
    if (adminCount <= 1) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete the last administrator",
      });
    }

    await target.deleteOne();

    await logAdminActivity(req, {
      action: "DELETE_ADMIN",
      module: "admin",
      targetId: target._id,
      details: `Deleted admin "${target.email}"`,
    });

    return res.status(200).json({
      success: true,
      message: "Admin deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Delete a customer account from the `users` collection (protected, admin-only).
 */
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const target = await User.findById(id);

    if (!target) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (String(req.admin._id) === String(target._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account",
      });
    }

    await Promise.all([
      Cart.deleteMany({ user: target._id }),
      Wishlist.deleteMany({ user: target._id }),
      target.deleteOne(),
    ]);

    await logAdminActivity(req, {
      action: "DELETE_CUSTOMER",
      module: "customer",
      targetId: target._id,
      details: `Deleted customer "${target.email}"`,
    });

    return res.status(200).json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Authenticate an administrator against the `admins` collection and return a JWT token.
 */

export const adminLogin = async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const { password, forceLogin = false } = req.body || {};

    if (
      !EMAIL_REGEX.test(email) ||
      typeof password !== "string" ||
      !password ||
      password.length > 256
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and password are required.",
      });
    }

    if (typeof forceLogin !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "forceLogin must be a boolean",
      });
    }

    const admin = await Admin.findOne({ email }).select(
      "+password +activeSessionId +activeSessionExpiresAt +isTabClosing"
    );

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const hasActiveSession =
      Boolean(admin.activeSessionId) &&
      !admin.isTabClosing &&
      (!admin.activeSessionExpiresAt ||
        admin.activeSessionExpiresAt > new Date());

    if (hasActiveSession && forceLogin !== true) {
      return res.status(409).json({
        success: false,
        code: "ACTIVE_SESSION_EXISTS",
        message: "Admin is already logged in on another device.",
      });
    }

    await createAndSendOTP({
      email,
      purpose: "admin-login",
      accountId: admin._id,
      pendingData: {
        forceLogin: forceLogin === true,
      },
    });

    return res.status(200).json({
      success: true,
      requiresOTP: true,
      email,
      message: "Admin login OTP sent to your email.",
    });
  } catch (error) {
      console.error("ADMIN LOGIN OTP ERROR:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Unable to send admin login OTP.",
    });
  }
};


// verfiy otp


export const verifyAdminLoginOTP = async (req, res) => {
  try {
    const { email, otp } = req.body || {};

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      !EMAIL_REGEX.test(normalizedEmail) ||
      typeof otp !== "string" ||
      !OTP_REGEX.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email and 6-digit OTP are required.",
      });
    }

    const result = await verifyOTP({
      email: normalizedEmail,
      purpose: "admin-login",
      otp,
    });

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message,
      });
    }

    const admin = await Admin.findById(result.accountId).select(
      "+activeSessionId +activeSessionExpiresAt +isTabClosing"
    );

    if (!admin || admin.email !== normalizedEmail) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found.",
      });
    }

    const forceLogin = result.pendingData?.forceLogin === true;

    const hasActiveSession =
      Boolean(admin.activeSessionId) &&
      !admin.isTabClosing &&
      (!admin.activeSessionExpiresAt ||
        admin.activeSessionExpiresAt > new Date());

    if (hasActiveSession && !forceLogin) {
      return res.status(409).json({
        success: false,
        code: "ACTIVE_SESSION_EXISTS",
        message: "Admin already has an active session.",
      });
    }

    const sessionId = crypto.randomUUID();

    admin.activeSessionId = sessionId;
    admin.activeSessionExpiresAt = getAdminSessionExpiry();
    admin.isTabClosing = false;

    await admin.save({ validateBeforeSave: false });

    const token = signAdminToken(admin._id, sessionId);

    await logAdminActivity(req, {
      action: "ADMIN_LOGIN",
      module: "auth",
      targetId: admin._id,
      details: `Admin logged in (${admin.email})`,
      adminOverride: admin,
    });

    return res.status(200).json({
      success: true,
      message: "Admin OTP verified. Login successful.",
      token,
      admin: {
        _id: admin._id,
        id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        activeSessionExpiresAt: admin.activeSessionExpiresAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Admin OTP verification failed.",
    });
  }
};


/**
 * Logout the currently authenticated administrator and clear active session lock.
 */
export const adminLogout = async (req, res) => {
  try {
    await Admin.updateOne(
      { _id: req.admin._id },
      {
        $set: {
          activeSessionId: null,
          activeSessionExpiresAt: null,
          isTabClosing: false,
        },
      }
    );

    await logAdminActivity(req, {
      action: "ADMIN_LOGOUT",
      module: "auth",
      targetId: req.admin._id,
      details: `Admin logged out (${req.admin.email})`,
    });

    return res.status(200).json({
      success: true,
      message: "Admin logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Internal Server Error",
    });
  }
};

/**
 * Mark the active admin session as closing when the browser tab unloads.
 * Uses a short 4-second grace window so normal page reloads seamlessly re-claim
 * the session via /api/admin/me, while closed tabs expire immediately for re-login.
 */
export const adminTabClosing = async (req, res) => {
  try {
    let token = "";

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    } else if (typeof req.body === "string" && req.body.trim()) {
      try {
        const parsed = JSON.parse(req.body);
        token = typeof parsed?.token === "string" ? parsed.token : "";
      } catch {
        token = "";
      }
    } else if (req.body && typeof req.body.token === "string") {
      token = req.body.token;
    }

    if (!token) {
      return res.status(204).end();
    }

    const decoded = verifyAdminToken(token);
    if (!decoded?.id || !decoded?.sessionId) {
      return res.status(204).end();
    }

    await Admin.updateOne(
      { _id: decoded.id, activeSessionId: decoded.sessionId },
      {
        $set: {
          isTabClosing: true,
          activeSessionExpiresAt: new Date(Date.now() + 4000),
        },
      }
    );

    return res.status(204).end();
  } catch {
    return res.status(204).end();
  }
};

/**
 * Return the currently authenticated administrator profile + session expiry metadata.
 */
export const getAdminMe = async (req, res) => {
  try {
    const admin = await Admin.findById(req.admin._id)
      .select("-password +activeSessionExpiresAt")
      .lean();

    return res.status(200).json({
      success: true,
      admin: admin || req.admin,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Internal Server Error",
    });
  }
};

/**
 * Update the currently authenticated administrator profile.
 */
export const updateAdminProfile = async (req, res) => {
  try {
    const { name, phone } = req.body || {};

    const admin = await Admin.findById(req.admin._id);
    if (!admin) {
      return res.status(404).json({
        success: false,
        message: "Admin account not found",
      });
    }

    if (name !== undefined) {
      const nameCheck = validateString(name, {
        field: "Name",
        min: 2,
        max: 100,
        required: true,
      });
      if (!nameCheck.ok) {
        return res.status(400).json({
          success: false,
          message: nameCheck.message,
        });
      }
      admin.name = nameCheck.value;
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Phone number must be a string",
        });
      }
      const trimmedPhone = phone.trim();
      if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
        return res.status(400).json({
          success: false,
          message: "Phone number must be 10 digits",
        });
      }
      admin.phone = trimmedPhone;
    }

    await admin.save();

    await logAdminActivity(req, {
      action: "UPDATE_PROFILE",
      module: "settings",
      targetId: admin._id,
      details: `Updated admin profile (${admin.email})`,
    });

    return res.status(200).json({
      success: true,
      message: "Admin profile updated successfully",
      admin: {
        _id: admin._id,
        id: admin._id,
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
      },
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update admin profile");
  }
};

/**
 * Return paginated admin activity logs.
 */
export const getAdminActivityLogs = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    const filter = {};

    if (
      typeof req.query.module === "string" &&
      req.query.module.trim() &&
      req.query.module !== "all"
    ) {
      filter.module = req.query.module.trim().slice(0, 50);
    }

    const [total, logs] = await Promise.all([
      AdminActivityLog.countDocuments(filter),
      AdminActivityLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      logs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get singleton store settings.
 */
export const getStoreSettings = async (_req, res) => {
  try {
    const settings = await StoreSettings.findOneAndUpdate(
      { key: "default" },
      { $setOnInsert: { key: "default" } },
     {
  upsert: true,
  returnDocument: "after",
  setDefaultsOnInsert: true
}
    ).lean();
    return res.status(200).json({
      success: true,
      settings,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Update singleton store settings.
 */
export const updateStoreSettings = async (req, res) => {
  try {
    const allowed = [
      "storeName",
      "supportEmail",
      "supportPhone",
      "storeAddress",
      "currency",
      "currencySymbol",
      "freeShippingThreshold",
      "shippingFee",
      "lowStockThreshold",
      "taxRate",
      "maintenanceMode",
    ];

    const updates = {};
    for (const field of allowed) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.storeName !== undefined) {
      const check = validateString(updates.storeName, {
        field: "Store name",
        min: 2,
        max: 100,
        required: true,
      });
      if (!check.ok) {
        return res.status(400).json({ success: false, message: check.message });
      }
      updates.storeName = check.value;
    }

    if (updates.supportEmail !== undefined) {
      if (
        typeof updates.supportEmail !== "string" ||
        !EMAIL_REGEX.test(updates.supportEmail.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid support email address is required",
        });
      }
      updates.supportEmail = updates.supportEmail.trim().toLowerCase();
    }

    if (updates.supportPhone !== undefined) {
      if (typeof updates.supportPhone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Support phone must be a string",
        });
      }
      const trimmedPhone = updates.supportPhone.trim();
      if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
        return res.status(400).json({
          success: false,
          message: "Support phone must be 10 digits",
        });
      }
      updates.supportPhone = trimmedPhone;
    }

    if (updates.storeAddress !== undefined) {
      const check = validateString(updates.storeAddress, {
        field: "Store address",
        min: 0,
        max: 300,
        required: false,
      });
      if (!check.ok) {
        return res.status(400).json({ success: false, message: check.message });
      }
      updates.storeAddress = check.value;
    }

    if (updates.currency !== undefined) {
      const check = validateString(updates.currency, {
        field: "Currency",
        min: 1,
        max: 10,
        required: true,
      });
      if (!check.ok) {
        return res.status(400).json({ success: false, message: check.message });
      }
      updates.currency = check.value.toUpperCase();
    }

    if (updates.currencySymbol !== undefined) {
      const check = validateString(updates.currencySymbol, {
        field: "Currency symbol",
        min: 1,
        max: 5,
        required: true,
      });
      if (!check.ok) {
        return res.status(400).json({ success: false, message: check.message });
      }
      updates.currencySymbol = check.value;
    }

    if (updates.freeShippingThreshold !== undefined) {
      const val = parseStrictNumber(updates.freeShippingThreshold);
      if (val === null || val < 0) {
        return res.status(400).json({
          success: false,
          message: "Free shipping threshold must be 0 or greater",
        });
      }
      updates.freeShippingThreshold = val;
    }

    if (updates.shippingFee !== undefined) {
      const val = parseStrictNumber(updates.shippingFee);
      if (val === null || val < 0) {
        return res.status(400).json({
          success: false,
          message: "Shipping fee must be 0 or greater",
        });
      }
      updates.shippingFee = val;
    }

    if (updates.lowStockThreshold !== undefined) {
      const val = parseStrictNumber(updates.lowStockThreshold);
      if (val === null || !Number.isInteger(val) || val < 1) {
        return res.status(400).json({
          success: false,
          message: "Low stock threshold must be a whole number (1 or greater)",
        });
      }
      updates.lowStockThreshold = val;
    }

    if (updates.taxRate !== undefined) {
      const val = parseStrictNumber(updates.taxRate);
      if (val === null || val < 0 || val > 100) {
        return res.status(400).json({
          success: false,
          message: "Tax rate must be between 0 and 100",
        });
      }
      updates.taxRate = val;
    }

    if (updates.maintenanceMode !== undefined) {
      const parsedMode = parseStrictBoolean(updates.maintenanceMode);
      if (parsedMode === null) {
        return res.status(400).json({
          success: false,
          message: "maintenanceMode must be a boolean",
        });
      }
      updates.maintenanceMode = parsedMode;
    }

    const settings = await StoreSettings.findOneAndUpdate(
      { key: "default" },
      { $set: updates },
      { returnDocument: "after", upsert: true, runValidators: true }
    ).lean();

    cachedStoreSettings = settings;
    cachedStoreSettingsAt = Date.now();

    await logAdminActivity(req, {
      action: "UPDATE_SETTINGS",
      module: "settings",
      targetId: settings._id,
      details: "Updated store configuration settings",
    });

    return res.status(200).json({
      success: true,
      message: "Store settings saved",
      settings,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update store settings");
  }
};
