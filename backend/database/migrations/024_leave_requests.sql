CREATE TABLE IF NOT EXISTS leave_form_versions (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 revision INT UNSIGNED NOT NULL,
 title VARCHAR(200) NOT NULL,
 instructions TEXT NOT NULL,
 created_by BIGINT UNSIGNED NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (id),
 UNIQUE KEY uq_leave_form_revision (revision),
 KEY fk_lfv_creator (created_by),
 CONSTRAINT fk_lfv_creator FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leave_requests (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 code VARCHAR(32) NULL,
 student_id BIGINT UNSIGNED NOT NULL,
 submitted_by BIGINT UNSIGNED NOT NULL,
 form_version_id BIGINT UNSIGNED NOT NULL,
 form_snapshot LONGTEXT NOT NULL,
 student_name VARCHAR(200) NOT NULL,
 student_code VARCHAR(100) NOT NULL,
 starts_on DATE NOT NULL,
 ends_on DATE NOT NULL,
 reason TEXT NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'submitted',
 request_key VARCHAR(80) NOT NULL,
 request_hash CHAR(64) NOT NULL,
 submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 received_by BIGINT UNSIGNED NULL,
 received_at DATETIME NULL,
 PRIMARY KEY (id),
 UNIQUE KEY uq_leave_request_code (code),
 UNIQUE KEY uq_leave_request_key (submitted_by,request_key),
 KEY ix_leave_student (student_id,submitted_at),
 KEY fk_lr_form (form_version_id),
 KEY fk_lr_receiver (received_by),
 CONSTRAINT fk_lr_student FOREIGN KEY(student_id) REFERENCES students(id),
 CONSTRAINT fk_lr_submitter FOREIGN KEY(submitted_by) REFERENCES users(id),
 CONSTRAINT fk_lr_form FOREIGN KEY(form_version_id) REFERENCES leave_form_versions(id),
 CONSTRAINT fk_lr_receiver FOREIGN KEY(received_by) REFERENCES users(id),
 CONSTRAINT ck_lr_status CHECK(status IN ('submitted','received'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leave_request_events (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 request_id BIGINT UNSIGNED NOT NULL,
 actor_user_id BIGINT UNSIGNED NOT NULL,
 action VARCHAR(16) NOT NULL,
 recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (id),
 KEY ix_leave_event_request (request_id,id),
 KEY fk_lre_actor (actor_user_id),
 CONSTRAINT fk_lre_request FOREIGN KEY(request_id) REFERENCES leave_requests(id),
 CONSTRAINT fk_lre_actor FOREIGN KEY(actor_user_id) REFERENCES users(id),
 CONSTRAINT ck_lre_action CHECK(action IN ('submit','receive'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
