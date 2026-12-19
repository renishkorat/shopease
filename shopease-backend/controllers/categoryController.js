import mongoose from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import { saveUploadedImage } from "../utils/imageUpload.js";
import {
  isValidCategoryImage,
  parsePagination,
  parseStrictBoolean,
  validateString,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";

// ADMIN: UPLOAD CATEGORY IMAGE
export const uploadCategoryImage = async (req, res) => {
  try {
    const result = await saveUploadedImage(req.body, {
      folder: "categories",
      prefix: "category",
    });

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    return res.status(201).json({
      success: true,
      url: result.url,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to upload category image");
  }
};

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// PUBLIC: GET active categories
export const getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true })
      .select("-__v")
      .sort({
        name: 1,
      })
      .lean();

    res.status(200).json({
      success: true,
      categories,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: GET all categories (active & inactive) with product count, search & pagination
export const getAdminCategories = async (req, res) => {
  try {
    const { search = "", status = "all" } = req.query;

    const filter = {};
    if (status === "active") filter.isActive = true;
    else if (status === "inactive") filter.isActive = false;

    if (typeof search === "string" && search.trim()) {
      const safe = escapeRegex(search.slice(0, 100));
      filter.$or = [
        { name: { $regex: safe, $options: "i" } },
        { description: { $regex: safe, $options: "i" } },
      ];
    }

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });

    const [total, categories, productCounts] = await Promise.all([
      Category.countDocuments(filter),
      Category.find(filter)
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
      Product.aggregate([
        { $group: { _id: "$category", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map();
    for (const entry of productCounts) {
      const key = String(entry._id || "").trim().toLowerCase();
      if (!key) continue;
      countMap.set(key, (countMap.get(key) || 0) + entry.count);
    }

    const enriched = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(String(cat.name || "").trim().toLowerCase()) || 0,
    }));

    res.status(200).json({
      success: true,
      total,
      page: currentPage,
      totalPages: Math.ceil(total / pageLimit),
      categories: enriched,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CREATE category
export const createCategory = async (req, res) => {
  try {
    const { name, description = "", image = "", isActive = true } = req.body || {};

    const nameCheck = validateString(name, {
      field: "Category name",
      min: 2,
      max: 80,
      required: true,
    });
    if (!nameCheck.ok) {
      return res.status(400).json({
        success: false,
        message: nameCheck.message,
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

    if (image !== undefined && image !== null && typeof image !== "string") {
      return res.status(400).json({
        success: false,
        message: "Category image must be a string",
      });
    }
    const trimmedImage = typeof image === "string" ? image.trim() : "";
    if (trimmedImage && !isValidCategoryImage(trimmedImage)) {
      return res.status(400).json({
        success: false,
        message: "Category image must be a valid uploaded image or http/https URL",
      });
    }

    const parsedActive = parseStrictBoolean(isActive);
    if (parsedActive === null) {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean",
      });
    }

    const trimmedName = nameCheck.value;
    const existingCategory = await Category.findOne({
      name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: "i" },
    });

    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "Category already exists",
      });
    }

    const category = await Category.create({
      name: trimmedName,
      description: descCheck.value,
      image: trimmedImage,
      isActive: parsedActive,
    });

    await logAdminActivity(req, {
      action: "CREATE_CATEGORY",
      module: "category",
      targetId: category._id,
      details: `Created category "${category.name}"`,
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to create category");
  }
};

// UPDATE category
export const updateCategory = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const { name, description, image, isActive } = req.body || {};

    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const oldName = category.name;

    if (name !== undefined) {
      const nameCheck = validateString(name, {
        field: "Category name",
        min: 2,
        max: 80,
        required: true,
      });
      if (!nameCheck.ok) {
        return res.status(400).json({
          success: false,
          message: nameCheck.message,
        });
      }

      const trimmedName = nameCheck.value;
      const duplicate = await Category.findOne({
        name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: "i" },
        _id: { $ne: category._id },
      });

      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: "Category name already exists",
        });
      }

      category.name = trimmedName;
    }

    if (description !== undefined) {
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
      category.description = descCheck.value;
    }

    if (image !== undefined) {
      if (image !== null && typeof image !== "string") {
        return res.status(400).json({
          success: false,
          message: "Category image must be a string",
        });
      }
      const trimmedImage = typeof image === "string" ? image.trim() : "";
      if (trimmedImage && !isValidCategoryImage(trimmedImage)) {
        return res.status(400).json({
          success: false,
          message: "Category image must be a valid uploaded image or http/https URL",
        });
      }
      category.image = trimmedImage;
    }

    if (isActive !== undefined) {
      const parsedActive = parseStrictBoolean(isActive);
      if (parsedActive === null) {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }
      category.isActive = parsedActive;
    }

    await category.save();

    // Keep existing products linked to the renamed category
    if (oldName !== category.name) {
      await Product.updateMany(
        { category: oldName },
        { $set: { category: category.name } }
      );
    }

    await logAdminActivity(req, {
      action: "UPDATE_CATEGORY",
      module: "category",
      targetId: category._id,
      details: `Updated category "${category.name}"`,
    });

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update category");
  }
};

// DELETE category
export const deleteCategory = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
    }

    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const linkedProducts = await Product.countDocuments({
      category: { $regex: `^${escapeRegex(category.name)}$`, $options: "i" },
    });

    if (linkedProducts > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete "${category.name}" because ${linkedProducts} product(s) use it. Reassign or remove those products first.`,
      });
    }

    await category.deleteOne();

    await logAdminActivity(req, {
      action: "DELETE_CATEGORY",
      module: "category",
      targetId: category._id,
      details: `Deleted category "${category.name}"`,
    });

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
