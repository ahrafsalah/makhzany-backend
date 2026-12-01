import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./swagger.js";
import { connectDB } from "./config/db.js";
import itemsRouter from "./routes/items.routes.js";
import movesRouter from "./routes/moves.routes.js";
import reportsRouter from "./routes/reports.routes.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import categoryRoutes from "./routes/category.route.js";
import dataRoutes from "./routes/data.js";
import settingsRoutes from "./routes/settings.js";
import supplierRoutes from "./routes/suppliers.js";

const app = express();

app.use(
  helmet({
    contentSecurityPolicy: false // مهم للسماح بتحميل سكربتات وستايلات Swagger UI
  })
);
app.use(
  cors({
    origin:
      process.env.CORS_ORIGIN === "*" || !process.env.CORS_ORIGIN
        ? true
        : process.env.CORS_ORIGIN.split(",")
  })
);
app.use(morgan("dev"));
app.use(express.json({ limit: "1mb" }));

// واجهة Swagger UI على /api-docs (تعمل محلياً وعلى Vercel)
const swaggerUiOptions = {
  customCssUrl: "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui.min.css",
  customJs: [
    "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui-bundle.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14/swagger-ui-standalone-preset.min.js"
  ]
};

app.get("/api-docs.json", (req, res) => res.json(swaggerSpec));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerUiOptions));

// التأكد من الاتصال بقاعدة البيانات قبل أي طلب API
app.use("/api", async (req, res, next) => {
  try {
    await connectDB(process.env.MONGODB_URI);
    next();
  } catch (err) {
    next(err);
  }
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString()
  });
});

app.use("/api/products", itemsRouter);
app.use("/api/moves", movesRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/categories", categoryRoutes);
app.use("/api/data", dataRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;