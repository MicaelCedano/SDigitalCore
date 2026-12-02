-- Índices para llaves foráneas que se consultan al abrir recibos, conteos,
-- movimientos de almacén, facturas y la cola de garantías de cada técnico.
-- Solo agrega índices: no modifica ni borra datos. IF NOT EXISTS la hace
-- segura de re-ejecutar. Aplicar manualmente en Supabase (SQL Editor).

CREATE INDEX IF NOT EXISTS "goods_receipt_item_receipt_id_idx"
  ON "goods_receipt_item" ("receipt_id");

CREATE INDEX IF NOT EXISTS "stock_count_item_count_id_idx"
  ON "stock_count_item" ("count_id");

CREATE INDEX IF NOT EXISTS "warehouse_movement_product_id_created_at_idx"
  ON "warehouse_movement" ("product_id", "created_at");

CREATE INDEX IF NOT EXISTS "warehouse_movement_created_at_idx"
  ON "warehouse_movement" ("created_at");

CREATE INDEX IF NOT EXISTS "invoice_item_invoice_id_idx"
  ON "invoice_item" ("invoice_id");

CREATE INDEX IF NOT EXISTS "warranty_case_assigned_technician_id_status_idx"
  ON "warranty_case" ("assigned_technician_id", "status");
