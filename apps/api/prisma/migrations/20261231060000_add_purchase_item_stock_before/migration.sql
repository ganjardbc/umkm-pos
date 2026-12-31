-- Stock of all outlets just before the purchase, so a corrected price can
-- recalculate the average cost. No released version has rows in this table.
ALTER TABLE `purchase_items` ADD COLUMN `stock_before` INTEGER NOT NULL AFTER `subtotal`;
