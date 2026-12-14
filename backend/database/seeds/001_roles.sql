INSERT INTO roles (code, name) VALUES
('MANAGEMENT', 'Ban Giám hiệu'),
('ACADEMIC_AFFAIRS', 'Giáo vụ'),
('SUBJECT_TEACHER', 'Giáo viên bộ môn'),
('HOMEROOM_TEACHER', 'Giáo viên chủ nhiệm'),
('STUDENT', 'Học sinh'),
('GUARDIAN', 'Phụ huynh')
ON DUPLICATE KEY UPDATE name = VALUES(name);
