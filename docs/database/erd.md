# Mô hình quan hệ dữ liệu

15 bảng nền tảng Ngày 2, login_limits, auth_identities và hai bảng OTP/bảo mật Ngày 6 đã có migration (tổng 19 bảng). Các bảng nghiệp vụ khác là thiết kế, chưa được migration. Thực thể được lặp lại giữa các hình là cùng một bảng. || đúng một, o| không hoặc một, o{ không hoặc nhiều. FK bắt buộc nối với ||; FK NULL nối với o|. Các thuộc tính quan hệ năm học/phạm vi chưa được thực thi bằng constraint liên bảng.

## Tài khoản / phân quyền — đã triển khai

```mermaid
erDiagram
    roles {
        bigint id PK
        varchar code
    }
    users {
        bigint id PK
        varchar username
    }
    user_roles {
        bigint user_id PK,FK
        bigint role_id PK,FK
    }
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : grants
    login_limits {
        varchar bucket_key PK
        int failures
        bigint window_started
    }
    auth_identities {
        bigint id PK
        bigint user_id FK
        varchar provider
        varchar provider_subject
        varchar provider_email
    }
    users ||--o{ auth_identities : links
    user_security_settings {
        bigint user_id PK,FK
        varchar email
        datetime email_verified_at
        tinyint email_otp_enabled
        int session_version
    }
    auth_otp_challenges {
        bigint id PK
        bigint user_id FK
        char challenge_id UK
        varchar purpose
        char otp_hash
        int expires_at
        varchar status
    }
    users ||--o| user_security_settings : security
    users ||--o{ auth_otp_challenges : verifies
```

## Hồ sơ / lớp / học kỳ — nền tảng đã triển khai; hồ sơ mở rộng dự kiến

```mermaid
erDiagram
    academic_years {
        bigint id PK
        varchar code
        date starts_on
        date ends_on
    }
    semesters {
        bigint id PK
        bigint academic_year_id FK
        tinyint number
        date starts_on
        date ends_on
    }
    subjects {
        bigint id PK
        varchar code
    }
    rooms {
        bigint id PK
        varchar code
    }
    teachers {
        bigint id PK
        varchar code
        bigint user_id FK
    }
    students {
        bigint id PK
        varchar code
        bigint user_id FK
    }
    guardians {
        bigint id PK
        varchar code
        bigint user_id FK
    }
    student_guardians {
        bigint student_id PK,FK
        bigint guardian_id PK,FK
        date starts_on
        date ends_on
    }
    classes {
        bigint id PK
        bigint academic_year_id FK
        varchar code
        tinyint grade
    }
    class_enrollments {
        bigint id PK
        bigint student_id FK
        bigint class_id FK
        date starts_on
        date ends_on
    }
    homeroom_assignments {
        bigint id PK
        bigint teacher_id FK
        bigint class_id FK
        date starts_on
        date ends_on
    }
    teaching_assignments {
        bigint id PK
        bigint teacher_id FK
        bigint class_id FK
        bigint subject_id FK
        bigint semester_id FK
    }
    student_private_profiles {
        bigint student_id PK,FK
    }
    student_health_records {
        bigint id PK
        bigint student_id FK
        bigint recorded_by FK
    }
    student_history_events {
        bigint id PK
        bigint student_id FK
        bigint actor_id FK
    }
    teacher_profiles {
        bigint teacher_id PK,FK
    }
    teacher_work_history {
        bigint id PK
        bigint teacher_id FK
    }
    users o|--o| teachers : account
    users o|--o| students : account
    users o|--o| guardians : account
    academic_years ||--o{ semesters : contains
    academic_years ||--o{ classes : contains
    students ||--o{ student_guardians : linked
    guardians ||--o{ student_guardians : linked
    students ||--o{ class_enrollments : attends
    classes ||--o{ class_enrollments : history
    teachers ||--o{ homeroom_assignments : leads
    classes ||--o{ homeroom_assignments : history
    teachers ||--o{ teaching_assignments : teaches
    classes ||--o{ teaching_assignments : receives
    subjects ||--o{ teaching_assignments : subject
    semesters ||--o{ teaching_assignments : scope
    students ||--o| student_private_profiles : private
    students ||--o{ student_health_records : health
    students ||--o{ student_history_events : history
    users ||--o{ student_health_records : records
    users ||--o{ student_history_events : changes
    teachers ||--o| teacher_profiles : expertise
    teachers ||--o{ teacher_work_history : career
```

## Thời khóa biểu / điểm danh — dự kiến

```mermaid
erDiagram
    periods {
        bigint id PK
    }
    timetable_entries {
        bigint id PK
        bigint teaching_assignment_id FK
        bigint period_id FK
        bigint room_id FK
        bigint requested_by FK
        bigint approved_by FK
    }
    timetable_events {
        bigint id PK
        bigint timetable_entry_id FK
        bigint actor_id FK
        bigint old_room_id FK
        bigint new_room_id FK
    }
    attendance_sessions {
        bigint id PK
        bigint class_id FK
        bigint timetable_entry_id FK
        bigint recorded_by FK
    }
    attendance_records {
        bigint session_id PK,FK
        bigint student_id PK,FK
        bigint updated_by FK
    }
    teaching_assignments ||--o{ timetable_entries : schedules
    periods ||--o{ timetable_entries : period
    rooms ||--o{ timetable_entries : room
    users ||--o{ timetable_entries : requests
    users o|--o{ timetable_entries : approves
    timetable_entries ||--o{ timetable_events : history
    users ||--o{ timetable_events : actor
    rooms o|--o{ timetable_events : old_new_room
    classes ||--o{ attendance_sessions : session
    timetable_entries o|--o{ attendance_sessions : optional_lesson
    users ||--o{ attendance_sessions : records
    attendance_sessions ||--o{ attendance_records : marks
    students ||--o{ attendance_records : receives
    users ||--o{ attendance_records : updates
```

## Kết quả học tập / báo cáo và hoạt động — dự kiến

```mermaid
erDiagram
    grade_books {
        bigint id PK
        bigint teaching_assignment_id FK
    }
    grade_items {
        bigint id PK
        bigint grade_book_id FK
    }
    grade_values {
        bigint id PK
        bigint grade_item_id FK
        bigint student_id FK
        bigint updated_by FK
    }
    grade_value_history {
        bigint id PK
        bigint grade_value_id FK
        bigint actor_id FK
    }
    grade_state_events {
        bigint id PK
        bigint grade_book_id FK
        bigint actor_id FK
    }
    academic_rule_versions {
        bigint id PK
        bigint approved_by FK
    }
    semester_results {
        bigint id PK
        bigint student_id FK
        bigint semester_id FK
        bigint rule_version_id FK
    }
    student_decisions {
        bigint id PK
        bigint student_id FK
        bigint approved_by FK
    }
    support_plans {
        bigint id PK
        bigint student_id FK
        bigint owner_teacher_id FK
    }
    support_updates {
        bigint id PK
        bigint support_plan_id FK
        bigint author_id FK
    }
    activities {
        bigint id PK
        bigint responsible_teacher_id FK
    }
    activity_participants {
        bigint activity_id PK,FK
        bigint student_id PK,FK
    }
    documents {
        bigint id PK
        bigint owner_id FK
    }
    form_submissions {
        bigint id PK
        bigint document_id FK
        bigint student_id FK
        bigint submitted_by FK
    }
    reports {
        bigint id PK
        bigint requested_by FK
        bigint semester_id FK
        bigint class_id FK
    }
    insight_runs {
        bigint id PK
        bigint requested_by FK
        bigint semester_id FK
        bigint class_id FK
    }
    insight_recommendations {
        bigint id PK
        bigint insight_run_id FK
        bigint student_id FK
        bigint reviewed_by FK
    }
    teaching_assignments ||--o| grade_books : book
    grade_books ||--o{ grade_items : assessments
    grade_items ||--o{ grade_values : scores
    students ||--o{ grade_values : receives
    users ||--o{ grade_values : updates
    grade_values ||--o{ grade_value_history : audit
    users ||--o{ grade_value_history : edits
    grade_books ||--o{ grade_state_events : workflow
    users ||--o{ grade_state_events : actor
    academic_rule_versions ||--o{ semester_results : calculation
    users o|--o{ academic_rule_versions : confirms
    students ||--o{ semester_results : result
    semesters ||--o{ semester_results : period
    students ||--o{ student_decisions : decision
    users o|--o{ student_decisions : approves
    students ||--o{ support_plans : support
    teachers ||--o{ support_plans : owner
    support_plans ||--o{ support_updates : progress
    users ||--o{ support_updates : authors
    teachers ||--o{ activities : responsible
    activities ||--o{ activity_participants : participants
    students ||--o{ activity_participants : joins
    users ||--o{ documents : owns
    documents ||--o{ form_submissions : template
    students o|--o{ form_submissions : subject
    users ||--o{ form_submissions : submits
    users ||--o{ reports : requests
    semesters o|--o{ reports : period
    classes o|--o{ reports : scope
    users ||--o{ insight_runs : requests
    semesters ||--o{ insight_runs : period
    classes o|--o{ insight_runs : scope
    insight_runs ||--o{ insight_recommendations : suggests
    students o|--o{ insight_recommendations : subject
    users o|--o{ insight_recommendations : reviews
```
