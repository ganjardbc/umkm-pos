-- Purchases from suppliers. A purchase holds the goods and the total owed; money
-- stays in wallet_entries, linked through purchase_payments.
CREATE TABLE `suppliers` (
  `id` CHAR(36) NOT NULL DEFAULT (uuid()),
  `merchant_id` CHAR(36) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(30) NULL,
  `note` VARCHAR(255) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `created_by` CHAR(36) NULL,
  `updated_by` CHAR(36) NULL,
  INDEX `idx_suppliers_merchant` (`merchant_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `suppliers_ibfk_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `purchases` (
  `id` CHAR(36) NOT NULL DEFAULT (uuid()),
  `merchant_id` CHAR(36) NOT NULL,
  `outlet_id` CHAR(36) NOT NULL,
  `supplier_id` CHAR(36) NULL,
  `purchased_on` DATE NOT NULL,
  `due_on` DATE NULL,
  `invoice_no` VARCHAR(60) NULL,
  `note` VARCHAR(255) NULL,
  `total` DECIMAL(14, 2) NOT NULL,
  `client_ref` CHAR(36) NULL,
  `cancelled_at` TIMESTAMP(0) NULL,
  `cancelled_by` CHAR(36) NULL,
  `cancel_reason` VARCHAR(255) NULL,
  `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `created_by` CHAR(36) NULL,
  `updated_by` CHAR(36) NULL,
  UNIQUE INDEX `uq_purchases_client_ref` (`merchant_id`, `client_ref`),
  INDEX `idx_purchases_outlet_purchased` (`outlet_id`, `purchased_on`),
  INDEX `idx_purchases_supplier` (`supplier_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `purchases_ibfk_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `purchases_ibfk_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `outlets` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `purchases_ibfk_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- subtotal is what was paid for the line; cost_before/after are products.cost
-- around this purchase, so cancelling can put it back.
CREATE TABLE `purchase_items` (
  `id` CHAR(36) NOT NULL DEFAULT (uuid()),
  `purchase_id` CHAR(36) NOT NULL,
  `product_id` CHAR(36) NULL,
  `product_name_snapshot` VARCHAR(150) NOT NULL,
  `qty` INTEGER NOT NULL,
  `subtotal` DECIMAL(14, 2) NOT NULL,
  `cost_before` DECIMAL(14, 2) NOT NULL,
  `cost_after` DECIMAL(14, 2) NOT NULL,
  INDEX `idx_purchase_items_purchase` (`purchase_id`),
  INDEX `idx_purchase_items_product` (`product_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `purchase_items_ibfk_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `purchase_items_ibfk_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- One ledger entry pays at most one purchase.
CREATE TABLE `purchase_payments` (
  `wallet_entry_id` CHAR(36) NOT NULL,
  `purchase_id` CHAR(36) NOT NULL,
  `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `created_by` CHAR(36) NULL,
  INDEX `idx_purchase_payments_purchase` (`purchase_id`),
  PRIMARY KEY (`wallet_entry_id`),
  CONSTRAINT `purchase_payments_ibfk_entry` FOREIGN KEY (`wallet_entry_id`) REFERENCES `wallet_entries` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `purchase_payments_ibfk_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Owners and managers only: these pages show what products cost.
INSERT IGNORE INTO `permissions` (`id`, `code`, `description`) VALUES
  (UUID(), 'purchase.read', 'Read purchases, suppliers and debts'),
  (UUID(), 'purchase.create', 'Record purchases and suppliers'),
  (UUID(), 'purchase.manage', 'Cancel and correct purchases');

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p ON p.`code` IN ('purchase.read', 'purchase.create', 'purchase.manage')
WHERE r.`name` IN ('owner', 'manager');
