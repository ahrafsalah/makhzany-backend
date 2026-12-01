
import { Router } from "express";
import mongoose from "mongoose";
import Item from "../models/Item.js";
import Category from "../models/Category.js";

const router = Router();

// GET ALL CATEGORIES
router.get("/", async (req, res, next) => {
  try {
    const { search } = req.query;

    const filter = {};

    if (typeof search === "string" && search.trim()) {
      filter.name = {
        $regex: search.trim(),
        $options: "i"
      };
    }
   
    const categories = await Category.find(filter)
      .sort({ numOfProducts: -1 })
      .lean();

      const categoriesWithCounts = await Promise.all(categories.map(async (category) => {
        const numOfProducts = await Item.countDocuments({ category: category.name });
        return {
          ...category,
          numOfProducts
        };
      }));
 categoriesWithCounts.sort((a, b) => b.numOfProducts - a.numOfProducts);   // ← هنا

    res.status(200).json({
      status: "success",
      results: categories.length,
      data: categoriesWithCounts
    });

  } catch (error) {
    next(error);
  }
});


// GET CATEGORY BY ID
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        status: "fail",
        message: "Invalid category ID"
      });
    }

    const category = await Category.findById(id);

    if (!category) {
      return res.status(404).json({
        status: "fail",
        message: "Category not found"
      });
    }

    res.status(200).json({
      status: "success",
      data: category
    });

  } catch (error) {
    next(error);
  }
});


// CREATE CATEGORY
router.post("/", async (req, res, next) => {
  try {
    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        status: "fail",
        message: "Category name is required"
      });
    }

    const trimmedName = name.trim();

    if (trimmedName.length > 100) {
      return res.status(400).json({
        status: "fail",
        message: "Category name must not exceed 100 characters"
      });
    }

    const existingCategory = await Category.findOne({
      name: trimmedName
    });

    if (existingCategory) {
      return res.status(409).json({
        status: "fail",
        message: "Category already exists"
      });
    }

    const category = await Category.create({
      name: trimmedName
    });

    res.status(201).json({
      status: "success",
      data: category
    });

  } catch (error) {
    next(error);
  }
});


// UPDATE CATEGORY
router.put("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        status: "fail",
        message: "Invalid category ID"
      });
    }

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        status: "fail",
        message: "Category name is required"
      });
    }

    const trimmedName = name.trim();

    if (trimmedName.length > 100) {
      return res.status(400).json({
        status: "fail",
        message: "Category name must not exceed 100 characters"
      });
    }

    const category = await Category.findById(id);

    if (!category) {
      return res.status(404).json({
        status: "fail",
        message: "Category not found"
      });
    }

    const existingCategory = await Category.findOne({
      name: trimmedName,
      _id: { $ne: id }
    });

    if (existingCategory) {
      return res.status(409).json({
        status: "fail",
        message: "Category name already exists"
      });
    }

    const oldName = category.name;
category.name = trimmedName;
await category.save();
await Item.updateMany({ category: oldName }, { category: trimmedName });
    await category.save();

    res.status(200).json({
      status: "success",
      data: category
    });

  } catch (error) {
    next(error);
  }
});


// DELETE CATEGORY
router.delete("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        status: "fail",
        message: "Invalid category ID"
      });
    }

    const category = await Category.findById(id);

    if (!category) {
      return res.status(404).json({
        status: "fail",
        message: "Category not found"
      });
    }

    const itemsCount = await Item.countDocuments({
      category: category.name
    });

    if (itemsCount > 0) {
      return res.status(400).json({
        status: "fail",
        message: "Cannot delete category because it contains products",
        itemsCount
      });
    }

    await category.deleteOne();

    res.status(200).json({
      status: "success",
      message: "Category deleted successfully",
      data: null
    });

  } catch (error) {
    next(error);
  }
});

export default router;
