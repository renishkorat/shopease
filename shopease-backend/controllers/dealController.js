import mongoose from "mongoose";
import Deal from "../models/Deal.js";
import Product from "../models/Product.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import {
  isValidHttpUrl,
  parsePagination,
  parseStrictBoolean,
  parseStrictNumber,
  validateString,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// PUBLIC: GET active deals
export const getDeals = async (req, res) => {
  try {
    const rawDeals = await Deal.find({
      isActive: true,
      startDate: { $lte: new Date() },
      endDate: { $gt: new Date() },
    })
      .select("-__v")
      .populate({
        path: "product",
        match: { isActive: true },
        select: "title image images price discount stock category brand rating description isFeatured",
      })
      .sort({ createdAt: -1 })
      .lean();

    const deals = rawDeals.filter((deal) => Boolean(deal.product));

    res.status(200).json({
      success: true,
      total: deals.length,
      deals,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: GET all deals (active, inactive, scheduled, expired)
export const getAdminDeals = async (req, res) => {
  try {
    const { search = "", status = "all" } = req.query;

    const now = new Date();
    const filter = {};

    if (status === "active") {
      filter.isActive = true;
      filter.startDate = { $lte: now };
      filter.endDate = { $gt: now };
    } else if (status === "inactive") {
      filter.isActive = false;
    } else if (status === "expired") {
      filter.endDate = { $lte: now };
    } else if (status === "scheduled") {
      filter.isActive = true;
      filter.startDate = { $gt: now };
    }

    if (typeof search === "string" && search.trim()) {
      const safe = escapeRegex(search);
      filter.$or = [
        { title: { $regex: safe, $options: "i" } },
        { description: { $regex: safe, $options: "i" } },
      ];
    }

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });

    const [total, deals] = await Promise.all([
      Deal.countDocuments(filter),
      Deal.find(filter)
        .select("-__v")
        .populate("product", "title image price discount stock category isActive")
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
      deals,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: CREATE deal
export const createDeal = async (req, res) => {
  try {
    const {
      title,
      description = "",
      product,
      discount,
      image = "",
      startDate,
      endDate,
      isActive = true,
    } = req.body || {};

    const titleCheck = validateString(title, {
      field: "Deal title",
      min: 2,
      max: 120,
      required: true,
    });
    if (!titleCheck.ok) {
      return res.status(400).json({
        success: false,
        message: titleCheck.message,
      });
    }

    const descCheck = validateString(description, {
      field: "Description",
      min: 0,
      max: 500,
      required: false,
    });
    if (!descCheck.ok) {
      return res.status(400).json({
        success: false,
        message: descCheck.message,
      });
    }

    if (!product || discount === undefined || !endDate) {
      return res.status(400).json({
        success: false,
        message: "Product, discount and end date are required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(product)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const discountValue = parseStrictNumber(discount);

    if (
      discountValue === null ||
      discountValue < 1 ||
      discountValue > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Discount must be between 1 and 100",
      });
    }

    if (image !== undefined && image !== null && typeof image !== "string") {
      return res.status(400).json({
        success: false,
        message: "Image URL must be a string",
      });
    }
    const trimmedImage = typeof image === "string" ? image.trim() : "";
    if (trimmedImage && !isValidHttpUrl(trimmedImage)) {
      return res.status(400).json({
        success: false,
        message: "Deal image must be a valid http/https URL",
      });
    }

    const parsedActive = parseStrictBoolean(isActive);
    if (parsedActive === null) {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    const selectedProduct = await Product.findById(product);

    if (!selectedProduct) {
      return res.status(404).json({
        success: false,
        message: "Selected product not found",
      });
    }

    const start = startDate ? new Date(startDate) : new Date();
    const end = new Date(endDate);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid deal dates are required. End date must be after start date.",
      });
    }

    if (end <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Deal end date must be in the future",
      });
    }

    const deal = await Deal.create({
      title: titleCheck.value,
      description: descCheck.value,
      product,
      discount: discountValue,
      image: trimmedImage,
      startDate: start,
      endDate: end,
      isActive: parsedActive,
    });

    await deal.populate("product", "title image price discount stock category isActive");

    await logAdminActivity(req, {
      action: "CREATE_DEAL",
      module: "deal",
      targetId: deal._id,
      details: `Created deal "${deal.title}" (${deal.discount}% off)`,
    });

    res.status(201).json({
      success: true,
      message: "Deal created successfully",
      deal,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to create deal");
  }
};

// ADMIN: UPDATE deal
export const updateDeal = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid deal ID",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "product",
      "discount",
      "image",
      "startDate",
      "endDate",
      "isActive",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.title !== undefined) {
      const titleCheck = validateString(updates.title, {
        field: "Deal title",
        min: 2,
        max: 120,
        required: true,
      });
      if (!titleCheck.ok) {
        return res.status(400).json({
          success: false,
          message: titleCheck.message,
        });
      }
      updates.title = titleCheck.value;
    }

    if (updates.description !== undefined) {
      const descCheck = validateString(updates.description, {
        field: "Description",
        min: 0,
        max: 500,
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

    if (updates.image !== undefined) {
      if (updates.image !== null && typeof updates.image !== "string") {
        return res.status(400).json({
          success: false,
          message: "Image URL must be a string",
        });
      }
      const trimmedImage =
        typeof updates.image === "string" ? updates.image.trim() : "";
      if (trimmedImage && !isValidHttpUrl(trimmedImage)) {
        return res.status(400).json({
          success: false,
          message: "Deal image must be a valid http/https URL",
        });
      }
      updates.image = trimmedImage;
    }

    if (updates.product !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(updates.product)) {
        return res.status(400).json({
          success: false,
          message: "Invalid product ID",
        });
      }

      const product = await Product.findById(updates.product);

      if (!product) {
        return res.status(404).json({
          success: false,
          message: "Selected product not found",
        });
      }
    }

    if (updates.discount !== undefined) {
      const parsedDiscount = parseStrictNumber(updates.discount);

      if (
        parsedDiscount === null ||
        parsedDiscount < 1 ||
        parsedDiscount > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Discount must be between 1 and 100",
        });
      }
      updates.discount = parsedDiscount;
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

    if (updates.endDate !== undefined) {
      updates.endDate = new Date(updates.endDate);

      if (Number.isNaN(updates.endDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid end date",
        });
      }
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

    const existingDeal = await Deal.findById(req.params.id);

    if (!existingDeal) {
      return res.status(404).json({
        success: false,
        message: "Deal not found",
      });
    }

    const finalStart = updates.startDate || existingDeal.startDate;
    const finalEnd = updates.endDate || existingDeal.endDate;

    if (finalEnd <= finalStart) {
      return res.status(400).json({
        success: false,
        message: "End date must be after start date",
      });
    }

    const deal = await Deal.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    }).populate("product", "title image price discount stock category isActive");

    await logAdminActivity(req, {
      action: "UPDATE_DEAL",
      module: "deal",
      targetId: deal._id,
      details: `Updated deal "${deal.title}"`,
    });

    res.status(200).json({
      success: true,
      message: "Deal updated successfully",
      deal,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update deal");
  }
};

// ADMIN: DELETE deal
export const deleteDeal = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid deal ID",
      });
    }

    const deal = await Deal.findByIdAndDelete(req.params.id);

    if (!deal) {
      return res.status(404).json({
        success: false,
        message: "Deal not found",
      });
    }

    await logAdminActivity(req, {
      action: "DELETE_DEAL",
      module: "deal",
      targetId: deal._id,
      details: `Deleted deal "${deal.title}"`,
    });

    res.status(200).json({
      success: true,
      message: "Deal deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
