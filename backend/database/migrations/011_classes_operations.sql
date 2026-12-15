CREATE TABLE IF NOT EXISTS grade_levels (
    grade TINYINT UNSIGNED NOT NULL,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(50) NOT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    display_order SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (grade),
    UNIQUE KEY uq_grade_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS class_details (
    class_id BIGINT UNSIGNED NOT NULL,
    capacity INT UNSIGNED NOT NULL DEFAULT 40,
    room_id BIGINT UNSIGNED DEFAULT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    notes TEXT DEFAULT NULL,
    PRIMARY KEY (class_id),
    KEY ix_class_room (room_id),
    CONSTRAINT fk_class_details_class FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_class_details_room FOREIGN KEY (room_id) REFERENCES rooms (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollment_details (
    enrollment_id BIGINT UNSIGNED NOT NULL,
    reason TEXT DEFAULT NULL,
    PRIMARY KEY (enrollment_id),
    CONSTRAINT fk_enrollment_details_enrollment FOREIGN KEY (enrollment_id) REFERENCES class_enrollments (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollment_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    enrollment_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    action VARCHAR(30) NOT NULL,
    snapshot LONGTEXT NOT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_enrollment_event (enrollment_id),
    KEY ix_enrollment_event_actor (actor_user_id),
    CONSTRAINT fk_enrollment_events_enrollment FOREIGN KEY (enrollment_id) REFERENCES class_enrollments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_enrollment_events_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS school_operation_lock (
    id TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teaching_assignment_details (
    assignment_id BIGINT UNSIGNED NOT NULL,
    starts_on DATE DEFAULT NULL,
    ends_on DATE DEFAULT NULL,
    notes TEXT DEFAULT NULL,
    PRIMARY KEY (assignment_id),
    CONSTRAINT fk_teaching_details_assignment FOREIGN KEY (assignment_id) REFERENCES teaching_assignments (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS homeroom_assignment_details (
    assignment_id BIGINT UNSIGNED NOT NULL,
    notes TEXT DEFAULT NULL,
    PRIMARY KEY (assignment_id),
    CONSTRAINT fk_homeroom_details_assignment FOREIGN KEY (assignment_id) REFERENCES homeroom_assignments (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assignment_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    kind VARCHAR(20) NOT NULL,
    assignment_id BIGINT UNSIGNED NOT NULL,
    action VARCHAR(30) NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    snapshot LONGTEXT NOT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_assignment_event (kind,assignment_id),
    KEY ix_assignment_event_actor (actor_user_id),
    CONSTRAINT fk_assignment_event_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
