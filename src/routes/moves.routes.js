import { Router } from "express";
import mongoose from "mongoose";
import Item from "../models/Item.js";
import Move, { REASONS } from "../models/Move.js";

const router = Router();

// أسماء حقول الأسعار في موديل Item
const PURCHASE_PRICE = "costPrice";
const SALE_PRICE = "sellPrice";

const ITEM_FIELDS = "name sku unit category";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const isId = (id) => mongoose.isValidObjectId(id);
const round = (n) => Math.round(n * 1000) / 1000;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function sendError(res, next, err) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ status: "fail", message: err.message });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ status: "fail", message: err.message });
  }
  next(err);
}

// قيمة رقمية مبعوتة فعلًا (مش فاضية ولا null) وأكبر من أو تساوي صفر
function parseNumber(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function validateBody({ type, reason, lines, movedAt }) {
  if (!Object.hasOwn(REASONS, type)) {
    throw new HttpError(400, "Type must be in, out or adjust");
  }

  const finalReason = type === "adjust" ? "stocktake" : reason;
  if (!Object.hasOwn(REASONS[type], finalReason)) {
    throw new HttpError(400, `Reason must be one of: ${Object.keys(REASONS[type]).join(", ")}`);
  }

  if (!Array.isArray(lines) || lines.length === 0) {
    throw new HttpError(400, "At least one item is required");
  }

  const seen = new Set();
  const parsedLines = lines.map((line, i) => {
    const itemId = line?.itemId;
    const quantity = parseNumber(line?.quantity);

    if (typeof itemId !== "string" || !isId(itemId)) {
      throw new HttpError(400, `Line ${i + 1}: valid itemId is required`);
    }
    if (seen.has(itemId.toLowerCase())) {
      throw new HttpError(400, `Line ${i + 1}: item is repeated`);
    }
    seen.add(itemId.toLowerCase());

    // في الجرد الصفر مسموح (الرف فاضي)
    if (quantity === null || (type !== "adjust" && quantity === 0)) {
      throw new HttpError(400, `Line ${i + 1}: invalid quantity`);
    }

    let unitPrice;
    if (line.unitPrice !== undefined && line.unitPrice !== null && line.unitPrice !== "") {
      unitPrice = parseNumber(line.unitPrice);
      if (unitPrice === null) {
        throw new HttpError(400, `Line ${i + 1}: invalid unitPrice`);
      }
    }

    return { itemId, quantity, unitPrice };
  });

  const date = movedAt ? new Date(movedAt) : new Date();
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, "Invalid movedAt date");
  }

  return { type, reason: finalReason, lines: parsedLines, movedAt: date };
}

// أسباب كل نوع (للـ select في الواجهة)
router.get("/reasons", (req, res) => {
  res.json({ status: "success", data: REASONS });
});

router.get("/", async (req, res, next) => {
  try {
    const { itemId, type, invoiceNumber } = req.query;
    const filter = {};

    if (itemId) {
      if (!isId(itemId)) throw new HttpError(400, "Invalid itemId");
      filter["lines.item"] = itemId;
    }
    if (typeof type === "string" && Object.hasOwn(REASONS, type)) {
      filter.type = type;
    }
    // بحث برقم الفاتورة (جزء منه كفاية)
    if (typeof invoiceNumber === "string" && invoiceNumber.trim()) {
      filter.invoiceNumber = new RegExp(escapeRegex(invoiceNumber.trim()), "i");
    }

    const moves = await Move.find(filter)
      .populate("lines.item", ITEM_FIELDS)
      .sort({ movedAt: -1, createdAt: -1 });

    res.json({ status: "success", results: moves.length, data: moves });
  } catch (err) {
    sendError(res, next, err);
  }
});

router.post("/", async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const body = req.body || {};
    const { type, reason, lines, movedAt } = validateBody(body);
    const isStocktake = type === "adjust";
    let moveId;

    // withTransaction بتعمل commit و abort وإعادة المحاولة لوحدها
    await session.withTransaction(async () => {
      const moveLines = [];

      // بالترتيب: عمليات نفس الـ session ماينفعش تشتغل بالتوازي
      for (const line of lines) {
        const item = await Item.findById(line.itemId).session(session);
        if (!item) throw new HttpError(404, `Item not found: ${line.itemId}`);

        const previousQuantity = item.quantity;
        let newQuantity;

        if (type === "in") {
          newQuantity = round(previousQuantity + line.quantity);
        } else if (type === "out") {
          if (line.quantity > previousQuantity) {
            throw new HttpError(
              400,
              `الكمية غير كافية للصنف "${item.name}". المتاح: ${previousQuantity}، المطلوب: ${line.quantity}`
            );
          }
          newQuantity = round(previousQuantity - line.quantity);
        } else {
          newQuantity = line.quantity;
        }

        // الخروج بسعر البيع لو السبب بيع، وغير كده بسعر الشراء
        const priceField = type === "out" && reason === "sale" ? SALE_PRICE : PURCHASE_PRICE;
        const unitPrice = isStocktake
          ? item.get(PURCHASE_PRICE) ?? 0
          : line.unitPrice ?? item.get(priceField) ?? 0;

        const difference = round(newQuantity - previousQuantity);
        const lineTotal = round((isStocktake ? difference : line.quantity) * unitPrice);

        item.quantity = newQuantity;

        // سعر الشراء يتحدث بآخر سعر في الشراء من مورد فقط
        if (type === "in" && reason === "purchase" && line.unitPrice > 0) {
          item.set(PURCHASE_PRICE, line.unitPrice);
        }

        await item.save({ session });

        moveLines.push({
          item: item._id,
          quantity: line.quantity,
          previousQuantity,
          newQuantity,
          difference,
          unitPrice,
          lineTotal
        });
      }

      const [move] = await Move.create(
        [
          {
            type,
            reason,
            invoiceNumber: isStocktake ? "" : String(body.invoiceNumber ?? ""),
            party: isStocktake ? "" : String(body.party ?? ""),
            lines: moveLines,
            total: round(moveLines.reduce((sum, l) => sum + l.lineTotal, 0)),
            note: String(body.note ?? ""),
            movedAt
          }
        ],
        { session }
      );

      moveId = move._id;
    });

    const move = await Move.findById(moveId).populate("lines.item", ITEM_FIELDS);
    res.status(201).json({ status: "success", data: move });
  } catch (err) {
    sendError(res, next, err);
  } finally {
    await session.endSession();
  }
});


router.delete("/:id", async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    if (!isId(req.params.id)) throw new HttpError(400, "Invalid move id");

    await session.withTransaction(async () => {
      const move = await Move.findById(req.params.id).session(session);
      if (!move) throw new HttpError(404, "Move not found");

      for (const line of move.lines) {
        const item = await Item.findById(line.item).session(session);
        if (!item) continue; // الصنف نفسه اتمسح

        const restored = round(item.quantity - line.difference);
        if (restored < 0) {
          throw new HttpError(400, `لا يمكن حذف الحركة: رصيد "${item.name}" هيبقى بالسالب`);
        }

        item.quantity = restored;
        await item.save({ session });
      }

      await move.deleteOne({ session });
    });

    res.json({ status: "success", data: null });
  } catch (err) {
    sendError(res, next, err);
  } finally {
    await session.endSession();
  }
});

export default router;
