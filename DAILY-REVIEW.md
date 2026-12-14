# Báo cáo Ngày 02/30 — Schema và thiết kế nghiệp vụ

**Ngày thực hiện:** 14/12/2026, hoàn tất kiểm thử lúc 18:01 (Asia/Bangkok, UTC+7).
**Trạng thái: HOÀN THÀNH trong phạm vi Ngày 2.**

## Kế thừa Ngày 1

Đã đọc DAILY-REVIEW.md cũ, docs/progress/day-01.md, README, toàn bộ PHP và cấu hình kết nối trước khi sửa. Gốc đúng: D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt. Không sửa migration 001, mã frontend, API hay Connection. Không thay đổi cấu hình/tài khoản XAMPP. Báo cáo và ảnh Ngày 1 được giữ nguyên.

Kiểm tra thực tế đầu ngày: thpt_management chưa có bảng; MariaDB 10.4.32 đang chạy. PHP C:\xampp1\php\php.exe 8.2.12 với PDO MySQL; Node 24.14.1, npm 11.11.0. Frontend và API hiện hữu vẫn chạy trên 5173/8000, MariaDB 3306. Không có khác biệt môi trường chặn thực hiện.

## Kết quả triển khai thực tế

Database: **thpt_management**, InnoDB, utf8mb4_unicode_ci.

**15 bảng nền tảng tổng cộng**, gồm 3 bảng tài khoản/vai trò và 12 bảng danh mục/hồ sơ/phân công, không có bảng quản lý migration phụ:

- roles, users, user_roles
- academic_years, semesters, subjects, rooms
- teachers, students, guardians, student_guardians
- classes, class_enrollments, homeroom_assignments, teaching_assignments

Sáu role code thực tế: MANAGEMENT, ACADEMIC_AFFAIRS, SUBJECT_TEACHER, HOMEROOM_TEACHER, STUDENT, GUARDIAN. Seed chỉ cập nhật tên hiển thị theo mã, không gán quyền/tạo tài khoản. Sau kiểm thử users có **0 dòng**, không để lại tài khoản giả. AUTO_INCREMENT có thể tăng do fixture rollback; không cần và không reset.

Migration giữ lại: 001_create_database.sql. Đã áp dụng: 002_accounts.sql, 003_catalogs_profiles.sql, 004_classes_assignments.sql và seeds/001_roles.sql qua database/migrate.php.

Runner xác minh SHOW CREATE TABLE trước khi chấp nhận bảng hiện có, không chỉ bỏ qua bằng IF NOT EXISTS. DDL implicit commit, khóa migration bằng GET_LOCK, seed trong transaction. Một lần chạy đầu gặp tên FK trùng toàn schema và sai khác định dạng SHOW CREATE; đã sửa tên FK của các bảng chưa tạo và chuẩn hóa so sánh, chạy tiếp thành công, không xóa/ghi đè dữ liệu. Đây là lỗi đã xử lý, không phải lỗi còn tồn đọng.

## Tệp đã tạo hoặc sửa

| Đường dẫn tương đối | Mục đích |
|---|---|
| backend/database/migrations/002_accounts.sql | 3 bảng tài khoản và vai trò |
| backend/database/migrations/003_catalogs_profiles.sql | 8 bảng năm/kỳ/danh mục/hồ sơ |
| backend/database/migrations/004_classes_assignments.sql | 4 bảng lớp và phân công |
| backend/database/seeds/001_roles.sql | Seed 6 vai trò có thể chạy lại |
| backend/database/migrate.php | CLI runner tạo/xác minh schema, kiểm tra drift và seed |
| backend/tests/day-02.php | Fixture rollback và kiểm thử toàn vẹn/rerun |
| docs/database/erd.md | 4 nhóm Mermaid, PK/FK và bội số |
| docs/database/data-dictionary.md | DDL đầy đủ 15 bảng + thiết kế cột/bảng tương lai |
| docs/database/business-rules.md | Luật năm/kỳ/lớp/lịch/điểm, chính sách xóa, cơ chế khóa dự kiến |
| docs/use-cases/access-matrix.md | Vai trò, phạm vi, thông tin nhạy cảm và ví dụ từ chối |
| docs/database/migrations.md | Lệnh chạy, xử lý lỗi từng phần, máy mới |
| README.md | Bổ sung lệnh và liên kết Ngày 2 |
| docs/progress/day-02.md, DAILY-REVIEW.md | Báo cáo ngày và tổng kết mới nhất |
| docs/progress/day-02/*.txt | Minh chứng SQL, lint, test và HTTP |

Các bảng lịch/điểm danh/điểm/kết quả/báo cáo/tài liệu/AI cùng hồ sơ mở rộng chỉ được **thiết kế**, chưa tạo ở Ngày 2. Chưa có đăng nhập/session/middleware hoặc màn hình nghiệp vụ. Không cần áp dụng unslop cho thay đổi schema/tài liệu này.

## Bảng kiểm thử thực tế

| Lệnh / thao tác | Mong đợi | Thực tế | Trạng thái |
|---|---|---|---|
| SHOW TABLES trước migration | Biết schema hiện có | Không có bảng | PASS |
| php database/migrate.php | Tạo 15 bảng, seed 6 vai trò | Đủ 15 bảng đã VERIFIED và SEEDED roles | PASS |
| SHOW TABLES / SHOW CREATE TABLE / information_schema | Đúng PK/FK/UNIQUE/index/CHECK/engine/collation | Đối chiếu đủ 15 bảng với DDL; InnoDB/utf8mb4_unicode_ci | PASS |
| SELECT code,name FROM roles | Đủ 6 mã ổn định | Đúng 6 mã nêu trên | PASS |
| php tests/day-02.php — user có 2 role | Quan hệ N–N hợp lệ | SUBJECT_TEACHER + HOMEROOM_TEACHER cùng user | PASS |
| Fixture 2 học sinh chung phụ huynh | Hai quan hệ được lưu | 2 dòng student_guardians | PASS |
| Fixture chuyển lớp | Giữ cả khoảng cũ và mới | 2 enrollment: kết thúc 31/10, bắt đầu 01/11 | PASS |
| Fixture phân công | Chủ nhiệm 10A1, dạy Toán 10A2 | Lưu được cả hai phân công | PASS |
| Trùng username/user_roles/teaching_assignment/student_guardians | Từ chối trùng | 4 trường hợp lỗi 1062 | PASS |
| FK sai; xóa user đang tham chiếu | Không cho tạo mồ côi/xóa dây chuyền | Lỗi 1452 và 1451 | PASS |
| CHECK khối 9 và khoảng ngày đảo | DB từ chối | Hai lỗi 4025 | PASS |
| Rollback fixture | Không để lại dữ liệu giả | Snapshot toàn bộ hàng khớp trước thử | PASS |
| Runner + seed chạy lại hai lần | Không mất/nhân bản dữ liệu | Snapshot toàn bộ hàng không đổi | PASS |
| Kiểm tra comparator schema | Chấp nhận định dạng MariaDB, nhận biết đổi độ dài cột | Hai assertion PASS | PASS |
| PHP -l tất cả 6 tệp PHP | Cú pháp hợp lệ | 6/6 không lỗi | PASS |
| npm.cmd run build | Build Ngày 1 vẫn thành công | 18 modules, Vite 8.4.3, 8.77s | PASS |
| GET /api/health trực tiếp và qua Vite | HTTP 200 JSON status ok | 2/2 HTTP 200 | PASS |
| GET /api/health/db trực tiếp và qua Vite | PDO SELECT 1, HTTP 200 | 2/2 HTTP 200 | PASS |
| POST hai health; GET đường dẫn không có | 405 Allow GET; 404 | Đúng mã/header/JSON | PASS |
| Ngăn enrollment/chủ nhiệm chồng lấn và lớp/kỳ khác năm | Kiểm thử khi có tầng nghiệp vụ khóa/transaction | Chưa có module ghi; cơ chế đã mô tả, không tuyên bố DB ngăn được | CHƯA KIỂM TRA — hoãn theo yêu cầu |
| UI trình duyệt Ngày 2 | Đọc lại trang | Công cụ readPage không truy cập lại được trang đã chia sẻ; frontend không sửa, build/proxy đã kiểm tra | CHƯA KIỂM TRA |

Script tests/day-02.php có **17 assertion PASS**, không có FAIL. Kiểm thử mất CSDL của Ngày 1 không chạy lại trong Ngày 2 vì không thay đổi kết nối/API; kết quả gốc được giữ trong báo cáo Ngày 1.

## Tạo lại trên máy mới / kết nối

Bật MySQL bằng XAMPP Control Panel. Cấu hình database.local.php hoặc biến THPT_DB_* như README (không đưa bí mật vào báo cáo). Từ backend:

```powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend
Get-Content -Raw database/migrations/001_create_database.sql | & 'C:\xampp1\mysql\bin\mysql.exe' --protocol=TCP -h 127.0.0.1 -P 3306 -u root
& 'C:\xampp1\php\php.exe' database/migrate.php
& 'C:\xampp1\php\php.exe' tests/day-02.php
```

Nếu tài khoản DB cần mật khẩu, dùng -p để nhập riêng ở lệnh mysql; PHP dùng cấu hình cục bộ. Đọc [hướng dẫn migration](docs/database/migrations.md) trước khi phục hồi/chạy tiếp sau lỗi từng phần.

Chạy PHP từ backend bằng `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`; terminal frontend chạy `npm.cmd run dev`. Mở http://127.0.0.1:5173, health trực tiếp http://127.0.0.1:8000/api/health/db. Nếu đang chạy thì dùng lại tiến trình.

## Minh chứng

[Thư mục minh chứng](docs/progress/day-02/):

- schema-verification.txt: SHOW TABLES, six roles, engine/collation và số constraint theo bảng.
- show-create-tables.txt: DDL thực tế tất cả 15 bảng, không có dữ liệu riêng.
- schema-tests.txt: 17 PASS và hai vòng xác minh/rerun.
- php-lint.txt: cú pháp 6 tệp PHP.
- health-regression.txt: bốn phản hồi JSON và HTTP 200 thực tế.

Không chụp phpMyAdmin vì đã lưu kết quả SQL đã loại thông tin nhạy cảm.

## Vướng mắc / điều kiện Ngày 3

Không có lỗi chặn trong phạm vi Ngày 2. Schema tài khoản/vai trò đã chạy; ma trận đã xác định hành động/phạm vi/từ chối, bao gồm giáo viên kiêm nhiệm và dữ liệu nhạy cảm; DB/API hoạt động. **Đủ điều kiện bắt đầu Ngày 3**: triển khai xác thực, session và phân quyền Backend. Các quy tắc liên bảng/overlap và công thức xếp hạng cần triển khai/xác nhận ở module tương ứng, không đánh dấu đã thực thi ở Ngày 2.
