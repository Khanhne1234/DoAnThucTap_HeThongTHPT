CREATE TABLE IF NOT EXISTS user_security_settings (
    user_id BIGINT UNSIGNED NOT NULL,
    email VARCHAR(254) DEFAULT NULL,
    email_verified_at DATETIME DEFAULT NULL,
    email_otp_enabled TINYINT UNSIGNED NOT NULL DEFAULT 0,
    session_version INT UNSIGNED NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_security_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_otp_challenges (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    challenge_id CHAR(64) NOT NULL,
    purpose VARCHAR(20) NOT NULL,
    otp_hash CHAR(64) NOT NULL,
    ip_key CHAR(64) NOT NULL,
    expires_at INT UNSIGNED NOT NULL,
    attempt_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
    resend_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
    sent_at INT UNSIGNED NOT NULL,
    consumed_at INT UNSIGNED DEFAULT NULL,
    status VARCHAR(12) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_otp_challenge (challenge_id),
    KEY ix_otp_user_time (user_id,sent_at),
    KEY ix_otp_ip_time (ip_key,sent_at),
    CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
