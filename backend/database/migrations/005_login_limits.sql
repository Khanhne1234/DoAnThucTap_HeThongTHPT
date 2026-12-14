CREATE TABLE IF NOT EXISTS login_limits (
    bucket_key VARCHAR(64) NOT NULL,
    failures INT UNSIGNED NOT NULL DEFAULT 0,
    window_started BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (bucket_key),
    KEY ix_window_started (window_started)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
