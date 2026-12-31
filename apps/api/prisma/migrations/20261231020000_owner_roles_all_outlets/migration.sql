-- Outlets created after registration never got a role row for the owner.
-- Gives every owner their role at every outlet of their own merchant.
INSERT IGNORE INTO `user_roles` (`user_id`, `role_id`, `outlet_id`)
SELECT DISTINCT ur.`user_id`, ur.`role_id`, o.`id`
FROM `user_roles` ur
JOIN `roles` r ON r.`id` = ur.`role_id` AND r.`name` = 'owner'
JOIN `users` u ON u.`id` = ur.`user_id`
JOIN `outlets` o ON o.`merchant_id` = u.`merchant_id`;
