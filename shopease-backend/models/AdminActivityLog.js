import mongoose from "mongoose";

const adminActivityLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
    adminName: {
      type: String,
      default: "",
      trim: true,
    },
    adminEmail: {
      type: String,
      default: "",
      trim: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    module: {
      type: String,
      required: true,
      trim: true,
    },
    targetId: {
      type: String,
      default: "",
      trim: true,
    },
    details: {
      type: String,
      default: "",
      trim: true,
    },
    ip: {
      type: String,
      default: "",
    },
    userAgent: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
    collection: "admin_activity_logs",
  }
);

adminActivityLogSchema.index({ createdAt: -1 });
adminActivityLogSchema.index({ module: 1, createdAt: -1 });

const AdminActivityLog = mongoose.model(
  "AdminActivityLog",
  adminActivityLogSchema
);

export default AdminActivityLog;
