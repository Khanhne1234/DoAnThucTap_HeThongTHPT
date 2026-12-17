CREATE TABLE IF NOT EXISTS grade_qualitative_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    grade_book_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    category VARCHAR(12) NOT NULL,
    sequence_number TINYINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    old_result VARCHAR(8) DEFAULT NULL,
    new_result VARCHAR(8) DEFAULT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY ix_grade_qualitative_history_value (grade_book_id, student_id, category, sequence_number),
    KEY ix_grade_qualitative_history_actor (actor_user_id),
    CONSTRAINT fk_grade_qualitative_history_value FOREIGN KEY (grade_book_id, student_id, category, sequence_number) REFERENCES grade_qualitative_values (grade_book_id, student_id, category, sequence_number) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_grade_qualitative_history_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
