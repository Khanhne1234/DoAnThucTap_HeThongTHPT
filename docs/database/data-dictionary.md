# Từ điển dữ liệu

## Quy ước

**Đã triển khai Ngày 2:** 15 bảng dưới đây. DDL liệt kê là định nghĩa đầy đủ: NOT NULL bắt buộc; NULL cho phép thiếu. PK/FK đều BIGINT UNSIGNED; id tự tăng trừ bảng nối. DATE là ngày theo lịch trường, DATETIME theo múi giờ Asia/Bangkok, TIME là giờ trong ngày. InnoDB, utf8mb4_unicode_ci (mã và username không phân biệt hoa/thường theo collation). Không lưu mật khẩu thô; password_hash VARCHAR(255) dành cho password_hash()/password_verify() ở Ngày 3.

Các FK nền tảng Ngày 2 dùng ON DELETE RESTRICT, ON UPDATE RESTRICT, bao gồm bảng nối: không tự xóa quan hệ khi xóa hồ sơ/tài khoản. Hai bảng bảo mật Ngày 6 dùng ON DELETE CASCADE khi xóa user. Dùng is_active hoặc thời hạn/trạng thái thay xóa; khóa ID không sửa. Việc xóa có kiểm soát và thời hạn lưu trữ sẽ được xác nhận theo nghiệp vụ. UNIQUE đã bao gồm index tra cứu mã. Các KEY ix_* phục vụ FK và truy vấn phạm vi/ngày. Không coi CHECK một hàng là kiểm tra chồng lấn hoặc liên bảng.

## user_security_settings — Ngày 6

Một dòng tùy chọn cho mỗi user; user_id vừa là PK vừa là FK. email VARCHAR(254) NULL và email_verified_at DATETIME NULL theo trạng thái xác minh; email_otp_enabled TINYINT UNSIGNED mặc định 0; session_version INT UNSIGNED mặc định 1 được dùng để vô hiệu hóa các phiên cũ. Có created_at và updated_at. FK user_id ON DELETE CASCADE. Tài khoản cũ không bị tự động bật OTP.

## auth_otp_challenges — Ngày 6

id PK tự tăng; user_id FK ON DELETE CASCADE; challenge_id CHAR(64) UNIQUE; purpose VARCHAR(20) tách login, verify_email, security, recovery; otp_hash CHAR(64) lưu HMAC chứ không lưu mã thô; ip_key CHAR(64) lưu băm địa chỉ. expires_at, sent_at và consumed_at là Unix seconds; attempt_count, resend_count theo dõi thử và gửi lại; status, created_at theo dõi vòng đời. Index (user_id,sent_at), (ip_key,sent_at) hỗ trợ giới hạn. Định nghĩa đầy đủ tại migration 007.

## roles — đã triển khai

Danh mục sáu vai trò ổn định.

```sql
CREATE TABLE IF NOT EXISTS roles (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## users — đã triển khai

Tài khoản, bật/tắt hoạt động, timestamps.

```sql
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_username (username),
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## user_roles — đã triển khai

Nhiều vai trò trên một tài khoản.

```sql
CREATE TABLE IF NOT EXISTS user_roles (
    user_id BIGINT UNSIGNED NOT NULL,
    role_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (user_id, role_id),
    KEY ix_role_id (role_id),
    CONSTRAINT fk_users_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_roles_role_id FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## academic_years — đã triển khai

Năm học và khoảng ngày.

```sql
CREATE TABLE IF NOT EXISTS academic_years (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(20) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code),
    CONSTRAINT ck_dates CHECK (ends_on IS NULL OR ends_on >= starts_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## semesters — đã triển khai

Hai học kỳ mỗi năm, khóa năm + số.

```sql
CREATE TABLE IF NOT EXISTS semesters (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    academic_year_id BIGINT UNSIGNED NOT NULL,
    number TINYINT UNSIGNED NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_academic_year_id_number (academic_year_id, number),
    CONSTRAINT fk_academic_years_academic_year_id FOREIGN KEY (academic_year_id) REFERENCES academic_years (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_dates CHECK (ends_on IS NULL OR ends_on >= starts_on),
    CONSTRAINT ck_number CHECK (number IN (1, 2))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## subjects — đã triển khai

Môn học.

```sql
CREATE TABLE IF NOT EXISTS subjects (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code),
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## rooms — đã triển khai

Phòng học và mô tả.

```sql
CREATE TABLE IF NOT EXISTS rooms (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code),
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## teachers — đã triển khai

Hồ sơ giáo viên cơ bản, tài khoản tùy chọn.

```sql
CREATE TABLE IF NOT EXISTS teachers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(254) NULL,
    phone VARCHAR(30) NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code),
    UNIQUE KEY uq_user_id (user_id),
    CONSTRAINT fk_teachers_users_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## students — đã triển khai

Hồ sơ học sinh cơ bản, ngày sinh và giới tính.

```sql
CREATE TABLE IF NOT EXISTS students (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    full_name VARCHAR(150) NOT NULL,
    date_of_birth DATE NOT NULL,
    gender VARCHAR(20) NOT NULL,
    CONSTRAINT ck_gender CHECK (gender IN ('male', 'female', 'other', 'undisclosed')),
    email VARCHAR(254) NULL,
    phone VARCHAR(30) NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code),
    UNIQUE KEY uq_user_id (user_id),
    CONSTRAINT fk_students_users_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## guardians — đã triển khai

Hồ sơ người giám hộ cơ bản.

```sql
CREATE TABLE IF NOT EXISTS guardians (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    code VARCHAR(30) NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(254) NULL,
    phone VARCHAR(30) NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_code (code),
    UNIQUE KEY uq_user_id (user_id),
    CONSTRAINT fk_guardians_users_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## student_guardians — đã triển khai

Liên kết có thời hạn, một dòng cho mỗi cặp; xem nhật ký thay đổi khi cần tái liên kết.

```sql
CREATE TABLE IF NOT EXISTS student_guardians (
    student_id BIGINT UNSIGNED NOT NULL,
    guardian_id BIGINT UNSIGNED NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NULL,
    is_active TINYINT NOT NULL DEFAULT 1,
    PRIMARY KEY (student_id, guardian_id),
    KEY ix_guardian_id (guardian_id),
    CONSTRAINT fk_student_guardians_students_student_id FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_student_guardians_guardians_guardian_id FOREIGN KEY (guardian_id) REFERENCES guardians (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT ck_dates CHECK (ends_on IS NULL OR ends_on >= starts_on),
    CONSTRAINT ck_active CHECK (is_active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

## classes — đã triển khai

Lớp của một năm học, khối 10–12.

```sql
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
```

## class_enrollments — đã triển khai

Lịch sử xếp/chuyển lớp, ends_on NULL nghĩa là chưa kết thúc.

```sql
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
```

## homeroom_assignments — đã triển khai

Lịch sử phân công chủ nhiệm.

```sql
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
```

## teaching_assignments — đã triển khai

Phân công bộ môn theo giáo viên/lớp/môn/học kỳ.

```sql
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
```

## login_limits — đã triển khai Ngày 3

Bổ sung Ngày 3: bảng **login_limits** đã triển khai bằng 005_login_limits.sql. bucket_key VARCHAR(64) NOT NULL PK chứa SHA-256 theo tài khoản hoặc IP; failures INT UNSIGNED NOT NULL DEFAULT 0; window_started BIGINT UNSIGNED NOT NULL (Unix time), KEY ix_window_started. InnoDB/utf8mb4_unicode_ci, không FK để đếm cả username không tồn tại. Không lưu mật khẩu hoặc IP/username thô. Xem [API auth](../api/auth.md) cho cửa sổ và giới hạn.

## auth_identities — đã triển khai Ngày 5

Migration 006 thêm liên kết danh tính: id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PK; user_id BIGINT UNSIGNED NOT NULL FK users(id) ON DELETE/UPDATE RESTRICT; provider VARCHAR(20) NOT NULL và provider_subject VARCHAR(255) NOT NULL dùng CHARACTER SET ascii COLLATE ascii_bin; provider_email VARCHAR(254) NOT NULL; created_at, updated_at DATETIME NOT NULL. UNIQUE(provider, provider_subject) chặn Google sub liên kết hai user, UNIQUE(user_id, provider) chặn một user có hai Google. UNIQUE thứ hai cũng index user_id. Không lưu token. Email Google là metadata, không dùng làm khóa ghép user; chỉ hiển thị cho chính user đang xác thực.

## Thiết kế cho các ngày sau — CHƯA tạo bảng

Các cột không có NULL là NOT NULL; PK BIGINT UNSIGNED tự tăng trừ khóa ghép/PK-FK. FK cùng kiểu BIGINT UNSIGNED, ON DELETE/UPDATE RESTRICT; thêm index mọi FK, index (student_id, thời gian) cho lịch sử, (status,thời gian) cho hàng đợi, (class_id,semester_id) cho dữ liệu theo phạm vi. Các giá trị JSON cần schema validation ở Backend. Tên cột rút gọn trong mô tả UNIQUE phải dùng tên cột đầy đủ khi triển khai SQL.

| Bảng | Cột, kiểu, NULL, khóa dự kiến | Ý nghĩa / ràng buộc |
|---|---|---|
| student_private_profiles | student_id BIGINT PK/FK students; identity_number VARCHAR(30) NULL UNIQUE; address TEXT NULL; family_notes TEXT NULL | CCCD, địa chỉ, hoàn cảnh gia đình; tách truy vấn nhạy cảm |
| student_health_records | id BIGINT PK; student_id BIGINT FK students; recorded_on DATE; details TEXT; recorded_by BIGINT FK users | Sức khỏe theo thời gian, chỉ người có nhiệm vụ đọc |
| student_history_events | id BIGINT PK; student_id BIGINT FK students; occurred_on DATE; event_type VARCHAR(40); detail TEXT; actor_id BIGINT FK users | Lịch sử thay đổi hồ sơ/học tập |
| teacher_profiles | teacher_id BIGINT PK/FK teachers; qualification TEXT NULL; specialization TEXT NULL; identity_number VARCHAR(30) NULL UNIQUE; address TEXT NULL | Thông tin cá nhân và chuyên môn |
| teacher_work_history | id BIGINT PK; teacher_id BIGINT FK teachers; starts_on DATE; ends_on DATE NULL; position VARCHAR(100); unit VARCHAR(150) | Quá trình công tác |
| periods | id BIGINT PK; code VARCHAR(20) UNIQUE; starts_at TIME; ends_at TIME | Danh mục tiết; CHECK giờ kết thúc > bắt đầu |
| timetable_entries | id BIGINT PK; teaching_assignment_id BIGINT FK teaching_assignments; period_id BIGINT FK periods; room_id BIGINT FK rooms; lesson_date DATE; starts_at TIME; ends_at TIME; status VARCHAR(20); requested_by BIGINT FK users; approved_by BIGINT FK users NULL; published_at DATETIME NULL | Buổi học cụ thể (không chỉ mẫu tuần); CHECK giờ; index (lesson_date,status), (room_id,lesson_date,starts_at) |
| timetable_events | id BIGINT PK; timetable_entry_id BIGINT FK timetable_entries; actor_id BIGINT FK users; event_type VARCHAR(30); old_room_id BIGINT FK rooms NULL; new_room_id BIGINT FK rooms NULL; reason TEXT; occurred_at DATETIME | Lịch sử đăng ký, duyệt, công bố, đổi phòng/hủy |
| attendance_sessions | id BIGINT PK; class_id BIGINT FK classes; timetable_entry_id BIGINT FK timetable_entries NULL; session_date DATE; session_kind VARCHAR(20); starts_at TIME; ends_at TIME; recorded_by BIGINT FK users | Buổi hoặc tiết thực tế; liên kết timetable tùy chọn; UNIQUE(class_id,session_date,session_kind,starts_at) |
| attendance_records | session_id BIGINT PK/FK attendance_sessions; student_id BIGINT PK/FK students; status VARCHAR(20); note TEXT NULL; updated_by BIGINT FK users | present/absent_excused/absent_unexcused/late; FK ghép chống trùng |
| grade_books | id BIGINT PK; teaching_assignment_id BIGINT FK teaching_assignments UNIQUE; status VARCHAR(20); version INT; published_at DATETIME NULL | Sổ điểm theo phân công; trạng thái draft/locked/approved/published |
| grade_items | id BIGINT PK; grade_book_id BIGINT FK grade_books; category VARCHAR(20); sequence_number INT; assessed_on DATE NULL; weight DECIMAL(5,2) NULL | category regular/midterm/final; UNIQUE(book,category,sequence); trọng số cần nhà trường xác nhận |
| grade_values | id BIGINT PK; grade_item_id BIGINT FK grade_items; student_id BIGINT FK students; score DECIMAL(4,2) NULL; comment TEXT NULL; updated_by BIGINT FK users; version INT | UNIQUE(item,student); CHECK score IS NULL OR 0<=score<=10; NULL chưa nhập, 0 là điểm thật |
| grade_value_history | id BIGINT PK; grade_value_id BIGINT FK grade_values; old_score DECIMAL(4,2) NULL; new_score DECIMAL(4,2) NULL; old_comment TEXT NULL; new_comment TEXT NULL; actor_id BIGINT FK users; reason TEXT; occurred_at DATETIME | Append-only, không ghi đè lịch sử |
| grade_state_events | id BIGINT PK; grade_book_id BIGINT FK grade_books; from_status VARCHAR(20); to_status VARCHAR(20); actor_id BIGINT FK users; reason TEXT; occurred_at DATETIME | Append-only, gồm mở khóa, lý do bắt buộc |
| academic_rule_versions | id BIGINT PK; code VARCHAR(30); version INT; definition_json JSON; approved_by BIGINT FK users NULL; approved_at DATETIME NULL | UNIQUE(code,version); quy tắc tính điểm/xếp hạng được xác nhận |
| semester_results | id BIGINT PK; student_id BIGINT FK students; semester_id BIGINT FK semesters; rule_version_id BIGINT FK academic_rule_versions; average_score DECIMAL(4,2) NULL; rank_position INT NULL; comment TEXT NULL; status VARCHAR(20); version INT | UNIQUE(student,semester,version); snapshot kết quả đã duyệt/công bố |
| student_decisions | id BIGINT PK; student_id BIGINT FK students; decision_type VARCHAR(20); decision_on DATE; description TEXT; approved_by BIGINT FK users NULL | Khen thưởng/kỷ luật; giới hạn đọc theo loại |
| support_plans | id BIGINT PK; student_id BIGINT FK students; owner_teacher_id BIGINT FK teachers; starts_on DATE; ends_on DATE NULL; goals TEXT; status VARCHAR(20) | Kế hoạch hỗ trợ và theo dõi tiến độ |
| support_updates | id BIGINT PK; support_plan_id BIGINT FK support_plans; author_id BIGINT FK users; occurred_at DATETIME; note TEXT | Nhật ký hỗ trợ |
| activities | id BIGINT PK; name VARCHAR(150); starts_at DATETIME; ends_at DATETIME; responsible_teacher_id BIGINT FK teachers | Ngoại khóa |
| activity_participants | activity_id BIGINT PK/FK activities; student_id BIGINT PK/FK students; status VARCHAR(20) | Tham gia ngoại khóa |
| documents | id BIGINT PK; code VARCHAR(50) UNIQUE; document_type VARCHAR(30); title VARCHAR(200); private_path VARCHAR(255); version INT; visibility VARCHAR(30); published_at DATETIME NULL; owner_id BIGINT FK users | Biểu mẫu điện tử/quy chế/tài liệu; file riêng, tải qua Backend |
| form_submissions | id BIGINT PK; document_id BIGINT FK documents; student_id BIGINT FK students NULL; submitted_by BIGINT FK users; payload_json JSON; status VARCHAR(20); submitted_at DATETIME | Hồ sơ biểu mẫu điện tử, giới hạn dữ liệu đầu vào |
| reports | id BIGINT PK; requested_by BIGINT FK users; semester_id BIGINT FK semesters NULL; class_id BIGINT FK classes NULL; report_type VARCHAR(40); filters_json JSON; private_path VARCHAR(255) NULL; status VARCHAR(20); created_at DATETIME | Thống kê/xuất báo cáo theo phạm vi; lưu snapshot, không lộ file qua URL tĩnh |
| insight_runs | id BIGINT PK; requested_by BIGINT FK users; semester_id BIGINT FK semesters; class_id BIGINT FK classes NULL; model_version VARCHAR(100); input_summary_json JSON; result_json JSON NULL; status VARCHAR(20); created_at DATETIME | Phân tích xu hướng học tập; đầu vào tối thiểu, không gửi CCCD/sức khỏe/gia đình |
| insight_recommendations | id BIGINT PK; insight_run_id BIGINT FK insight_runs; student_id BIGINT FK students NULL; recommendation TEXT; reviewed_by BIGINT FK users NULL; reviewed_at DATETIME NULL | AI gợi ý, không tự sửa điểm/xếp loại |

Không tạo bảng thi trực tuyến ở Ngày 2. Các bổ sung hồ sơ riêng, nhật ký kiểm toán và quyền đọc phải được triển khai trước khi lưu dữ liệu nhạy cảm thật.
