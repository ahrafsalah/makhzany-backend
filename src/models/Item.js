
import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: [true, "SKU is required"],
      unique: true,
      trim: true,
      uppercase: true
    },

    barcode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },

    name: {
      type: String,
      required: [true, "Item name is required"],
      trim: true
    },

    category: {
      type: String,
      default: "general",
      trim: true
    },
    numOfShelf: {
      type: Number,
      default: null,

    },
    unit: {
      type: String,
      default: "pcs",
      trim: true
    },

    quantity: {
      type: Number,
      default: 0,
      min: [0, "Quantity cannot be negative"]
    },

    minStock: {
      type: Number,
      default: 0,
      min: [0, "Minimum stock cannot be negative"]
    },

    costPrice: {
      type: Number,
      default: 0,
      min: [0, "Cost price cannot be negative"]
    },

    sellPrice: {
      type: Number,
      default: 0,
      min: [0, "Sell price cannot be negative"]
    },

    supplier: {
      type: String,
      default: "",
      trim: true
    },

    location: {
      type: String,
      default: "",
      trim: true
    },

    expiry: {
      type: Date,
      default: null
    },

    notes: {
      type: String,
      default: "",
      trim: true
    }
  },
  { timestamps: true }
);

itemSchema.index({ name: "text", sku: "text", category: "text" });

export default mongoose.model("Item", itemSchema);
