-- Splits report.read into dashboard.read, report.read and report.export.
-- Every role that could read reports keeps what it could do before.
INSERT IGNORE INTO `permissions` (`id`, `code`, `description`) VALUES
  (UUID(), 'dashboard.read', 'Read the dashboard'),
  (UUID(), 'report.export', 'Export reports');

UPDATE `permissions` SET `description` = 'Read reports' WHERE `code` = 'report.read';

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT rp.`role_id`, p.`id`
FROM `role_permissions` rp
JOIN `permissions` old ON old.`id` = rp.`permission_id` AND old.`code` = 'report.read'
JOIN `permissions` p ON p.`code` IN ('dashboard.read', 'report.export');
