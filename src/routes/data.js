import express, { Router } from "express";
import mongoose from "mongoose";
import Setting from "../models/Setting.js";
import Supplier from "../models/Supplier.js";
import Category from "../models/Category.js";
import Item from "../models/Item.js";
import Move from "../models/Move.js";
import { parseCsv, toCsv } from "../utils/csv.js";

const router = Router();
const models = { settings: Setting, categories: Category, suppliers: Supplier, items: Item, moves: Move };

// نفس ترتيب الأعمدة المكتوب في الصفحة
const HEADER = ["الاسم", "الكود", "الفئة", "الوحدة", "سعر الشراء", "سعر البيع", "الكمية", "الحد الأدنى"];

const num = (v, fallback) => {
  if (v === undefined || v === "") return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`قيمة رقمية غير صالحة: ${v}`);
  return n;
};

router.get("/backup", async (req, res, next) => {
  try {
    const backup = { version: 1, createdAt: new Date() };
    for (const [name, Model] of Object.entries(models)) backup[name] = await Model.find().lean();
    res.attachment(`backup-${new Date().toISOString().slice(0, 10)}.json`);
    res.type("json").send(JSON.stringify(backup, null, 2));
  } catch (err) {
    next(err);
  }
});

// بيستبدل كل البيانات. لو أي مستند فشل يتم التراجع عن العملية كلها
router.post("/restore", express.json({ limit: "20mb" }), async (req, res, next) => {
  const data = req.body;
  if (data?.version !== 1 || !Object.keys(models).every((k) => Array.isArray(data[k])))
    return res.status(400).json({ status: "fail", message: "ملف النسخة الاحتياطية غير صالح" });

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const [name, Model] of Object.entries(models)) {
        await Model.deleteMany({}, { session });
        if (data[name].length) await Model.insertMany(data[name], { session });
      }
    });
    res.json({ status: "success", message: "تمت استعادة البيانات" });
  } catch (err) {
    if (err.name === "ValidationError" || err.name === "MongoBulkWriteError" || err.code === 11000)
      return res.status(400).json({ status: "fail", message: err.message });
    next(err);
  } finally {
    await session.endSession();
  }
});

router.get("/items.csv", async (req, res, next) => {
  try {
    const items = await Item.find().sort({ name: 1 }).lean();
    res.attachment("items.csv");
    res.type("text/csv").send(
      toCsv([HEADER, ...items.map((i) => [
        i.name, i.sku, i.category, i.unit, i.costPrice, i.sellPrice, i.quantity, i.minStock
      ])])
    );
  } catch (err) {
    next(err);
  }
});

// أصناف جديدة فقط: الكود الموجود بالفعل بيتخطى ويظهر في errors
router.post("/items/import", express.text({ type: "text/csv", limit: "5mb" }), async (req, res, next) => {
  if (typeof req.body !== "string" || !req.body.trim())
    return res.status(400).json({ status: "fail", message: "أرسل ملف CSV (Content-Type: text/csv)" });
  try {
    const [, ...rows] = parseCsv(req.body); // أول سطر عناوين
    const settings = await Setting.findOne({ key: "main" });
    let added = 0;
    const errors = [];

    for (const [i, row] of rows.entries()) {
      const [name, sku, catName, unit, cost, sell, qty, min] = row.map((v) => v.trim());
      try {
        if (!name || !sku) throw new Error("الاسم والكود مطلوبان");
        const category = catName || "general";
        if (category.length < 2 || category.length > 50) throw new Error("اسم الفئة لازم يكون من 2 إلى 50 حرف");

        if (!(await Category.exists({ name: category }))) await Category.create({ name: category });

        await Item.create({
          name,
          sku,
          category,
          unit: unit || settings?.defaultUnit || "pcs",
          costPrice: num(cost, 0),
          sellPrice: num(sell, 0),
          quantity: num(qty, 0),
          minStock: num(min, settings?.defaultMinStock ?? 5)
        });
        added++;
      } catch (err) {
        errors.push({
          line: i + 2,
          message: err.code === 11000 ? "الكود موجود بالفعل" : err.message
        });
      }
    }
    res.json({ status: "success", added, errors });
  } catch (err) {
    next(err);
  }
});

export default router;
