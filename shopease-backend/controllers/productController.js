import mongoose from "mongoose";
import Product from "../models/Product.js";
import Review from "../models/Review.js";
import StoreSettings from "../models/StoreSettings.js";
import { logAdminActivity } from "../utils/activityLogger.js";
import {
  isValidProductImage,
  parsePagination,
  parseStrictBoolean,
  parseStrictNumber,
} from "../utils/validators.js";
import { handleControllerError } from "../middleware/errorMiddleware.js";

const escapeRegex = (str) =>
  String(str).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// PUBLIC: GET ALL ACTIVE PRODUCTS + SEARCH + FILTER + PAGINATION
export const getProducts = async (req, res) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      page = 1,
      limit = 12,
      sort = "newest",
    } = req.query;

    const filter = { isActive: true };

    if (typeof search === "string" && search.trim()) {
      const safeSearch = escapeRegex(search);
      filter.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { brand: { $regex: safeSearch, $options: "i" } },
        { category: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (typeof category === "string" && category.trim()) {
      filter.category = {
        $regex: `^${escapeRegex(category)}$`,
        $options: "i",
      };
    }

    if (minPrice !== undefined && minPrice !== "") {
      const parsedMin = parseStrictNumber(minPrice);
      if (parsedMin === null || parsedMin < 0) {
        return res.status(400).json({
          success: false,
          message: "minPrice must be a non-negative number",
        });
      }
      filter.price = { ...(filter.price || {}), $gte: parsedMin };
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      const parsedMax = parseStrictNumber(maxPrice);
      if (parsedMax === null || parsedMax < 0) {
        return res.status(400).json({
          success: false,
          message: "maxPrice must be a non-negative number",
        });
      }
      filter.price = { ...(filter.price || {}), $lte: parsedMax };
    }

    if (
      filter.price?.$gte !== undefined &&
      filter.price?.$lte !== undefined &&
      filter.price.$gte > filter.price.$lte
    ) {
      return res.status(400).json({
        success: false,
        message: "minPrice cannot be greater than maxPrice",
      });
    }

    let sortOption = { createdAt: -1 };
    if (sort === "price-low") sortOption = { price: 1 };
    else if (sort === "price-high") sortOption = { price: -1 };
    else if (sort === "rating") sortOption = { rating: -1 };

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 12,
      maxLimit: 100,
    });

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .select("-__v")
        .sort(sortOption)
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      total,
      page: currentPage,
      totalPages: Math.ceil(total / pageLimit),
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: GET ALL PRODUCTS (including inactive, stock filters, SKU search)
export const getAdminProducts = async (req, res) => {
  try {
    const {
      search,
      category,
      status = "all",
      stockStatus = "all",
      isFeatured,
      minPrice,
      maxPrice,
      page = 1,
      limit = 12,
      sort = "newest",
    } = req.query;

    const settings = await StoreSettings.findOne({ key: "default" }).lean();
    const lowStockThreshold = settings?.lowStockThreshold || 10;

    const filter = {};

    if (status === "active") filter.isActive = true;
    else if (status === "inactive") filter.isActive = false;

    if (isFeatured === "true") filter.isFeatured = true;
    else if (isFeatured === "false") filter.isFeatured = false;

    if (typeof search === "string" && search.trim()) {
      const safeSearch = escapeRegex(search);
      filter.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { brand: { $regex: safeSearch, $options: "i" } },
        { category: { $regex: safeSearch, $options: "i" } },
        { sku: { $regex: safeSearch, $options: "i" } },
      ];
    }

    if (typeof category === "string" && category.trim()) {
      filter.category = {
        $regex: `^${escapeRegex(category)}$`,
        $options: "i",
      };
    }

    if (stockStatus === "out-of-stock") {
      filter.stock = 0;
    } else if (stockStatus === "low-stock") {
      filter.stock = { $gt: 0, $lte: lowStockThreshold };
    } else if (stockStatus === "in-stock") {
      filter.stock = { $gt: lowStockThreshold };
    }

    const parsedMin =
      minPrice !== undefined && minPrice !== ""
        ? parseStrictNumber(minPrice)
        : null;
    const parsedMax =
      maxPrice !== undefined && maxPrice !== ""
        ? parseStrictNumber(maxPrice)
        : null;

    if (parsedMin !== null && parsedMin < 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid minPrice" });
    }
    if (parsedMax !== null && parsedMax < 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid maxPrice" });
    }
    if (minPrice !== undefined && minPrice !== "" && parsedMin === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid minPrice" });
    }
    if (maxPrice !== undefined && maxPrice !== "" && parsedMax === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid maxPrice" });
    }
    if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
      return res.status(400).json({
        success: false,
        message: "minPrice cannot be greater than maxPrice",
      });
    }

    if (parsedMin !== null || parsedMax !== null) {
      filter.price = {};
      if (parsedMin !== null) filter.price.$gte = parsedMin;
      if (parsedMax !== null) filter.price.$lte = parsedMax;
    }

    let sortOption = { createdAt: -1 };
    if (sort === "price-low") sortOption = { price: 1 };
    else if (sort === "price-high") sortOption = { price: -1 };
    else if (sort === "stock-low") sortOption = { stock: 1 };
    else if (sort === "stock-high") sortOption = { stock: -1 };
    else if (sort === "rating") sortOption = { rating: -1 };

    const { page: currentPage, limit: pageLimit } = parsePagination(
      { page, limit },
      { defaultLimit: 12, maxLimit: 200 }
    );

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .select("-__v")
        .sort(sortOption)
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      total,
      page: currentPage,
      totalPages: Math.ceil(total / pageLimit),
      lowStockThreshold,
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADMIN: LIGHTWEIGHT INVENTORY SUMMARY (replaces heavy /admin/dashboard call)
export const getInventorySummary = async (_req, res) => {
  try {
    const settings = await StoreSettings.findOne({ key: "default" })
      .select("lowStockThreshold")
      .lean();
    const lowStockThreshold = settings?.lowStockThreshold || 10;

    const [summary] = await Product.aggregate([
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
    ]);

    return res.status(200).json({
      success: true,
      summary: {
        totalProducts: summary?.totalProducts || 0,
        lowStockCount: summary?.lowStockCount || 0,
        outOfStockCount: summary?.outOfStockCount || 0,
        lowStockThreshold,
      },
    });
  } catch (error) {
    return handleControllerError(
      res,
      error,
      "Failed to load inventory summary"
    );
  }
};

// GET SINGLE PRODUCT
export const getProductById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true,
    })
      .select("-__v")
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to delete product");
  }
};

// PUBLIC: GET PRODUCT REVIEWS & RATING BREAKDOWN
export const getProductReviews = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true,
    })
      .select("rating numReviews")
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const { page: currentPage, limit: pageLimit } = parsePagination(req.query, {
      defaultLimit: 10,
      maxLimit: 50,
    });

    const productObjectId = new mongoose.Types.ObjectId(req.params.id);

    const [total, reviews, breakdownRows] = await Promise.all([
      Review.countDocuments({ product: productObjectId }),
      Review.find({ product: productObjectId })
        .populate("user", "name")
        .sort({ createdAt: -1 })
        .skip((currentPage - 1) * pageLimit)
        .limit(pageLimit)
        .lean(),
      Review.aggregate([
        { $match: { product: productObjectId } },
        { $group: { _id: "$rating", count: { $sum: 1 } } },
      ]),
    ]);

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const row of breakdownRows) {
      if (breakdown[row._id] !== undefined) {
        breakdown[row._id] = row.count;
      }
    }

    res.status(200).json({
      success: true,
      rating: Number(product.rating) || 0,
      numReviews: Number(product.numReviews) || total,
      total,
      page: currentPage,
      totalPages: Math.ceil(total / pageLimit) || 1,
      breakdown,
      reviews,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to load product reviews");
  }
};

// ADD PRODUCT (ADMIN)
export const createProduct = async (req, res) => {
  try {
    const {
      title,
      description,
      price,
      discount = 0,
      discountPrice,
      image,
      images = [],
      category,
      brand = "",
      stock,
      sku = "",
      isFeatured = false,
      isActive = true,
      rating = 0,
    } = req.body || {};

    if (
      typeof title !== "string" ||
      title.trim().length < 2 ||
      title.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Product title must be between 2 and 150 characters",
      });
    }

    if (
      typeof description !== "string" ||
      description.trim().length < 5 ||
      description.trim().length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be between 5 and 2000 characters",
      });
    }

    if (
      typeof category !== "string" ||
      category.trim().length < 2 ||
      category.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid category is required",
      });
    }

    if (!isValidProductImage(image)) {
      return res.status(400).json({
        success: false,
        message: "A valid primary product image is required",
      });
    }

    const numPrice = parseStrictNumber(price);
    const numStock = parseStrictNumber(stock);
    const numRating = parseStrictNumber(rating);

    if (numPrice === null || numPrice <= 0) {
      return res.status(400).json({
        success: false,
        message: "Price must be greater than 0",
      });
    }

    if (numStock === null || !Number.isInteger(numStock) || numStock < 0) {
      return res.status(400).json({
        success: false,
        message: "Stock must be a non-negative integer",
      });
    }

    let computedDiscount = parseStrictNumber(discount);
    if (computedDiscount === null) {
      return res.status(400).json({
        success: false,
        message: "Discount must be a valid number between 0 and 100",
      });
    }

    if (
      discountPrice !== undefined &&
      discountPrice !== "" &&
      discountPrice !== null
    ) {
      const numDiscountPrice = parseStrictNumber(discountPrice);
      if (
        numDiscountPrice === null ||
        numDiscountPrice < 0 ||
        numDiscountPrice > numPrice
      ) {
        return res.status(400).json({
          success: false,
          message: "Discount price must be between 0 and product price",
        });
      }
      computedDiscount = Number(
        (((numPrice - numDiscountPrice) / numPrice) * 100).toFixed(2)
      );
    }

    if (computedDiscount < 0 || computedDiscount > 100) {
      return res.status(400).json({
        success: false,
        message: "Discount must be between 0 and 100",
      });
    }

    if (numRating === null || numRating < 0 || numRating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 0 and 5",
      });
    }

    if (typeof brand !== "string" || brand.trim().length > 80) {
      return res.status(400).json({
        success: false,
        message: "Brand must be a string under 80 characters",
      });
    }

    if (typeof sku !== "string" || sku.trim().length > 64) {
      return res.status(400).json({
        success: false,
        message: "SKU must be a string under 64 characters",
      });
    }

    const normalizedSku = sku.trim().toUpperCase();

    if (normalizedSku) {
      const existingSku = await Product.findOne({ sku: normalizedSku });
      if (existingSku) {
        return res.status(400).json({
          success: false,
          message: "SKU already exists on another product",
        });
      }
    }

    if (!Array.isArray(images)) {
      return res.status(400).json({
        success: false,
        message: "Images must be an array of URLs",
      });
    }

    if (images.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Cannot attach more than 20 gallery images",
      });
    }

    const sanitizedImages = [];
    for (const url of images) {
      if (!isValidProductImage(url)) {
        return res.status(400).json({
          success: false,
          message: "All gallery images must be valid uploaded images or URLs",
        });
      }
      sanitizedImages.push(url.trim());
    }

    const parsedFeatured = parseStrictBoolean(isFeatured);
    const parsedActive = parseStrictBoolean(isActive);
    if (parsedFeatured === null || parsedActive === null) {
      return res.status(400).json({
        success: false,
        message: "isFeatured and isActive must be booleans",
      });
    }

    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      price: numPrice,
      discount: computedDiscount,
      image: image.trim(),
      images: sanitizedImages,
      category: category.trim(),
      brand: brand.trim(),
      stock: numStock,
      sku: normalizedSku,
      isFeatured: parsedFeatured,
      isActive: parsedActive,
      rating: numRating,
    });

    await logAdminActivity(req, {
      action: "CREATE_PRODUCT",
      module: "product",
      targetId: product._id,
      details: `Created product "${product.title}"`,
    });

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to create product");
  }
};

// UPDATE PRODUCT (ADMIN)
export const updateProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "price",
      "discount",
      "image",
      "images",
      "category",
      "brand",
      "stock",
      "sku",
      "rating",
      "isFeatured",
      "isActive",
    ];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.title !== undefined) {
      if (
        typeof updates.title !== "string" ||
        updates.title.trim().length < 2 ||
        updates.title.trim().length > 150
      ) {
        return res.status(400).json({
          success: false,
          message: "Product title must be between 2 and 150 characters",
        });
      }
      updates.title = updates.title.trim();
    }

    if (updates.description !== undefined) {
      if (
        typeof updates.description !== "string" ||
        updates.description.trim().length < 5 ||
        updates.description.trim().length > 2000
      ) {
        return res.status(400).json({
          success: false,
          message: "Description must be between 5 and 2000 characters",
        });
      }
      updates.description = updates.description.trim();
    }

    if (updates.category !== undefined) {
      if (
        typeof updates.category !== "string" ||
        updates.category.trim().length < 2 ||
        updates.category.trim().length > 80
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid category is required",
        });
      }
      updates.category = updates.category.trim();
    }

    if (updates.image !== undefined) {
      if (!isValidProductImage(updates.image)) {
        return res.status(400).json({
          success: false,
          message: "A valid primary product image is required",
        });
      }
      updates.image = updates.image.trim();
    }

    if (updates.images !== undefined) {
      if (!Array.isArray(updates.images)) {
        return res.status(400).json({
          success: false,
          message: "Images must be an array",
        });
      }
      if (updates.images.length > 20) {
        return res.status(400).json({
          success: false,
          message: "Cannot attach more than 20 gallery images",
        });
      }
      const validImages = [];
      for (const url of updates.images) {
        if (!isValidProductImage(url)) {
          return res.status(400).json({
            success: false,
            message: "All gallery images must be valid uploaded images or URLs",
          });
        }
        validImages.push(url.trim());
      }
      updates.images = validImages;
    }

    if (updates.brand !== undefined) {
      if (typeof updates.brand !== "string" || updates.brand.trim().length > 80) {
        return res.status(400).json({
          success: false,
          message: "Brand must be under 80 characters",
        });
      }
      updates.brand = updates.brand.trim();
    }

    if (updates.sku !== undefined) {
      if (typeof updates.sku !== "string" || updates.sku.trim().length > 64) {
        return res.status(400).json({
          success: false,
          message: "SKU must be a string under 64 characters",
        });
      }
      const normalizedSku = updates.sku.trim().toUpperCase();
      if (normalizedSku) {
        const dupSku = await Product.findOne({
          sku: normalizedSku,
          _id: { $ne: req.params.id },
        });
        if (dupSku) {
          return res.status(400).json({
            success: false,
            message: "SKU already exists on another product",
          });
        }
      }
      updates.sku = normalizedSku;
    }

    if (updates.price !== undefined) {
      const numPrice = parseStrictNumber(updates.price);
      if (numPrice === null || numPrice <= 0) {
        return res.status(400).json({
          success: false,
          message: "Price must be greater than 0",
        });
      }
      updates.price = numPrice;
    }

    const effectivePrice = updates.price ?? existing.price;

    if (
      req.body?.discountPrice !== undefined &&
      req.body?.discountPrice !== "" &&
      req.body?.discountPrice !== null
    ) {
      const numDiscountPrice = parseStrictNumber(req.body.discountPrice);
      if (
        numDiscountPrice === null ||
        numDiscountPrice < 0 ||
        numDiscountPrice > effectivePrice
      ) {
        return res.status(400).json({
          success: false,
          message: "Discount price must be between 0 and product price",
        });
      }
      updates.discount = Number(
        (((effectivePrice - numDiscountPrice) / effectivePrice) * 100).toFixed(2)
      );
    } else if (updates.discount !== undefined) {
      const numDiscount = parseStrictNumber(updates.discount);
      if (numDiscount === null || numDiscount < 0 || numDiscount > 100) {
        return res.status(400).json({
          success: false,
          message: "Discount must be between 0 and 100",
        });
      }
      updates.discount = numDiscount;
    }

    if (updates.stock !== undefined) {
      const numStock = parseStrictNumber(updates.stock);
      if (numStock === null || !Number.isInteger(numStock) || numStock < 0) {
        return res.status(400).json({
          success: false,
          message: "Stock must be a non-negative integer",
        });
      }
      updates.stock = numStock;
    }

    if (updates.rating !== undefined) {
      const numRating = parseStrictNumber(updates.rating);
      if (numRating === null || numRating < 0 || numRating > 5) {
        return res.status(400).json({
          success: false,
          message: "Rating must be between 0 and 5",
        });
      }
      updates.rating = numRating;
    }

    if (updates.isFeatured !== undefined) {
      const parsedFeatured = parseStrictBoolean(updates.isFeatured);
      if (parsedFeatured === null) {
        return res.status(400).json({
          success: false,
          message: "isFeatured must be a boolean",
        });
      }
      updates.isFeatured = parsedFeatured;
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

    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    });

    await logAdminActivity(req, {
      action: "UPDATE_PRODUCT",
      module: "product",
      targetId: product._id,
      details: `Updated product "${product.title}"`,
    });

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to update product");
  }
};

// DELETE PRODUCT (ADMIN)
export const deleteProduct = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await logAdminActivity(req, {
      action: "DELETE_PRODUCT",
      module: "product",
      targetId: product._id,
      details: `Deleted product "${product.title}"`,
    });

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    return handleControllerError(res, error, "Failed to delete product");
  }
};
