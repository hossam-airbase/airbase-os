-- TDP-004: persist entry vs protective-exit order classification.
BEGIN;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_kind VARCHAR(24) NOT NULL DEFAULT 'ENTRY';
COMMIT;
