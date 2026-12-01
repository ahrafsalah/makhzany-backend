import { Router } from "express";
import mongoose from "mongoose";
import Supplier from "../models/Supplier.js";
import Item from "../models/Item.js";

const router = Router();

// الأصناف بتخزن اسم المورد كنص (Item.supplier)، فالربط بالاسم زي الفئات
const fail = (res, status, message) => res.status(status).json({ status: "fail", message });

function cleanName(value) {
  if (typeof value !== "string" || !value.trim()) return { error: "Supplier name is required" };
  const name = value.trim();
  if (name.length < 2 || name.length > 100) return { error: "Supplier name must be 2-100 characters" };
  return { name };
}

function handle(res, next, err) {
  if (err.code === 11000) return fail(res, 409, "Supplier already exists");
  if (err.name === "ValidationError") return fail(res, 400, err.message);
  next(err);
}

router.get("/", async (req, res, next) => {
  try {
    const [suppliers, counts] = await Promise.all([
      Supplier.find().sort({ name: 1 }).lean(),
      Item.aggregate([{ $group: { _id: "$supplier", count: { $sum: 1 } } }])
    ]);
    const map = new Map(counts.map((c) => [c._id, c.count]));
    const data = suppliers.map((s) => ({ ...s, numOfProducts: map.get(s.name) || 0 }));
    res.json({ status: "success", results: data.length, data });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, error } = cleanName(req.body?.name);
    if (error) return fail(res, 400, error);
    const supplier = await Supplier.create({ name });
    res.status(201).json({ status: "success", data: supplier });
  } catch (err) {
    handle(res, next, err);
  }
});

router.put("/:id", async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid supplier ID");
    const { name, error } = cleanName(req.body?.name);
    if (error) return fail(res, 400, error);

    let result;
    await session.withTransaction(async () => {
      const supplier = await Supplier.findById(req.params.id).session(session);
      if (!supplier) { result = { status: 404, message: "Supplier not found" }; return; }
      const oldName = supplier.name;
      supplier.name = name;
      await supplier.save({ session });
      // الأصناف مربوطة بالاسم، فلازم تتحدث معاه
      await Item.updateMany({ supplier: oldName }, { supplier: name }, { session });
      result = { supplier };
    });

    if (result.status) return fail(res, result.status, result.message);
    res.json({ status: "success", data: result.supplier });
  } catch (err) {
    handle(res, next, err);
  } finally {
    await session.endSession();
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 400, "Invalid supplier ID");
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) return fail(res, 404, "Supplier not found");

    const itemsCount = await Item.countDocuments({ supplier: supplier.name });
    if (itemsCount > 0)
      return res.status(400).json({
        status: "fail",
        message: "Cannot delete supplier because it has products",
        itemsCount
      });

    await supplier.deleteOne();
    res.json({ status: "success", message: "Supplier deleted successfully", data: null });
  } catch (err) {
    next(err);
  }
});

export default router;
