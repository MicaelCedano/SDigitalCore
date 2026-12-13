import { z } from "zod";

export interface WarehouseProductItem {
  id: string;
  code: string;
  name: string;
  brand: string;
  color?: string;
  capacity?: string;
  description?: string;
  boxes: number;
  unitsPerBox: number;
  looseUnits: number;
  totalUnits: number;
}

export interface WarehouseOverviewData {
  products: WarehouseProductItem[];
  branches: string[];
  suppliers: string[];
}

export const stockCountItemSchema = z.object({
  productId: z.string().min(1),
  code: z.string(),
  name: z.string(),
  theoreticalUnits: z.number().int().min(0),
  countedUnits: z.number().int().min(0),
});

export const stockCountSubmissionSchema = z.object({
  branch: z.string().trim().min(1, "Selecciona una sucursal o almacén"),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.array(stockCountItemSchema).min(1, "Debes contar al menos un producto"),
  commandId: z.string().uuid().optional(),
});

export type StockCountSubmission = z.infer<typeof stockCountSubmissionSchema>;

export const goodsReceiptItemSchema = z.object({
  productId: z.string().optional(),
  brand: z.string().trim().min(1, "Indica la marca"),
  model: z.string().trim().min(1, "Indica el modelo"),
  color: z.string().trim().optional().default(""),
  capacity: z.string().trim().optional().default(""),
  boxes: z.number().int().min(0).default(0),
  unitsPerBox: z.number().int().min(0).default(1),
  looseUnits: z.number().int().min(0).default(0),
  quantity: z.number().int().min(1, "La cantidad debe ser mayor a 0"),
  notes: z.string().trim().optional().default(""),
  imeis: z.array(z.string().trim().min(14).max(18)).optional().default([]),
});

export const goodsReceiptSubmissionSchema = z.object({
  supplierName: z.string().trim().min(1, "Indica el suplidor o proveedor"),
  branch: z.string().trim().min(1, "Selecciona la sucursal"),
  notes: z.string().trim().max(500).optional().default(""),
  items: z.array(goodsReceiptItemSchema).min(1, "Agrega al menos un artículo"),
  commandId: z.string().uuid().optional(),
});

export type GoodsReceiptSubmission = z.infer<typeof goodsReceiptSubmissionSchema>;

export const warehouseMovementSubmissionSchema = z.object({
  type: z.enum(["TRANSFER", "IN", "OUT", "ADJUSTMENT"]),
  sourceLocation: z.string().trim().min(1, "Indica el origen"),
  targetLocation: z.string().trim().optional().default(""),
  productId: z.string().min(1, "Selecciona un producto"),
  boxes: z.number().int().min(0).default(0),
  units: z.number().int().min(0).default(0),
  reason: z.string().trim().min(1, "Indica el motivo o justificación"),
  note: z.string().trim().max(500).optional().default(""),
  commandId: z.string().uuid().optional(),
});

export type WarehouseMovementSubmission = z.infer<typeof warehouseMovementSubmissionSchema>;
