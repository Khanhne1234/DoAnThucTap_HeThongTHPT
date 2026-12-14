# Áp dụng và chạy lại schema

## Máy mới

Bật MySQL trong XAMPP; cấu hình [Connection](../../backend/src/Database/Connection.php) qua database.local.php hoặc THPT_DB_* như [README](../../README.md). Tạo database bằng migration 001 giữ nguyên; chưa có database thì Connection chưa mở được. Ví dụ máy đã kiểm tra (nếu có mật khẩu dùng -p để nhập riêng):

```powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend
Get-Content -Raw database/migrations/001_create_database.sql | & 'C:\xampp1\mysql\bin\mysql.exe' --protocol=TCP -h 127.0.0.1 -P 3306 -u root
& 'C:\xampp1\php\php.exe' database/migrate.php
& 'C:\xampp1\php\php.exe' tests/day-02.php
```

Runner dùng cấu hình thực tế giống API, lần lượt áp dụng 002_accounts.sql, 003_catalogs_profiles.sql, 004_classes_assignments.sql, 005_login_limits.sql, 006_auth_identities.sql, 007_security_otp.sql rồi seeds/001_roles.sql. Migration 007 bổ sung user_security_settings và auth_otp_challenges; không tự bật OTP cho user đã tồn tại. Không tự tạo tài khoản mặc định. Seed role chỉ upsert tên hiển thị theo code UNIQUE, không sửa user_roles/password. Tài khoản demo Ngày 3 được tạo riêng bởi seed-dev-users.php.

## Idempotence và lỗi từng phần

DDL có implicit commit: runner **không** hứa rollback schema. Khóa GET_LOCK bảo vệ hai runner đồng thời trên cùng server. Từng bảng chưa có được tạo; bảng đã có được đối chiếu SHOW CREATE TABLE với DDL, gồm cột, NULL/default, PK, UNIQUE, index, FK, CHECK, engine và collation. Bỏ qua định dạng/cỡ hiển thị integer, thứ tự định nghĩa và giá trị AUTO_INCREMENT kế tiếp. Chỉ chạy seed khi mọi bảng khớp; seed trong transaction.

Nếu cấu trúc khác: dừng và báo tên bảng; giữ dữ liệu, xem SHOW CREATE TABLE riêng, so với SQL, tạo migration mới hoặc điều chỉnh có kiểm soát sau khi hiểu khác biệt. Không dùng IF NOT EXISTS để bỏ qua drift. Không sửa 001; không DROP/TRUNCATE; không xóa bảng để chạy lại. Nếu lỗi ở giữa thì các bảng đã tạo vẫn còn, chạy lại runner sẽ xác minh chúng và tiếp tục. Trong Ngày 2 đã gặp lỗi tên constraint FK trùng toàn schema; sửa tên trước khi các bảng đó được tạo rồi chạy lại.

SQL có IF NOT EXISTS hỗ trợ từng phần, nhưng **luôn dùng runner** thay vì import trực tiếp 002–007 để không bỏ qua bước kiểm tra drift. Các migration đã phát hành không được sửa; tiến hóa tiếp bằng migration mới và cập nhật runner khi có ngày tiếp theo. Runner hiện xử lý tập migration đến Ngày 6.

## Kiểm thử

tests/day-02.php dùng dữ liệu giả tên/mã ngẫu nhiên trong transaction rồi rollback, không để user đăng nhập mẫu. AUTO_INCREMENT có thể tăng sau rollback, không coi ID liên tục là yêu cầu. Script so sánh snapshot mọi hàng trước/sau rollback và sau hai lần migrate/seed. Không chạy DDL trong transaction fixture. Có kiểm tra FK, UNIQUE, CHECK, xóa RESTRICT và parser phát hiện đổi độ dài cột.

Quy tắc lớp/kỳ cùng năm, khoảng lớp học sinh và khoảng chủ nhiệm không chồng lấn được hoãn tới module; không có API ghi nghiệp vụ để kiểm thử các luật đó ở Ngày 2.
