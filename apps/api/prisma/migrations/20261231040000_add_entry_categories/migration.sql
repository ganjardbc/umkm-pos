-- Owner-named categories: a label under a built-in category, which keeps deciding
-- the effect on profit and on the daily cash-out limit.
CREATE TABLE `entry_categories` (
  `id` CHAR(36) NOT NULL DEFAULT (uuid()),
  `merchant_id` CHAR(36) NOT NULL,
  `name` VARCHAR(60) NOT NULL,
  `direction` VARCHAR(3) NOT NULL,
  `base_category` VARCHAR(30) NOT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `created_by` CHAR(36) NULL,
  `updated_by` CHAR(36) NULL,
  UNIQUE INDEX `uq_entry_categories_name` (`merchant_id`, `direction`, `name`),
  PRIMARY KEY (`id`),
  CONSTRAINT `entry_categories_ibfk_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `wallet_entries`
  ADD COLUMN `category_id` CHAR(36) NULL,
  ADD INDEX `idx_wallet_entries_category` (`category_id`),
  ADD CONSTRAINT `wallet_entries_ibfk_category` FOREIGN KEY (`category_id`) REFERENCES `entry_categories` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
