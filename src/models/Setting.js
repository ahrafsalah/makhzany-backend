import mongoose from "mongoose";

const settingSchema = new mongoose.Schema(
  {
    // مفتاح ثابت يضمن وجود مستند إعدادات واحد فقط
    key: { type: String, default: "main", unique: true, immutable: true },
    warehouseName: { type: String, default: "المخزن الرئيسي", trim: true },
    currency: { type: String, default: "ج.م", trim: true },
    defaultMinStock: { type: Number, default: 5, min: 0 },
    lowStockAlert: { type: Boolean, default: true },
    allowNegativeStock: { type: Boolean, default: false },
    defaultUnit: { type: String, default: "pcs", trim: true }
  },
  { timestamps: true }
);

export default mongoose.model("Setting", settingSchema);
