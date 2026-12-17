CREATE TABLE IF NOT EXISTS grade_books (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    class_id BIGINT UNSIGNED NOT NULL,
    semester_id BIGINT UNSIGNED NOT NULL,
    subject_id BIGINT UNSIGNED NOT NULL,
    status VARCHAR(12) NOT NULL DEFAULT 'draft',
    version INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uq_grade_book_context (semester_id, class_id, subject_id),
    KEY ix_grade_book_class (class_id),
    KEY ix_grade_book_subject (subject_id),
    CONSTRAINT fk_grade_book_class FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_book_semester FOREIGN KEY (semester_id) REFERENCES semesters (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_book_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_book_status CHECK (status IN ('draft', 'locked', 'approved', 'published'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_items (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    grade_book_id BIGINT UNSIGNED NOT NULL,
    category VARCHAR(12) NOT NULL,
    sequence_number TINYINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_grade_item_slot (grade_book_id, category, sequence_number),
    CONSTRAINT fk_grade_item_book FOREIGN KEY (grade_book_id) REFERENCES grade_books (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_item_category CHECK (category IN ('regular', 'midterm', 'final')),
    CONSTRAINT ck_grade_item_sequence CHECK (sequence_number >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_values (
    grade_item_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    enrollment_id BIGINT UNSIGNED NOT NULL,
    assessed_on DATE NOT NULL,
    score DECIMAL(4,2) DEFAULT NULL,
    PRIMARY KEY (grade_item_id, student_id),
    KEY ix_grade_value_student (student_id),
    KEY ix_grade_value_enrollment (enrollment_id),
    CONSTRAINT fk_grade_value_item FOREIGN KEY (grade_item_id) REFERENCES grade_items (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_value_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_value_enrollment FOREIGN KEY (enrollment_id) REFERENCES class_enrollments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_value_range CHECK (score BETWEEN 0 AND 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_value_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    grade_item_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    old_score DECIMAL(4,2) DEFAULT NULL,
    new_score DECIMAL(4,2) DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_grade_history_value (grade_item_id, student_id, id),
    KEY ix_grade_history_actor (actor_user_id),
    CONSTRAINT fk_grade_history_value FOREIGN KEY (grade_item_id, student_id) REFERENCES grade_values (grade_item_id, student_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_history_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
