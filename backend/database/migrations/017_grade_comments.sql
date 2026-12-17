CREATE TABLE IF NOT EXISTS grade_comments (
    grade_book_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    enrollment_id BIGINT UNSIGNED NOT NULL,
    assessed_on DATE NOT NULL,
    comment_text VARCHAR(1000) DEFAULT NULL,
    PRIMARY KEY (grade_book_id, student_id),
    KEY ix_grade_comment_student (student_id),
    KEY ix_grade_comment_enrollment (enrollment_id),
    CONSTRAINT fk_grade_comment_book FOREIGN KEY (grade_book_id) REFERENCES grade_books (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_comment_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_comment_enrollment FOREIGN KEY (enrollment_id) REFERENCES class_enrollments (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_comment_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    grade_book_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    old_comment TEXT DEFAULT NULL,
    new_comment TEXT DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_grade_comment_history_comment (grade_book_id, student_id),
    KEY ix_grade_comment_history_actor (actor_user_id),
    CONSTRAINT fk_grade_comment_history_comment FOREIGN KEY (grade_book_id, student_id) REFERENCES grade_comments (grade_book_id, student_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_comment_history_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
