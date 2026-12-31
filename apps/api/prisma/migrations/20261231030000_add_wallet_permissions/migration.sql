-- Permissions for the "Kas & Rekening" pages. Only owners and managers get them;
-- cashiers keep recording drawer cash through cash_session.update.
INSERT IGNORE INTO `permissions` (`id`, `code`, `description`) VALUES
  (UUID(), 'wallet.read', 'Read wallet balances and history'),
  (UUID(), 'wallet.create', 'Record money in wallets'),
  (UUID(), 'wallet.manage', 'Manage wallets and correct entries');

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.`id`, p.`id`
FROM `roles` r
JOIN `permissions` p ON p.`code` IN ('wallet.read', 'wallet.create', 'wallet.manage')
WHERE r.`name` IN ('owner', 'manager');
