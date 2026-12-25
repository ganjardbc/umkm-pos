-- Additive. Long-lived sessions: only the SHA-256 of each refresh token is stored.
CREATE TABLE `refresh_tokens` (
  `id` CHAR(36) NOT NULL DEFAULT (uuid()),
  `user_id` CHAR(36) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` TIMESTAMP(0) NOT NULL,
  `rotated_at` TIMESTAMP(0) NULL,
  `revoked_at` TIMESTAMP(0) NULL,
  `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `uq_refresh_token_hash` (`token_hash`),
  INDEX `idx_refresh_tokens_user` (`user_id`),
  CONSTRAINT `refresh_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
