import { Router } from "express";
import Item from "../models/Item.js";
import Move from "../models/Move.js";

const router = Router();


import {
  generateSKU,
  generateBarcode
} from "../utils/generateItemCodes.js";

const generateUniqueCode = async (field, generator) => {
  let code;
  let exists = true;

  while (exists) {
    code = generator();
    exists = await Item.exists({ [field]: code });
  }

  return code;
};

router.get("/", async (req, res, next) => {
  try {
    const { search, category, lowStock } = req.query;

    const filter = {};

    if (category && category !== "all") {
      filter.category = category.trim();
    }

    if (search && search.trim()) {
      const q = search.trim();

      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { sku: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } }
      ];
    }

    if (lowStock === "true") {
      // الكمية أقل من أو تساوي الحد الأدنى
      filter.$expr = {
        $lte: ["$quantity", "$minStock"]
      };
    }

    if (lowStock === "false") {
      // الكمية أعلى من الحد الأدنى
      filter.$expr = {
        $gt: ["$quantity", "$minStock"]
      };
    }

    if (lowStock === "out") {
      // الكمية صفر أو أقل
      filter.quantity = { $lte: 0 };
    }

    const items = await Item.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      status: "success",
      results: items.length,
      data: items
    });

  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ status: "fail", message: "Item not found" });
    }
    res.json({ status: "success", data: item });
  } catch (err) {
    next(err);
  }
});


router.post("/", async (req, res, next) => {
  try {
    const payload = { ...req.body };

    // Generate SKU if empty
    if (!payload.sku?.trim()) {
      payload.sku = await generateUniqueCode(
        "sku",
        generateSKU
      );
    } else {
      payload.sku = payload.sku.trim().toUpperCase();
    }

    // Generate Barcode if empty
    if (!payload.barcode?.trim()) {
      payload.barcode = await generateUniqueCode(
        "barcode",
        generateBarcode
      );
    } else {
      payload.barcode = payload.barcode.trim();
    }

    // Check duplicate codes
    const duplicate = await Item.findOne({
      $or: [
        { sku: payload.sku },
        { barcode: payload.barcode }
      ]
    });

    if (duplicate) {
      return res.status(409).json({
        status: "fail",
        message: "SKU or Barcode already exists"
      });
    }

    const item = await Item.create(payload);

    res.status(201).json({
      status: "success",
      data: item
    });

  } catch (err) {
    next(err);
  }
});



router.put("/:id", async (req, res, next) => {
  try {
    const payload = { ...req.body };

    if (payload.sku !== undefined) {
      payload.sku = payload.sku.trim().toUpperCase();
    }

    if (payload.barcode !== undefined) {
      payload.barcode = payload.barcode.trim();
    }

    const duplicateConditions = [];

    if (payload.sku) {
      duplicateConditions.push({ sku: payload.sku });
    }

    if (payload.barcode) {
      duplicateConditions.push({ barcode: payload.barcode });
    }

    if (duplicateConditions.length) {
      const duplicate = await Item.findOne({
        _id: { $ne: req.params.id },
        $or: duplicateConditions
      });

      if (duplicate) {
        return res.status(409).json({
          status: "fail",
          message: "SKU or Barcode already exists"
        });
      }
    }

    const item = await Item.findByIdAndUpdate(
      req.params.id,
      payload,
      {
        new: true,
        runValidators: true
      }
    );

    if (!item) {
      return res.status(404).json({
        status: "fail",
        message: "Item not found"
      });
    }

    res.json({
      status: "success",
      data: item
    });

  } catch (err) {
    next(err);
  }
});


router.delete("/:id", async (req, res, next) => {
  try {
    const item = await Item.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ status: "fail", message: "Item not found" });
    }

    if (req.query.cascadeMoves === "true") {
      await Move.deleteMany({ item: item._id });
    }

    res.json({ status: "success", data: null });
  } catch (err) {
    next(err);
  }
});

export default router;
