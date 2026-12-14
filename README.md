# Hệ thống quản lý học sinh THPT

Ngày 1 chỉ có trang kiểm tra khởi động và hai endpoint đọc trạng thái. React không truy cập MariaDB trực tiếp.

## Chuẩn bị trên Windows

1. Mở XAMPP Control Panel tại `C:\xampp1\xampp-control.exe`, bấm **Start** ở dòng **MySQL** nếu chưa chạy. Không cần bật Apache: API dùng server PHP tích hợp.
2. Cấu hình mặc định cho máy phát triển nằm trong [mẫu cấu hình](backend/config/database.example.php). Nếu máy khác mặc định, sao chép mẫu thành `backend/config/database.local.php` rồi cập nhật đúng thông tin hiện có. Không đưa tệp local vào Git. Biến môi trường của tiến trình PHP được ưu tiên: `THPT_DB_HOST`, `THPT_DB_PORT`, `THPT_DB_DATABASE`, `THPT_DB_USERNAME`, `THPT_DB_PASSWORD`. CSDL dự án là `thpt_management`.
3. Chạy migration sau từ backend. Lệnh dành cho cấu hình XAMPP đã kiểm tra; nếu tài khoản có mật khẩu, thêm `-p` để nhập khi được hỏi, hoặc dùng mục Import của phpMyAdmin. Lệnh không xóa dữ liệu.

```powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend
Get-Content -Raw database/migrations/001_create_database.sql | & 'C:\xampp1\mysql\bin\mysql.exe' --protocol=TCP -h 127.0.0.1 -P 3306 -u root
```

## Chạy cục bộ

**Terminal 1 — PHP API (PowerShell):**

```powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend
& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php
```

**Terminal 2 — React/Vite (PowerShell):**

```powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\frontend
npm.cmd ci
npm.cmd run dev
```

Mở http://127.0.0.1:5173/. Kiểm tra trực tiếp http://127.0.0.1:8000/api/health và http://127.0.0.1:8000/api/health/db. Nếu các server đã chạy thì dùng lại, không mở bản thứ hai trên cùng cổng.

Build frontend bằng `npm.cmd run build`. Proxy /api chỉ áp dụng cho Vite dev; đặt biến môi trường `API_TARGET` trước khi chạy Vite nếu đổi địa chỉ backend. Bản build cần web server chuyển tiếp /api tương ứng. Dùng npm.cmd để không phải sửa chính sách PowerShell.

[Xem hợp đồng API](docs/api/health.md) · [Báo cáo mới nhất](DAILY-REVIEW.md)

## Schema nền tảng Ngày 2

Sau khi tạo database bằng 001, chạy từ thư mục backend:

```powershell
& 'C:\xampp1\php\php.exe' database/migrate.php
& 'C:\xampp1\php\php.exe' tests/day-02.php
```

Runner áp dụng 002–004 và seed sáu vai trò, kiểm tra cấu trúc khi chạy lại. Không tạo tài khoản đăng nhập mặc định. Xem [hướng dẫn migration](docs/database/migrations.md), [ERD](docs/database/erd.md), [từ điển dữ liệu](docs/database/data-dictionary.md), [quy tắc nghiệp vụ](docs/database/business-rules.md) và [ma trận quyền](docs/use-cases/access-matrix.md). Ngày 2 chưa có API ghi nghiệp vụ hoặc thực thi phân quyền; xác thực bắt đầu Ngày 3.
