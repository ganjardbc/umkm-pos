-- These objects only existed in loose .sql files that Prisma never ran, so an empty
-- database could not be migrated. Every step is skipped when the object is already
-- there, or when `shifts` is gone (a later migration drops the shift tables).

SET @run = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'shifts') > 0
  AND (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'outlets' AND column_name = 'shift_required') = 0;
SET @sql = IF(@run, 'ALTER TABLE `outlets` ADD COLUMN `shift_required` TINYINT(1) NOT NULL DEFAULT 1', 'SELECT 1');
PREPARE step FROM @sql;
EXECUTE step;
DEALLOCATE PREPARE step;

SET @run = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'shifts') > 0
  AND (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'shifts' AND column_name = 'opening_cash') = 0;
SET @sql = IF(@run, 'ALTER TABLE `shifts` ADD COLUMN `opening_cash` DECIMAL(14,2) NULL, ADD COLUMN `closing_cash` DECIMAL(14,2) NULL, ADD COLUMN `expected_cash` DECIMAL(14,2) NULL, ADD COLUMN `cash_difference` DECIMAL(14,2) NULL', 'SELECT 1');
PREPARE step FROM @sql;
EXECUTE step;
DEALLOCATE PREPARE step;

SET @run = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'shifts') > 0
  AND (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'transactions' AND column_name = 'paid_shift_id') = 0;
SET @sql = IF(@run, 'ALTER TABLE `transactions` ADD COLUMN `paid_shift_id` CHAR(36) NULL, ADD CONSTRAINT `transactions_ibfk_paid_shift` FOREIGN KEY (`paid_shift_id`) REFERENCES `shifts` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION, ADD INDEX `idx_transactions_paid_shift_id` (`paid_shift_id`)', 'SELECT 1');
PREPARE step FROM @sql;
EXECUTE step;
DEALLOCATE PREPARE step;

SET @run = (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'shifts') > 0
  AND (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'shift_cash_entries') = 0;
SET @sql = IF(@run, 'CREATE TABLE `shift_cash_entries` (`id` CHAR(36) NOT NULL DEFAULT (UUID()), `shift_id` CHAR(36) NOT NULL, `type` VARCHAR(10) NOT NULL, `amount` DECIMAL(14,2) NOT NULL, `reason` VARCHAR(255) NOT NULL, `created_by` CHAR(36) NOT NULL, `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0), PRIMARY KEY (`id`), INDEX `idx_shift_cash_entries_shift_id` (`shift_id`), CONSTRAINT `shift_cash_entries_ibfk_1` FOREIGN KEY (`shift_id`) REFERENCES `shifts` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT `shift_cash_entries_ibfk_2` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE NO ACTION ON UPDATE NO ACTION) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', 'SELECT 1');
PREPARE step FROM @sql;
EXECUTE step;
DEALLOCATE PREPARE step;
