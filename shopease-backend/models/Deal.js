
import mongoose from "mongoose";

const dealSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Deal title is required"],
      trim: true,
      minlength: [2, "Deal title must be at least 2 characters"],
      maxlength: [120, "Deal title cannot exceed 120 characters"],
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    discount: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
    },

    image: {
      type: String,
      default: "",
      trim: true,
      maxlength: [1000, "Image URL cannot exceed 1000 characters"],
    },

    startDate: {
      type: Date,
      default: Date.now,
    },

    endDate: {
      type: Date,
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

dealSchema.index({ isActive: 1, startDate: 1, endDate: 1, createdAt: -1 });
dealSchema.index({ product: 1 });

const Deal = mongoose.model("Deal", dealSchema);

export default Deal;
