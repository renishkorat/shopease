import mongoose from "mongoose";
import Coupon from "../models/Coupon.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import { evaluateCouponForOrder } from "../utils/couponHelper.js";
import {
  getActiveDealDiscountMap,
  getEffectiveUnitPrice,
} from "../utils/dealHelper.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import {
  COUPON_CODE_REGEX,
  parsePagination,
  parseStrictBoolean,
  parseStrictNumber,
  validateString,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// PUBLIC: GET active coupons (excludes internal usedBy array)
export const getCoupons = async (req, res) => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $or: [{ startDate: { $lte: now } }, { startDate: { $exists: false } }],
      expiryDate: { $gt: now },
    })
      .select("-usedBy")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      coupons,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: GET all coupons with search, status filter & pagination
export const getAdminCoupons = async (req, res) => {
  try {
    const { search = "", status = "all" } = req.query;

    const now = new Date();
    const filter = {};

    if (status === "active") {
      filter.isActive = true;
      filter.expiryDate = { $gt: now };
      filter.$or = [
        { startDate: { $lte: now } },
        { startDate: { $exists: false } },
      ];
    } else if (status === "inactive") {
      filter.isActive = false;
    } else if (status === "expired") {
      filter.expiryDate = { $lte: now };
    } else if (status === "scheduled") {
      filter.isActive = true;
      filter.startDate = { $gt: now };
    }

    if (typeof search === "string" && search.trim()) {
      const safe = escapeRegex(search);
      const searchOr = [
        { code: { $regex: safe, $options: "i" } },
        { description: { $regex: safe, $options: "i" } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });

    const [total, coupons] = await Promise.all([
      Coupon.countDocuments(filter),
      Coupon.find(filter)
        .populate("applicableProducts", "title category price")
        .select("-usedBy")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      total,
      page: currentPage,
      totalPages: Math.ceil(total / pageLimit),
      coupons,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CREATE coupon (Admin)
export const createCoupon = async (req, res) => {
  try {
    const {
      code,
      description = "",
      discountType = "percentage",
      discountValue,
      minOrderAmount = 0,
      maxDiscount,
      startDate,
      expiryDate,
      usageLimit,
      perUserLimit = 1,
      isActive = true,
      applicableCategories = [],
      applicableProducts = [],
    } = req.body || {};

    if (typeof code !== "string" || discountValue === undefined || !expiryDate) {
      return res.status(400).json({
        success: false,
        message: "Code, discount value and expiry date are required",
      });
    }

    const normalizedCode = code.trim().toUpperCase();
    if (!COUPON_CODE_REGEX.test(normalizedCode)) {
      return res.status(400).json({
        success: false,
        message:
          "Coupon code must be 3-30 characters (letters, numbers, - or _)",
      });
    }

    const descCheck = validateString(description, {
      field: "Description",
      min: 0,
      max: 300,
      required: false,
    });
    if (!descCheck.ok) {
      return res.status(400).json({
        success: false,
        message: descCheck.message,
      });
    }

    const value = parseStrictNumber(discountValue);
    const minimum =
      minOrderAmount === "" || minOrderAmount === undefined || minOrderAmount === null
        ? 0
        : parseStrictNumber(minOrderAmount);
    const maximum =
      maxDiscount === "" || maxDiscount === undefined || maxDiscount === null
        ? null
        : parseStrictNumber(maxDiscount);
    const parsedUsageLimit =
      usageLimit === "" || usageLimit === undefined || usageLimit === null
        ? null
        : parseStrictNumber(usageLimit);
    const parsedPerUserLimit =
      perUserLimit === "" || perUserLimit === undefined || perUserLimit === null
        ? 1
        : parseStrictNumber(perUserLimit);

    if (value === null || value <= 0) {
      return res.status(400).json({
        success: false,
        message: "Discount value must be greater than zero",
      });
    }

    if (minimum === null || minimum < 0) {
      return res.status(400).json({
        success: false,
        message: "Minimum order amount is invalid",
      });
    }

    if (maximum !== null && (maximum < 0 || maximum === 0)) {
      return res.status(400).json({
        success: false,
        message: "Maximum discount must be greater than zero or empty",
      });
    }

    if (
      parsedUsageLimit !== null &&
      (!Number.isInteger(parsedUsageLimit) || parsedUsageLimit < 1)
    ) {
      return res.status(400).json({
        success: false,
        message: "Usage limit must be a positive integer",
      });
    }

    if (
      parsedPerUserLimit === null ||
      !Number.isInteger(parsedPerUserLimit) ||
      parsedPerUserLimit < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Per-user usage limit must be at least 1",
      });
    }

    if (parsedUsageLimit !== null && parsedPerUserLimit > parsedUsageLimit) {
      return res.status(400).json({
        success: false,
        message: "Per-user limit cannot exceed total usage limit",
      });
    }

    const parsedActive = parseStrictBoolean(isActive);
    if (parsedActive === null) {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    const type = discountType || "percentage";
    if (!["percentage", "fixed"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount type",
      });
    }

    if (type === "percentage" && value > 100) {
      return res.status(400).json({
        success: false,
        message: "Percentage discount cannot exceed 100",
      });
    }

    const start = startDate ? new Date(startDate) : new Date();
    const expiry = new Date(expiryDate);

    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date",
      });
    }

    if (
      Number.isNaN(expiry.getTime()) ||
      expiry <= new Date() ||
      expiry <= start
    ) {
      return res.status(400).json({
        success: false,
        message: "Expiry date must be in the future and after start date",
      });
    }

    const existingCoupon = await Coupon.findOne({ code: normalizedCode });
    if (existingCoupon) {
      return res.status(400).json({
        success: false,
        message: "Coupon code already exists",
      });
    }

    const validCategories = Array.isArray(applicableCategories)
      ? applicableCategories.map((c) => String(c).trim()).filter(Boolean)
      : [];
    const validProducts = Array.isArray(applicableProducts)
      ? applicableProducts.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];

    const coupon = await Coupon.create({
      code: normalizedCode,
      description: descCheck.value,
      discountType: type,
      discountValue: value,
      minOrderAmount: minimum,
      maxDiscount: type === "percentage" ? maximum : null,
      startDate: start,
      expiryDate: expiry,
      usageLimit: parsedUsageLimit,
      perUserLimit: parsedPerUserLimit,
      isActive: parsedActive,
      applicableCategories: validCategories,
      applicableProducts: validProducts,
    });

    await coupon.populate("applicableProducts", "title category price");

    await logAdminActivity(req, {
      action: "CREATE_COUPON",
      module: "coupon",
      targetId: coupon._id,
      details: `Created coupon "${coupon.code}"`,
    });

    res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      coupon,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to create coupon");
  }
};

// UPDATE coupon (Admin)
export const updateCoupon = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
    }

    const existing = await Coupon.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    const allowedFields = [
      "code",
      "description",
      "discountType",
      "discountValue",
      "minOrderAmount",
      "maxDiscount",
      "startDate",
      "expiryDate",
      "usageLimit",
      "perUserLimit",
      "isActive",
      "applicableCategories",
      "applicableProducts",
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.code !== undefined) {
      if (typeof updates.code !== "string") {
        return res.status(400).json({
          success: false,
          message: "Coupon code must be a string",
        });
      }
      updates.code = updates.code.trim().toUpperCase();
      if (!COUPON_CODE_REGEX.test(updates.code)) {
        return res.status(400).json({
          success: false,
          message:
            "Coupon code must be 3-30 characters (letters, numbers, - or _)",
        });
      }

      const duplicate = await Coupon.findOne({
        code: updates.code,
        _id: { $ne: req.params.id },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Coupon code already exists",
        });
      }
    }

    if (updates.description !== undefined) {
      const descCheck = validateString(updates.description, {
        field: "Description",
        min: 0,
        max: 300,
        required: false,
      });
      if (!descCheck.ok) {
        return res.status(400).json({
          success: false,
          message: descCheck.message,
        });
      }
      updates.description = descCheck.value;
    }

    const effectiveType = updates.discountType ?? existing.discountType;
    if (!["percentage", "fixed"].includes(effectiveType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount type",
      });
    }

    if (updates.discountValue !== undefined) {
      const parsedVal = parseStrictNumber(updates.discountValue);
      if (parsedVal === null || parsedVal <= 0) {
        return res.status(400).json({
          success: false,
          message: "Discount value must be greater than zero",
        });
      }
      updates.discountValue = parsedVal;
    }

    const effectiveValue = updates.discountValue ?? existing.discountValue;
    if (effectiveType === "percentage" && effectiveValue > 100) {
      return res.status(400).json({
        success: false,
        message: "Percentage discount cannot exceed 100",
      });
    }

    if (updates.minOrderAmount !== undefined) {
      const parsedMin = parseStrictNumber(updates.minOrderAmount);
      if (parsedMin === null || parsedMin < 0) {
        return res.status(400).json({
          success: false,
          message: "Minimum order amount is invalid",
        });
      }
      updates.minOrderAmount = parsedMin;
    }

    if (effectiveType === "fixed") {
      updates.maxDiscount = null;
    } else if (updates.maxDiscount !== undefined) {
      if (updates.maxDiscount === "" || updates.maxDiscount === null) {
        updates.maxDiscount = null;
      } else {
        const parsedMax = parseStrictNumber(updates.maxDiscount);
        if (parsedMax === null || parsedMax <= 0) {
          return res.status(400).json({
            success: false,
            message: "Maximum discount must be greater than zero or empty",
          });
        }
        updates.maxDiscount = parsedMax;
      }
    }

    if (updates.usageLimit !== undefined) {
      if (updates.usageLimit === "" || updates.usageLimit === null) {
        updates.usageLimit = null;
      } else {
        const parsedLimit = parseStrictNumber(updates.usageLimit);
        if (
          parsedLimit === null ||
          !Number.isInteger(parsedLimit) ||
          parsedLimit < 1
        ) {
          return res.status(400).json({
            success: false,
            message: "Usage limit must be a positive integer",
          });
        }
        if (parsedLimit < (existing.usedCount || 0)) {
          return res.status(400).json({
            success: false,
            message: `Usage limit cannot be less than already used count (${existing.usedCount})`,
          });
        }
        updates.usageLimit = parsedLimit;
      }
    }

    if (updates.perUserLimit !== undefined) {
      const parsedPerUser = parseStrictNumber(updates.perUserLimit);
      if (
        parsedPerUser === null ||
        !Number.isInteger(parsedPerUser) ||
        parsedPerUser < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Per-user usage limit must be at least 1",
        });
      }
      updates.perUserLimit = parsedPerUser;
    }

    const finalUsageLimit =
      updates.usageLimit !== undefined
        ? updates.usageLimit
        : existing.usageLimit;
    const finalPerUserLimit =
      updates.perUserLimit !== undefined
        ? updates.perUserLimit
        : existing.perUserLimit;
    if (
      finalUsageLimit !== null &&
      finalUsageLimit !== undefined &&
      finalPerUserLimit > finalUsageLimit
    ) {
      return res.status(400).json({
        success: false,
        message: "Per-user limit cannot exceed total usage limit",
      });
    }

    if (updates.startDate !== undefined) {
      updates.startDate = new Date(updates.startDate);
      if (Number.isNaN(updates.startDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid start date",
        });
      }
    }

    if (updates.expiryDate !== undefined) {
      updates.expiryDate = new Date(updates.expiryDate);
      if (Number.isNaN(updates.expiryDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid expiry date",
        });
      }
    }

    const finalStart = updates.startDate || existing.startDate;
    const finalExpiry = updates.expiryDate || existing.expiryDate;
    if (finalStart && finalExpiry <= finalStart) {
      return res.status(400).json({
        success: false,
        message: "Expiry date must be after start date",
      });
    }

    if (updates.isActive !== undefined) {
      const parsedActive = parseStrictBoolean(updates.isActive);
      if (parsedActive === null) {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }
      updates.isActive = parsedActive;
    }

    if (updates.applicableCategories !== undefined) {
      if (!Array.isArray(updates.applicableCategories)) {
        return res.status(400).json({
          success: false,
          message: "applicableCategories must be an array",
        });
      }
      updates.applicableCategories = updates.applicableCategories
        .filter((c) => typeof c === "string" && c.trim())
        .map((c) => c.trim());
    }

    if (updates.applicableProducts !== undefined) {
      if (!Array.isArray(updates.applicableProducts)) {
        return res.status(400).json({
          success: false,
          message: "applicableProducts must be an array",
        });
      }
      for (const id of updates.applicableProducts) {
        if (!mongoose.Types.ObjectId.isValid(id)) {
          return res.status(400).json({
            success: false,
            message: "applicableProducts contains an invalid product ID",
          });
        }
      }
    }

    const coupon = await Coupon.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    })
      .populate("applicableProducts", "title category price")
      .select("-usedBy");

    await logAdminActivity(req, {
      action: "UPDATE_COUPON",
      module: "coupon",
      targetId: coupon._id,
      details: `Updated coupon "${coupon.code}"`,
    });

    res.status(200).json({
      success: true,
      message: "Coupon updated successfully",
      coupon,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update coupon");
  }
};

// DELETE coupon (Admin)
export const deleteCoupon = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
    }

    const coupon = await Coupon.findByIdAndDelete(req.params.id);

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    await logAdminActivity(req, {
      action: "DELETE_COUPON",
      module: "coupon",
      targetId: coupon._id,
      details: `Deleted coupon "${coupon.code}"`,
    });

    res.status(200).json({
      success: true,
      message: "Coupon deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// VALIDATE coupon (Logged-in customer — server computes discount from DB)
export const validateCoupon = async (req, res) => {
  try {
    const { code, orderAmount } = req.body || {};

    if (!code || typeof code !== "string") {
      return res.status(400).json({
        success: false,
        message: "Valid coupon code is required",
      });
    }

    const normalizedCode = code.trim().toUpperCase();
    if (!COUPON_CODE_REGEX.test(normalizedCode)) {
      return res.status(400).json({
        success: false,
        message: "Coupon code format is invalid",
      });
    }

    const coupon = await Coupon.findOne({
      code: normalizedCode,
    });

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Invalid, inactive or expired coupon",
      });
    }

    // Recompute cart subtotal & items from database when available
    let orderSubtotal =
      orderAmount !== undefined && orderAmount !== null && orderAmount !== ""
        ? parseStrictNumber(orderAmount)
        : null;
    let orderItems = null;

    const cart = await Cart.findOne({ user: req.user._id }).lean();
    if (cart && Array.isArray(cart.items) && cart.items.length > 0) {
      const productIds = cart.items.map((item) => item.product);
      const products = await Product.find({
        _id: { $in: productIds },
        isActive: true,
      }).lean();

      const productMap = new Map(products.map((p) => [String(p._id), p]));
      const dealDiscountMap = await getActiveDealDiscountMap(
        products.map((p) => p._id)
      );
      let dbSubtotal = 0;
      orderItems = [];

      for (const item of cart.items) {
        const prod = productMap.get(String(item.product));
        if (!prod) continue;
        const { unitPrice } = getEffectiveUnitPrice(prod, dealDiscountMap);
        dbSubtotal += unitPrice * item.quantity;
        orderItems.push({
          product: prod._id,
          category: prod.category,
          price: unitPrice,
          quantity: item.quantity,
        });
      }

      if (orderItems.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No active items found in your cart",
        });
      }

      orderSubtotal = Number(dbSubtotal.toFixed(2));
    }

    if (orderSubtotal === null || !Number.isFinite(orderSubtotal) || orderSubtotal < 0) {
      return res.status(400).json({
        success: false,
        message: "Valid order amount is required",
      });
    }

    const evaluation = evaluateCouponForOrder({
      coupon,
      userId: req.user._id,
      orderSubtotal,
      orderItems,
    });

    if (!evaluation.valid) {
      return res.status(400).json({
        success: false,
        message: evaluation.message,
      });
    }

    res.status(200).json({
      success: true,
      message: "Coupon applied successfully",
      coupon: coupon.code,
      couponDetails: {
        _id: coupon._id,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderAmount: coupon.minOrderAmount,
        maxDiscount: coupon.maxDiscount,
        applicableCategories: coupon.applicableCategories || [],
        applicableProducts: coupon.applicableProducts || [],
      },
      discount: evaluation.discount,
      finalAmount: evaluation.finalAmount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
