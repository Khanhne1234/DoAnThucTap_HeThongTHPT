# Báo cáo Ngày 1 — Nền tảng quản lý học sinh THPT

**Ngày thực hiện:** 01/30, ngày 14/12/2026; kiểm tra môi trường và chạy thử lúc 17:44–17:47 (UTC+7).

**Mục tiêu và trạng thái: HOÀN THÀNH.** React nhận trạng thái thực qua Vite → PHP → PDO → MariaDB. Không có đăng nhập, màn hình nghiệp vụ hay bảng dữ liệu mới.

## Công việc đã thực hiện

Dùng lại cây Bước 0 và giữ các tệp giữ chỗ. Cài frontend JavaScript/JSX, cấu hình proxy, tạo API JSON và chạy migration chỉ tạo CSDL nếu chưa tồn tại. Kiểm tra cả kết nối thật lẫn trường hợp không kết nối được trên tiến trình PHP riêng.

## Tệp đã tạo hoặc sửa

Đường dẫn tính từ gốc dự án:

| Tệp | Mục đích |
|---|---|
| `frontend/package.json`, `frontend/package-lock.json` | Lệnh dev/build và phiên bản phụ thuộc |
| `frontend/index.html`, `frontend/vite.config.js` | Điểm vào HTML tiếng Việt và proxy phát triển |
| `frontend/src/main.jsx`, `frontend/src/app/App.jsx` | Gắn React, hiển thị trạng thái và kiểm tra lại |
| `frontend/src/api/client.js`, `frontend/src/styles/global.css` | Đọc phản hồi API và trình bày trên các cỡ màn hình |
| `backend/public/index.php`, `backend/routes/api.php` | Điều phối HTTP, đăng ký hai endpoint và xử lý lỗi |
| `backend/config/database.example.php`, `backend/src/Database/Connection.php` | Cấu hình mẫu, ghi đè theo máy và kết nối PDO |
| `backend/database/migrations/001_create_database.sql` | Tạo CSDL utf8mb4, không reset |
| `.gitignore`, `README.md`, `docs/api/health.md` | Loại tệp riêng khỏi Git, hướng dẫn chạy và hợp đồng API |
| `docs/progress/day-01.md`, `DAILY-REVIEW.md`, `docs/progress/day-01/khoi-dong.png` | Báo cáo lịch sử, bản mới nhất và ảnh trình duyệt |

## Môi trường

Windows; Node.js 24.14.1, npm 11.11.0; React và React DOM 19.3.1, Vite 8.4.3, plugin React 6.3.1, Bootstrap 5.3.9. Node đáp ứng engines của Vite (^20.19.0 hoặc >=22.12.0). PHP CLI XAMPP 8.2.12, PDO và pdo_mysql đã nạp; MariaDB 10.4.32. Trên loopback: Vite 5173, API 8000, MariaDB 3306; API thử lỗi dùng 18001.

## Bảng kiểm thử

| Thao tác/lệnh | Mong đợi | Thực tế | Trạng thái |
|---|---|---|---|
| npm.cmd install | Cài đủ gói và tạo lockfile | Thêm 22 gói; npm báo 0 lỗ hổng tại lần cài | PASS |
| npm.cmd run build | Sinh dist | 18 module; build thành công trong 792 ms | PASS |
| php -l từng tệp PHP | Không lỗi cú pháp | Cả 4 tệp đều hợp lệ | PASS |
| Chạy migration; SHOW CREATE DATABASE | Đúng tên và charset | thpt_management, utf8mb4_unicode_ci | PASS |
| GET /api/health | 200, JSON UTF-8 | 200, PHP API đang hoạt động | PASS |
| GET /api/health/db | PDO chạy SELECT 1; 200 | 200, Đã kết nối cơ sở dữ liệu | PASS |
| GET /api/missing | 404 JSON | 404, Không tìm thấy đường dẫn API | PASS |
| POST cả hai endpoint | 405, Allow: GET | Cả hai trả 405 và Allow: GET | PASS |
| GET qua Vite :5173 | Chuyển tiếp đúng mã và JSON | health và health/db: 200; missing: 404 | PASS |
| API riêng :18001, THPT_DB_PORT=1 | DB 503; API vẫn 200; không lộ chi tiết | Đúng 503/200; API chính vẫn kết nối DB, trả 200 | PASS |
| Mở UI và nhấn Kiểm tra lại | React hiển thị trạng thái API/CSDL | Trang hiển thị ba dòng thành công; sau khi bấm vẫn hiển thị đúng | PASS |

## Cách chạy dự án

Bật MySQL trong XAMPP Control Panel trước khi mở hai terminal; xem README để cấu hình hoặc tạo CSDL trên máy mới.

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

## Lỗi còn tồn đọng và cách xử lý

Không còn lỗi chặn Ngày 1. Không thay đổi tài khoản, mật khẩu hay cấu hình dịch vụ XAMPP.

## Điều kiện bắt đầu Ngày 2

Đã đạt cả bốn điều kiện: frontend build thành công, PHP API chạy, PDO đã được xác minh qua API và React nhận đúng trạng thái.

## Minh chứng

[Ảnh trang kiểm tra kỹ thuật](day-01/khoi-dong.png). Hai phản hồi DB thực tế:

```json
{"status":"ok","message":"Đã kết nối cơ sở dữ liệu"}
```

```json
{"status":"error","message":"Cơ sở dữ liệu không khả dụng"}
```
