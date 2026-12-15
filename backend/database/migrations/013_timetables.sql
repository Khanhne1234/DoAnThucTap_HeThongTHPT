CREATE TABLE IF NOT EXISTS lesson_periods (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(80) NOT NULL,
    display_order SMALLINT UNSIGNED NOT NULL,
    `session` VARCHAR(12) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_lesson_period_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS timetable_entries (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    assignment_id BIGINT UNSIGNED NOT NULL,
    lesson_date DATE NOT NULL,
    period_id BIGINT UNSIGNED NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room_id BIGINT UNSIGNED NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'draft',
    notes TEXT DEFAULT NULL,
    supersedes_id BIGINT UNSIGNED DEFAULT NULL,
    version_no INT UNSIGNED NOT NULL DEFAULT 1,
    created_by BIGINT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_timetable_date_status (lesson_date,status),
    KEY ix_timetable_assignment (assignment_id),
    KEY ix_timetable_period (period_id),
    KEY ix_timetable_room (room_id),
    KEY ix_timetable_supersedes (supersedes_id),
    KEY ix_timetable_actor (created_by),
    CONSTRAINT fk_timetable_assignment FOREIGN KEY (assignment_id) REFERENCES teaching_assignments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_timetable_period FOREIGN KEY (period_id) REFERENCES lesson_periods (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_timetable_room FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_timetable_supersedes FOREIGN KEY (supersedes_id) REFERENCES timetable_entries (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_timetable_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS timetable_change_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    entry_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    action VARCHAR(30) NOT NULL,
    snapshot LONGTEXT NOT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_timetable_history_entry (entry_id),
    KEY ix_timetable_history_actor (actor_user_id),
    CONSTRAINT fk_timetable_history_entry FOREIGN KEY (entry_id) REFERENCES timetable_entries (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_timetable_history_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
