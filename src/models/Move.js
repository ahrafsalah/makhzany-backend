import mongoose from "mongoose";

// أسباب كل نوع حركة (القيمة اللي بتتخزن -> النص اللي بيظهر)
export const REASONS = {
  in: {
    purchase: "شراء من مورد",
    customer_return: "مرتجع من عميل",
    opening_balance: "رصيد افتتاحي",
    production: "إنتاج / تصنيع",
    other: "أخرى"
  },
  out: {
    sale: "بيع",
    consumption: "استهلاك",
    damaged: "تالف",
    other: "أخرى"
  },
  adjust: {
    stocktake: "جرد"
  }
};

// سطر لكل صنف داخل الحركة
const lineSchema = new mongoose.Schema(
  {
    item: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Item",
      required: [true, "Item reference is required"]
    },
    // in/out: الكمية الداخلة أو الخارجة
    // adjust: الكمية الفعلية الموجودة على الرف
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [0, "Quantity cannot be negative"]
    },
    previousQuantity: { type: Number, required: true, min: 0 },
    newQuantity: { type: Number, required: true, min: 0 },
    // newQuantity - previousQuantity (ممكن تكون بالسالب)
    difference: { type: Number, required: true },
    unitPrice: { type: Number, default: 0, min: 0 },
    // في الجرد ممكن تكون بالسالب (عجز)
    lineTotal: { type: Number, default: 0 }
  },
  { _id: false }
);

const moveSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: Object.keys(REASONS),
      required: [true, "Movement type is required"]
    },
    reason: {
      type: String,
      required: [true, "Reason is required"],
      validate: {
        validator(value) {
          return Object.hasOwn(REASONS[this.type] || {}, value);
        },
        message: "Reason does not match movement type"
      }
    },
    // رقم الفاتورة / المرجع (اختياري - للدخول والخروج فقط)
    invoiceNumber: { type: String, default: "", trim: true },
    // المورد في الدخول / العميل في الخروج (اختياري)
    party: { type: String, default: "", trim: true },
    lines: {
      type: [lineSchema],
      validate: {
        validator: (lines) => lines.length > 0,
        message: "At least one item is required"
      }
    },
    total: { type: Number, default: 0 },
    note: { type: String, default: "", trim: true },
    movedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

moveSchema.index({ movedAt: -1 });
moveSchema.index({ "lines.item": 1, movedAt: -1 });
moveSchema.index({ invoiceNumber: 1 });

export default mongoose.model("Move", moveSchema);
