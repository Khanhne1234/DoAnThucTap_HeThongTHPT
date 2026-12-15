CREATE TABLE IF NOT EXISTS student_details (
    student_id BIGINT UNSIGNED NOT NULL,
    avatar_url VARCHAR(500) DEFAULT NULL,
    permanent_address VARCHAR(500) DEFAULT NULL,
    temporary_address VARCHAR(500) DEFAULT NULL,
    admitted_on DATE DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    PRIMARY KEY (student_id),
    CONSTRAINT fk_student_details_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guardian_details (
    guardian_id BIGINT UNSIGNED NOT NULL,
    address VARCHAR(500) DEFAULT NULL,
    occupation VARCHAR(150) DEFAULT NULL,
    workplace VARCHAR(150) DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    PRIMARY KEY (guardian_id),
    CONSTRAINT fk_guardian_details_guardian FOREIGN KEY (guardian_id) REFERENCES guardians (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_guardian_details (
    student_id BIGINT UNSIGNED NOT NULL,
    guardian_id BIGINT UNSIGNED NOT NULL,
    is_primary TINYINT NOT NULL DEFAULT 0,
    PRIMARY KEY (student_id, guardian_id),
    CONSTRAINT fk_student_guardian_details_link FOREIGN KEY (student_id,guardian_id) REFERENCES student_guardians (student_id,guardian_id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_guardian_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    guardian_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE DEFAULT NULL,
    is_active TINYINT NOT NULL,
    is_primary TINYINT NOT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_student_guardian_events_link (student_id,guardian_id),
    KEY ix_student_guardian_events_actor (actor_user_id),
    CONSTRAINT fk_student_guardian_events_link FOREIGN KEY (student_id,guardian_id) REFERENCES student_guardians (student_id,guardian_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_student_guardian_events_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
