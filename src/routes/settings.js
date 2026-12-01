import { Router } from "express";
import Setting from "../models/Setting.js";

const router = Router();
const FIELDS = ["warehouseName", "currency", "defaultMinStock", "lowStockAlert", "allowNegativeStock", "defaultUnit"];

export const getSettings = () =>
  Setting.findOneAndUpdate(
    { key: "main" },
    { $setOnInsert: { key: "main" } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

router.get("/", async (req, res, next) => {
  try {
    res.json({ status: "success", data: await getSettings() });
  } catch (err) {
    next(err);
  }
});

router.put("/", async (req, res, next) => {
  try {
    const settings = await getSettings();
    for (const f of FIELDS) if (req.body?.[f] !== undefined) settings[f] = req.body[f];
    await settings.save();
    res.json({ status: "success", data: settings });
  } catch (err) {
    if (err.name === "ValidationError")
      return res.status(400).json({ status: "fail", message: err.message });
    next(err);
  }
});

export default router;
