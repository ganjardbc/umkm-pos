-- Additive. Idempotency key for POS checkout: a resent create request returns the
-- existing row instead of selling twice. NULL (web, existing rows) is not constrained.
ALTER TABLE `transactions`
  ADD COLUMN `client_ref` CHAR(36) NULL AFTER `device_id`,
  ADD UNIQUE INDEX `uq_tx_outlet_client_ref` (`outlet_id`, `client_ref`);
