CREATE TABLE IF NOT EXISTS grade_subject_rules (
    class_id BIGINT UNSIGNED NOT NULL,
    subject_id BIGINT UNSIGNED NOT NULL,
    mode VARCHAR(16) NOT NULL,
    annual_periods SMALLINT UNSIGNED DEFAULT NULL,
    PRIMARY KEY (class_id, subject_id),
    KEY ix_grade_rule_subject (subject_id),
    CONSTRAINT fk_grade_rule_class FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_rule_subject FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_rule_mode CHECK (mode IN ('numeric', 'qualitative'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_curriculum_scope (
    class_id BIGINT UNSIGNED NOT NULL,
    complete TINYINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (class_id),
    CONSTRAINT fk_grade_scope_class FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_qualitative_values (
    grade_book_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    category VARCHAR(12) NOT NULL,
    sequence_number TINYINT UNSIGNED NOT NULL,
    enrollment_id BIGINT UNSIGNED NOT NULL,
    assessed_on DATE NOT NULL,
    result VARCHAR(8) DEFAULT NULL,
    PRIMARY KEY (grade_book_id, student_id, category, sequence_number),
    KEY ix_grade_qualitative_student (student_id),
    KEY ix_grade_qualitative_enrollment (enrollment_id),
    CONSTRAINT fk_grade_qualitative_book FOREIGN KEY (grade_book_id) REFERENCES grade_books (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_qualitative_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_qualitative_enrollment FOREIGN KEY (enrollment_id) REFERENCES class_enrollments (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade_qualitative_category CHECK (category IN ('regular', 'midterm', 'final')),
    CONSTRAINT ck_grade_qualitative_result CHECK (result IN ('pass', 'fail'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
