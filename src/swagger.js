export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "Mkhzny Inventory API",
    version: "1.0.0",
    description: "REST API documentation for Mkhzny inventory management system"
  },
  servers: [
    { url: "/", description: "Current server (Local / Vercel)" }
  ],
  tags: [
    { name: "Health", description: "Server health check" },
    { name: "Items", description: "Inventory items management" },
    { name: "Moves", description: "Stock movements (in, out, adjust)" },
    { name: "Settings", description: "Warehouse settings" },
    { name: "Reports", description: "Inventory reports and summaries" }
  ],
  components: {
    schemas: {
      ItemInput: {
        type: "object",
        required: ["sku", "name"],
        properties: {
          sku: { type: "string", example: "ITM-1004" },
          barcode: { type: "string", example: "123456789012" },
          name: { type: "string", example: "شاشة Dell 24 بوصة" },
          category: { type: "string", example: "إلكترونيات" },
          unit: { type: "string", example: "pcs" },
          quantity: { type: "number", example: 10 },
          minStock: { type: "number", example: 3 },
          costPrice: { type: "number", example: 4500 },
          sellPrice: { type: "number", example: 5300 },
          supplier: { type: "string", example: "شركة Dell" },
          location: { type: "string", example: "A3" },
          expiry: { type: "string", format: "date", example: "2023-12-31" },
          notes: { type: "string", example: "ضمان سنة" }
        }
      },
      MoveInput: {
        type: "object",
        required: ["itemId", "type", "quantity"],
        properties: {
          itemId: { type: "string", example: "6744c1a2b3d4e5f6a7b8c9d0" },
          type: { type: "string", enum: ["in", "out", "adjust"], example: "in" },
          quantity: { type: "number", example: 5 },
          reference: { type: "string", example: "PO-102" },
          note: { type: "string", example: "توريد جديد" }
        }
      },
      SettingInput: {
        type: "object",
        properties: {
          warehouseName: { type: "string", example: "المخزن الرئيسي" },
          currency: { type: "string", example: "EGP" },
          lowStockAlert: { type: "boolean", example: true },
          allowNegativeStock: { type: "boolean", example: false },
          defaultUnit: { type: "string", example: "pcs" }
        }
      }
    }
  },
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Check API status",
        responses: {
          200: { description: "Server is healthy" }
        }
      }
    },
    "/api/products": {
      get: {
        tags: ["Products"],
        summary: "Get all products",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" }, description: "Search by name, SKU, or category" },
          { name: "category", in: "query", schema: { type: "string" }, description: "Filter by category" },
          { name: "lowStock", in: "query", schema: { type: "string", enum: ["true", "false"] }, description: "Return only low-stock products" }
        ],
        responses: { 200: { description: "List of products" } }
      },
      post: {
        tags: ["Products"],
        summary: "Create a new product",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/ItemInput" } }
          }
        },
        responses: { 201: { description: "Product created" } }
      }
    },
    "/api/products/{id}": {
      get: {
        tags: ["Products"],
        summary: "Get product by ID",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Product details" },
          404: { description: "Product not found" }
        }
      },
      put: {
        tags: ["Products"],
        summary: "Update a product",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/ItemInput" } }
          }
        },
        responses: { 200: { description: "Product updated" } }
      },
      delete: {
        tags: ["Products"],
        summary: "Delete a product",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
          { name: "cascadeMoves", in: "query", schema: { type: "string", enum: ["true", "false"] } }
        ],
        responses: { 200: { description: "Product deleted" } }
      }
    },
    "/api/moves": {
      get: {
        tags: ["Moves"],
        summary: "Get all stock movements",
        parameters: [
          { name: "itemId", in: "query", schema: { type: "string" } },
          { name: "type", in: "query", schema: { type: "string", enum: ["in", "out", "adjust"] } }
        ],
        responses: { 200: { description: "List of stock moves" } }
      },
      post: {
        tags: ["Moves"],
        summary: "Record a stock movement (in, out, adjust)",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/MoveInput" } }
          }
        },
        responses: {
          201: { description: "Move recorded and stock updated" },
          400: { description: "Invalid request or insufficient stock" }
        }
      }
    },
    "/api/moves/{id}": {
      delete: {
        tags: ["Moves"],
        summary: "Delete a move record",
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Move deleted" } }
      }
    },
    "/api/settings": {
      get: {
        tags: ["Settings"],
        summary: "Get warehouse settings",
        responses: { 200: { description: "Warehouse settings" } }
      },
      put: {
        tags: ["Settings"],
        summary: "Update warehouse settings",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { $ref: "#/components/schemas/SettingInput" } }
          }
        },
        responses: { 200: { description: "Settings updated" } }
      }
    },
    "/api/reports/summary": {
      get: {
        tags: ["Reports"],
        summary: "Get inventory summary report",
        responses: { 200: { description: "Inventory summary and metrics" } }
      }
    }
  }
};