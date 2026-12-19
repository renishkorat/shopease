import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [100, "Name cannot exceed 100 characters"],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"],
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
      maxlength: [20, "Phone number cannot exceed 20 characters"],
      match: [/^(?:[0-9]{10})?$/, "Phone number must be 10 digits"],
    },

    resetPasswordToken: {
      type: String,
      select: false,
    },

    resetPasswordExpire: {
      type: Date,
      select: false,
    },

    activeSessionId: {
      type: String,
      default: null,
      select: false,
    },

    activeSessionExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },

    isTabClosing: {
      type: Boolean,
      default: false,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: "admins",
  }
);

const Admin = mongoose.model("Admin", adminSchema);

export default Admin;
