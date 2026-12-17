CREATE TABLE IF NOT EXISTS attendance_registers (
    entry_id BIGINT UNSIGNED NOT NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (entry_id),
    CONSTRAINT fk_attendance_register_entry FOREIGN KEY (entry_id) REFERENCES timetable_entries (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance_results (
    entry_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    status VARCHAR(24) NOT NULL,
    internal_note VARCHAR(500) DEFAULT NULL,
    PRIMARY KEY (entry_id, student_id),
    KEY ix_attendance_result_student (student_id, entry_id),
    CONSTRAINT fk_attendance_result_register FOREIGN KEY (entry_id) REFERENCES attendance_registers (entry_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_attendance_result_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_attendance_result_status CHECK (status IN ('present', 'late', 'excused_absence', 'unexcused_absence'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    entry_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    old_status VARCHAR(24) DEFAULT NULL,
    new_status VARCHAR(24) DEFAULT NULL,
    old_note VARCHAR(500) DEFAULT NULL,
    new_note VARCHAR(500) DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_attendance_event_entry (entry_id, id),
    KEY ix_attendance_event_student (student_id),
    KEY ix_attendance_event_actor (actor_user_id),
    CONSTRAINT fk_attendance_event_register FOREIGN KEY (entry_id) REFERENCES attendance_registers (entry_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_attendance_event_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_attendance_event_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
