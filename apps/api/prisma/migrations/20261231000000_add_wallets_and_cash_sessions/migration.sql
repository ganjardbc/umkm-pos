-- Additive: wallets, money ledger and cash sessions (docs/product/cash-wallet-api.md, A1).
-- The old shift tables, columns and permission codes stay until the code stops using them.

-- AlterTable
ALTER TABLE `transaction_items` ADD COLUMN `cost_snapshot` DECIMAL(14, 2) NULL;

-- AlterTable
ALTER TABLE `transactions` ADD COLUMN `cash_session_id` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `wallets` (
    `id` CHAR(36) NOT NULL DEFAULT (uuid()),
    `merchant_id` CHAR(36) NOT NULL,
    `outlet_id` CHAR(36) NULL,
    `name` VARCHAR(100) NOT NULL,
    `type` VARCHAR(20) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `created_by` CHAR(36) NULL,
    `updated_by` CHAR(36) NULL,

    INDEX `idx_wallets_merchant`(`merchant_id`),
    INDEX `idx_wallets_outlet`(`outlet_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `outlet_payment_wallets` (
    `outlet_id` CHAR(36) NOT NULL,
    `payment_method` VARCHAR(50) NOT NULL,
    `wallet_id` CHAR(36) NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_outlet_payment_wallets_wallet`(`wallet_id`),
    PRIMARY KEY (`outlet_id`, `payment_method`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_sessions` (
    `id` CHAR(36) NOT NULL DEFAULT (uuid()),
    `outlet_id` CHAR(36) NOT NULL,
    `wallet_id` CHAR(36) NOT NULL,
    `open_wallet_id` CHAR(36) NULL,
    `opened_by` CHAR(36) NOT NULL,
    `closed_by` CHAR(36) NULL,
    `opened_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `closed_at` TIMESTAMP(0) NULL,
    `opening_cash` DECIMAL(14, 2) NOT NULL,
    `closing_cash` DECIMAL(14, 2) NULL,
    `expected_cash` DECIMAL(14, 2) NULL,
    `cash_difference` DECIMAL(14, 2) NULL,
    `closed_by_system` BOOLEAN NOT NULL DEFAULT false,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `uq_cash_sessions_open_wallet`(`open_wallet_id`),
    INDEX `idx_cash_sessions_outlet_opened`(`outlet_id`, `opened_at`),
    INDEX `idx_cash_sessions_wallet_opened`(`wallet_id`, `opened_at`),
    INDEX `idx_cash_sessions_opened_by`(`opened_by`),
    INDEX `idx_cash_sessions_closed_by`(`closed_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `wallet_entries` (
    `id` CHAR(36) NOT NULL DEFAULT (uuid()),
    `merchant_id` CHAR(36) NOT NULL,
    `wallet_id` CHAR(36) NOT NULL,
    `outlet_id` CHAR(36) NULL,
    `cash_session_id` CHAR(36) NULL,
    `transaction_id` CHAR(36) NULL,
    `transfer_id` CHAR(36) NULL,
    `reverses_entry_id` CHAR(36) NULL,
    `direction` VARCHAR(3) NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `category` VARCHAR(30) NOT NULL,
    `note` VARCHAR(255) NULL,
    `client_ref` CHAR(36) NULL,
    `occurred_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `created_by` CHAR(36) NULL,

    UNIQUE INDEX `uq_wallet_entries_reverses`(`reverses_entry_id`),
    INDEX `idx_wallet_entries_wallet_occurred`(`wallet_id`, `occurred_at`),
    INDEX `idx_wallet_entries_outlet_occurred`(`outlet_id`, `occurred_at`),
    INDEX `idx_wallet_entries_cash_session`(`cash_session_id`),
    INDEX `idx_wallet_entries_transfer`(`transfer_id`),
    INDEX `idx_wallet_entries_created_by`(`created_by`),
    UNIQUE INDEX `uq_wallet_entries_tx_category`(`transaction_id`, `category`),
    UNIQUE INDEX `uq_wallet_entries_client_ref`(`merchant_id`, `client_ref`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_session_audit_logs` (
    `id` CHAR(36) NOT NULL DEFAULT (uuid()),
    `cash_session_id` CHAR(36) NOT NULL,
    `action` VARCHAR(50) NOT NULL,
    `user_id` CHAR(36) NULL,
    `action_details` JSON NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_cash_session_audit_logs_session`(`cash_session_id`, `created_at`),
    INDEX `idx_cash_session_audit_logs_user`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `idx_transactions_cash_session_id` ON `transactions`(`cash_session_id`);

-- AddForeignKey
ALTER TABLE `wallets` ADD CONSTRAINT `wallets_ibfk_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallets` ADD CONSTRAINT `wallets_ibfk_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `outlets`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `outlet_payment_wallets` ADD CONSTRAINT `outlet_payment_wallets_ibfk_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `outlets`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `outlet_payment_wallets` ADD CONSTRAINT `outlet_payment_wallets_ibfk_wallet` FOREIGN KEY (`wallet_id`) REFERENCES `wallets`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_sessions` ADD CONSTRAINT `cash_sessions_ibfk_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `outlets`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_sessions` ADD CONSTRAINT `cash_sessions_ibfk_wallet` FOREIGN KEY (`wallet_id`) REFERENCES `wallets`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_sessions` ADD CONSTRAINT `cash_sessions_ibfk_opened_by` FOREIGN KEY (`opened_by`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_sessions` ADD CONSTRAINT `cash_sessions_ibfk_closed_by` FOREIGN KEY (`closed_by`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_merchant` FOREIGN KEY (`merchant_id`) REFERENCES `merchants`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_wallet` FOREIGN KEY (`wallet_id`) REFERENCES `wallets`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_outlet` FOREIGN KEY (`outlet_id`) REFERENCES `outlets`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_cash_session` FOREIGN KEY (`cash_session_id`) REFERENCES `cash_sessions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_transaction` FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_created_by` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `wallet_entries` ADD CONSTRAINT `wallet_entries_ibfk_reverses` FOREIGN KEY (`reverses_entry_id`) REFERENCES `wallet_entries`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_session_audit_logs` ADD CONSTRAINT `cash_session_audit_logs_ibfk_session` FOREIGN KEY (`cash_session_id`) REFERENCES `cash_sessions`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `cash_session_audit_logs` ADD CONSTRAINT `cash_session_audit_logs_ibfk_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_ibfk_cash_session` FOREIGN KEY (`cash_session_id`) REFERENCES `cash_sessions`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;


-- Prisma cannot express CHECK constraints.
ALTER TABLE `wallet_entries`
  ADD CONSTRAINT `chk_wallet_entries_amount` CHECK (`amount` > 0),
  ADD CONSTRAINT `chk_wallet_entries_direction` CHECK (`direction` IN ('in', 'out'));

-- Default wallets for every existing outlet, so payments have a destination.
INSERT INTO `wallets` (`merchant_id`, `outlet_id`, `name`, `type`)
SELECT o.`merchant_id`, o.`id`, d.`name`, d.`type`
FROM `outlets` o
CROSS JOIN (
  SELECT 'Laci Kasir' AS `name`, 'cash' AS `type`
  UNION ALL SELECT 'Rekening', 'bank'
) d;

INSERT INTO `outlet_payment_wallets` (`outlet_id`, `payment_method`, `wallet_id`)
SELECT w.`outlet_id`, m.`payment_method`, w.`id`
FROM `wallets` w
JOIN (
  SELECT 'cash' AS `payment_method`, 'cash' AS `type`
  UNION ALL SELECT 'qris', 'bank'
  UNION ALL SELECT 'e-wallet', 'bank'
  UNION ALL SELECT 'debit', 'bank'
) m ON m.`type` = w.`type`
WHERE w.`outlet_id` IS NOT NULL;
