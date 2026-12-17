CREATE TABLE IF NOT EXISTS homeroom_tracking_records (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 class_id BIGINT UNSIGNED NOT NULL, student_id BIGINT UNSIGNED NOT NULL,
 kind VARCHAR(16) NOT NULL, status VARCHAR(16) NOT NULL,
 event_date DATE NOT NULL, title VARCHAR(200) NOT NULL, content TEXT NOT NULL,
 follow_up TEXT NULL, follow_up_date DATE NULL, follow_up_result TEXT NULL,
 recognition_form VARCHAR(500) NULL, incident_reason TEXT NULL, measure VARCHAR(500) NULL,
 decision_reference VARCHAR(500) NULL, decision_date DATE NULL,
 request_key VARCHAR(80) NOT NULL, request_hash CHAR(64) NOT NULL,
 version INT UNSIGNED NOT NULL DEFAULT 1,
 created_by BIGINT UNSIGNED NOT NULL, updated_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY (id),
 UNIQUE KEY uq_homeroom_request (created_by,request_key),
 KEY ix_homeroom_student (class_id,student_id,event_date),
 KEY fk_htr_student (student_id),
 KEY fk_htr_updater (updated_by),
 CONSTRAINT fk_htr_class FOREIGN KEY(class_id) REFERENCES classes(id),
 CONSTRAINT fk_htr_student FOREIGN KEY(student_id) REFERENCES students(id),
 CONSTRAINT fk_htr_creator FOREIGN KEY(created_by) REFERENCES users(id),
 CONSTRAINT fk_htr_updater FOREIGN KEY(updated_by) REFERENCES users(id),
 CONSTRAINT ck_htr_kind CHECK(kind IN ('note','reward','discipline')),
 CONSTRAINT ck_htr_status CHECK(status IN ('internal','proposal','decision'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS homeroom_tracking_history (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 record_id BIGINT UNSIGNED NOT NULL, actor_user_id BIGINT UNSIGNED NOT NULL,
 action VARCHAR(16) NOT NULL, version INT UNSIGNED NOT NULL,
 before_json LONGTEXT NULL, after_json LONGTEXT NOT NULL,
 recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (id),
 KEY ix_htr_history (record_id,id),
 KEY fk_hth_actor (actor_user_id),
 CONSTRAINT fk_hth_record FOREIGN KEY(record_id) REFERENCES homeroom_tracking_records(id),
 CONSTRAINT fk_hth_actor FOREIGN KEY(actor_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
