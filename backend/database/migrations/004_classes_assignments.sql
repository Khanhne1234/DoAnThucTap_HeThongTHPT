CREATE TABLE IF NOT EXISTS classes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    academic_year_id BIGINT UNSIGNED NOT NULL,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    grade TINYINT UNSIGNED NOT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_academic_year_id_code (academic_year_id, code),
    CONSTRAINT fk_classes_academic_years_academic_year_id FOREIGN KEY (academic_year_id) REFERENCES academic_years (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_grade CHECK (grade IN (10, 11, 12)),
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS class_enrollments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    student_id BIGINT UNSIGNED NOT NULL,
    class_id BIGINT UNSIGNED NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    PRIMARY KEY (id),
    UNIQUE KEY uq_student_id_class_id_starts_on (student_id, class_id, starts_on),
    KEY ix_student_dates (student_id, starts_on, ends_on),
    KEY ix_class_id (class_id),
    CONSTRAINT fk_class_enrollments_students_student_id FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_class_enrollments_classes_class_id FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_dates CHECK (ends_on IS NULL OR ends_on >= starts_on),
    CONSTRAINT ck_status CHECK (status IN ('active', 'ended', 'cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS homeroom_assignments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    teacher_id BIGINT UNSIGNED NOT NULL,
    class_id BIGINT UNSIGNED NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_teacher_id_class_id_starts_on (teacher_id, class_id, starts_on),
    KEY ix_class_dates (class_id, starts_on, ends_on),
    CONSTRAINT fk_homeroom_assignments_teachers_teacher_id FOREIGN KEY (teacher_id) REFERENCES teachers (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_homeroom_assignments_classes_class_id FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_dates CHECK (ends_on IS NULL OR ends_on >= starts_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teaching_assignments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    teacher_id BIGINT UNSIGNED NOT NULL,
    class_id BIGINT UNSIGNED NOT NULL,
    subject_id BIGINT UNSIGNED NOT NULL,
    semester_id BIGINT UNSIGNED NOT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_teacher_id_class_id_subject_id_semester_id (teacher_id, class_id, subject_id, semester_id),
    KEY ix_class_subject_semester (class_id, subject_id, semester_id),
    KEY ix_subject_id (subject_id),
    KEY ix_semester_id (semester_id),
    CONSTRAINT fk_teaching_assignments_teachers_teacher_id FOREIGN KEY (teacher_id) REFERENCES teachers (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_teaching_assignments_classes_class_id FOREIGN KEY (class_id) REFERENCES classes (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_teaching_assignments_subjects_subject_id FOREIGN KEY (subject_id) REFERENCES subjects (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_teaching_assignments_semesters_semester_id FOREIGN KEY (semester_id) REFERENCES semesters (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
