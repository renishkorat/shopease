
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Product title is required"],
      trim: true,
      minlength: [2, "Product title must be at least 2 characters"],
      maxlength: [150, "Product title cannot exceed 150 characters"],
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      minlength: [5, "Description must be at least 5 characters"],
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    discount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    image: {
      type: String,
      required: true,
      trim: true,
      maxlength: [1000, "Image URL cannot exceed 1000 characters"],
    },

    images: {
      type: [String],
      default: [],
    },

    sku: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
      maxlength: [64, "SKU cannot exceed 64 characters"],
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    category: {
      type: String,
      required: true,
      trim: true,
      minlength: [2, "Category must be at least 2 characters"],
      maxlength: [80, "Category cannot exceed 80 characters"],
    },

    brand: {
      type: String,
      default: "",
      trim: true,
      maxlength: [80, "Brand cannot exceed 80 characters"],
    },

    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    numReviews: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ isActive: 1, createdAt: -1 });
productSchema.index({ isActive: 1, category: 1, createdAt: -1 });
productSchema.index({ isActive: 1, price: 1 });
productSchema.index({ isActive: 1, rating: -1 });
productSchema.index({ isActive: 1, isFeatured: 1 });
productSchema.index({ stock: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ category: 1 });
productSchema.index({ sku: 1 });

const Product = mongoose.model("Product", productSchema);

export default Product;
