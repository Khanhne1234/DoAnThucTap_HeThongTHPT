CREATE TABLE IF NOT EXISTS grade_workflows (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    class_id BIGINT UNSIGNED NOT NULL,
    semester_id BIGINT UNSIGNED NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'draft',
    version INT UNSIGNED NOT NULL DEFAULT 0,
    current_snapshot_id BIGINT UNSIGNED DEFAULT NULL,
    published_snapshot_id BIGINT UNSIGNED DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_grade_workflow_scope (class_id, semester_id),
    KEY ix_grade_workflow_semester (semester_id),
    CONSTRAINT fk_grade_workflow_class FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_workflow_semester FOREIGN KEY (semester_id) REFERENCES semesters (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_workflow_status CHECK (status IN ('draft','pending','returned','approved','published'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_workflow_snapshots (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    workflow_id BIGINT UNSIGNED NOT NULL,
    revision INT UNSIGNED NOT NULL,
    payload LONGTEXT NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    submitted_by BIGINT UNSIGNED NOT NULL,
    submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_grade_workflow_snapshot (workflow_id, revision),
    KEY ix_grade_snapshot_actor (submitted_by),
    CONSTRAINT fk_grade_snapshot_workflow FOREIGN KEY (workflow_id) REFERENCES grade_workflows (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_snapshot_actor FOREIGN KEY (submitted_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_workflow_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    workflow_id BIGINT UNSIGNED NOT NULL,
    snapshot_id BIGINT UNSIGNED DEFAULT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    action VARCHAR(16) NOT NULL,
    from_status VARCHAR(16) NOT NULL,
    to_status VARCHAR(16) NOT NULL,
    version INT UNSIGNED NOT NULL,
    reason VARCHAR(1000) DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_grade_workflow_event (workflow_id, id),
    KEY ix_grade_workflow_event_snapshot (snapshot_id),
    KEY ix_grade_workflow_event_actor (actor_user_id),
    CONSTRAINT fk_grade_workflow_event_workflow FOREIGN KEY (workflow_id) REFERENCES grade_workflows (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_workflow_event_snapshot FOREIGN KEY (snapshot_id) REFERENCES grade_workflow_snapshots (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_workflow_event_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_individual_plan_checks (
    workflow_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    assessment VARCHAR(12) NOT NULL,
    checked_by BIGINT UNSIGNED NOT NULL,
    checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (workflow_id, student_id),
    KEY ix_grade_plan_student (student_id),
    KEY ix_grade_plan_actor (checked_by),
    CONSTRAINT fk_grade_plan_workflow FOREIGN KEY (workflow_id) REFERENCES grade_workflows (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_plan_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_plan_actor FOREIGN KEY (checked_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_plan_assessment CHECK (assessment IN ('standard','individual'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
