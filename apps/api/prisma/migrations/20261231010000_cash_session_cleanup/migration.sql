-- Removes the old shift tables and renames what is left to the cash session names.
-- Old shift history is deleted: back up the database before deploying.

ALTER TABLE `transactions`
  DROP FOREIGN KEY `transactions_ibfk_3`,
  DROP FOREIGN KEY `transactions_ibfk_paid_shift`,
  DROP COLUMN `shift_id`,
  DROP COLUMN `paid_shift_id`;

DROP TABLE `shift_cash_entries`, `shift_audit_logs`, `shift_participants`, `shifts`;

ALTER TABLE `outlets` RENAME COLUMN `shift_required` TO `cash_session_required`;

-- Renamed in place, so every role keeps what it could do before.
UPDATE `permissions` SET `code` = 'cash_session.create', `description` = 'Open the cash drawer' WHERE `code` = 'shift.create';
UPDATE `permissions` SET `code` = 'cash_session.read', `description` = 'Read cash sessions' WHERE `code` = 'shift.read';
UPDATE `permissions` SET `code` = 'cash_session.update', `description` = 'Close the drawer and record drawer cash' WHERE `code` = 'shift.update';
UPDATE `permissions` SET `code` = 'cash_session.view_expected', `description` = 'See expected cash of an open drawer' WHERE `code` = 'shift.view_expected';
