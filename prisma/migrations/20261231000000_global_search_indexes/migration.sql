-- Fast partial matches for unencrypted business identifiers. Customer fields
-- remain encrypted and use the HMAC token GIN indexes installed earlier.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "line_details_search_date_id_idx"
  ON "line_details" ("date" DESC, "id" DESC);

CREATE INDEX IF NOT EXISTS "generated_invoices_invoice_number_trgm_idx"
  ON "generated_invoices" USING GIN ("invoice_number" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "inventory_items_name_trgm_idx"
  ON "inventory_items" USING GIN ("name" gin_trgm_ops);
