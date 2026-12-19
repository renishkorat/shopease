import mongoose from "mongoose";

const storeSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    storeName: {
      type: String,
      default: "ShopEase",
      trim: true,
      minlength: [2, "Store name must be at least 2 characters"],
      maxlength: [100, "Store name cannot exceed 100 characters"],
    },
    supportEmail: {
      type: String,
      default: "support@shopease.com",
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid support email address"],
    },
    supportPhone: {
      type: String,
      default: "",
      trim: true,
      maxlength: [20, "Support phone cannot exceed 20 characters"],
      match: [/^(?:[0-9]{10})?$/, "Support phone must be 10 digits"],
    },
    storeAddress: {
      type: String,
      default: "",
      trim: true,
      maxlength: [300, "Store address cannot exceed 300 characters"],
    },
    currency: {
      type: String,
      default: "INR",
      trim: true,
      uppercase: true,
      minlength: [1, "Currency is required"],
      maxlength: [10, "Currency cannot exceed 10 characters"],
    },
    currencySymbol: {
      type: String,
      default: "₹",
      trim: true,
      minlength: [1, "Currency symbol is required"],
      maxlength: [5, "Currency symbol cannot exceed 5 characters"],
    },
    freeShippingThreshold: {
      type: Number,
      default: 999,
      min: 0,
    },
    shippingFee: {
      type: Number,
      default: 49,
      min: 0,
    },
    lowStockThreshold: {
      type: Number,
      default: 10,
      min: 1,
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: "store_settings",
  }
);

const StoreSettings = mongoose.model("StoreSettings", storeSettingsSchema);

export default StoreSettings;
