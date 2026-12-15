# Hệ thống quản lý học sinh THPT

## Hồ sơ học sinh và phụ huynh Ngày 10

Giáo vụ quản lý hồ sơ và liên kết theo quyền; Ban Giám hiệu xem thông tin được phép; giáo viên chỉ xem học sinh trong phân công còn hiệu lực. Học sinh xem hồ sơ bản thân, phụ huynh xem các con có liên kết hợp lệ. Không tự cấp quyền bằng email hay số điện thoại. Đọc [API học sinh](docs/api/students.md), [API phụ huynh](docs/api/guardians.md), [schema và phạm vi](docs/database/student-guardian-profiles.md) và [thiết kế](docs/design/student-guardian-profiles.md).

Sau khi xác nhận kết nối local và chạy migration 010, có thể chạy hai seed phát triển theo hướng dẫn bên dưới. Dữ liệu là hư cấu; không đưa mật khẩu hay các cấu hình bảo mật vào Git. Thông tin sức khỏe, hoàn cảnh riêng và các module điểm, lịch, chuyên cần chưa được triển khai ở Ngày 10.

## Hồ sơ giáo viên và dữ liệu demo Ngày 9

Giáo vụ quản lý hồ sơ giáo viên theo quyền thực tế; Ban Giám hiệu xem danh sách và thống kê, giáo viên xem hồ sơ đã liên kết với tài khoản của mình. Học sinh và phụ huynh không được truy cập hồ sơ nhân sự. Trạng thái công tác không thay đổi quyền đăng nhập. Avatar hiện dùng URL HTTP/HTTPS, chưa hỗ trợ tải ảnh lên. Xem [API giáo viên](docs/api/teachers.md), [database giáo viên](docs/database/teachers.md) và [thiết kế giáo viên](docs/design/teachers.md).

Sau khi xác minh kết nối local và chạy migration, có thể thêm dữ liệu **hư cấu, chỉ dành cho phát triển** từ thư mục `backend`:

```powershell
$env:APP_ENV = 'development'
$env:THPT_SEED_DEMO = '1'
& 'C:\xampp1\php\php.exe' database/seeds/demo-profile-data.php
& 'C:\xampp1\php\php.exe' database/seeds/demo-student-guardian-data.php
& 'C:\xampp1\php\php.exe' database/seeds/demo-classes-day11.php
```

Script chỉ chạy CLI với host loopback và database trong danh sách cho phép; không đổi tài khoản hoặc bí mật, không tự gửi thư, không ghi đè bản ghi đã có. Dữ liệu và các liên kết demo được mô tả trong [dữ liệu demo](docs/database/demo-data.md); không coi đây là dữ liệu chính thức của trường.

## Danh mục học vụ Ngày 8

Đăng nhập bằng tài khoản được cấp quyền để xem năm học, học kỳ, môn học và phòng học; Giáo vụ có thể quản lý danh mục theo quyền hiện có trong cơ sở dữ liệu. Các vai trò khác chỉ được đọc dữ liệu danh mục chung đang hoạt động, không có quyền ghi. Bộ lọc trên Dashboard lấy năm và học kỳ hiện hành từ API; nếu chưa được thiết lập, giao diện thông báo để người dùng có quyền cấu hình.

Từ thư mục `backend`, chạy `& 'C:\xampp1\php\php.exe' database/migrate.php` để áp dụng các migration còn thiếu. Chỉ trong môi trường phát triển, có thể chạy `& 'C:\xampp1\php\php.exe' database/seed-dev-catalogs.php` để bổ sung dữ liệu minh họa; script sử dụng database đang cấu hình, bỏ qua dữ liệu trùng và không tự chọn năm/học kỳ hiện hành. Không dùng dữ liệu seed như danh mục chính thức của trường.

Xem [API danh mục](docs/api/academic-catalogs.md), [dữ liệu, sao lưu và phục hồi](docs/database/academic-catalogs.md), [thiết kế danh mục](docs/design/academic-catalogs.md) và [báo cáo Ngày 8](docs/progress/day-08.md).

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

## Đăng nhập và phân quyền Ngày 3

Runner hiện áp dụng thêm 005_login_limits.sql (tổng 16 bảng). Từ backend, chạy migration rồi seed tài khoản phát triển:

```powershell
& 'C:\xampp1\php\php.exe' database/migrate.php
& 'C:\xampp1\php\php.exe' database/seed-dev-users.php
```

Thông tin đăng nhập riêng nằm trong [dev-users.local.json](backend/storage/private/dev-users.local.json), không commit/chia sẻ tệp này. Seed dùng mật khẩu ngẫu nhiên và giữ nguyên tài khoản/mật khẩu/role đã có khi chạy lại. APP_ENV=development là mặc định local; các môi trường khác không chạy seed demo.

Mở http://127.0.0.1:5173/login; sau đăng nhập đến /dashboard V1 theo role thực tế. Trang kỹ thuật Ngày 1 tại http://127.0.0.1:5173/health. Dùng hai terminal PHP/Vite như hướng dẫn trên. [Hợp đồng API và chính sách phiên](docs/api/auth.md).

### Kiểm thử riêng

Tạo database test riêng, không dùng dữ liệu thật:

```powershell
& 'C:\xampp1\mysql\bin\mysql.exe' -u root -e "CREATE DATABASE IF NOT EXISTS thpt_day03_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Trong **terminal kiểm thử riêng** (không đổi env của PHP/Vite chính), từ backend:

```powershell
$env:THPT_DB_DATABASE='thpt_day03_test'
$env:THPT_SESSION_PATH='D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend\storage\private\test-sessions'
& 'C:\xampp1\php\php.exe' database/migrate.php
& 'C:\xampp1\php\php.exe' -S 127.0.0.1:18003 -t public public/index.php
```

Terminal test thứ hai, từ backend:

```powershell
$env:THPT_DB_DATABASE='thpt_day03_test'
& 'C:\xampp1\php\php.exe' tests/day-03.php
```

Test chỉ thao tác fixture trong DB test, xóa đúng hàng đã tạo theo khóa; test session và login_limits của DB test được dọn sau chạy. Không chạy song song nhiều bản test trên cùng DB. Test hết phiên mô phỏng last_activity cách đây 1801 giây trong file session test, vẫn dùng cấu hình timeout thật 1800 giây. Dừng API test bằng Ctrl+C khi xong.

Kiểm thử UI bằng Edge + Playwright (chạy từ gốc dự án, package công cụ cài vào TEMP, không thêm vào dependencies ứng dụng):

```powershell
$toolsDir=Join-Path $env:TEMP 'thpt-day03-browser'
npm.cmd install --prefix $toolsDir playwright
$env:THPT_PLAYWRIGHT_PACKAGE=Join-Path $toolsDir 'package.json'
node frontend/tests/day-03-ui.cjs
```

Script UI đọc mật khẩu trực tiếp từ tệp private, không in ra console; ảnh chỉ chụp khi trường mật khẩu trống hoặc sau đăng nhập. Trên máy khác sửa đường dẫn Edge trong script nếu cần.

## Giao diện theo Figma — Ngày 4

Từ Ngày 5 v2, /login hiển thị cả tài khoản trường và Google; /login/account chuyển về /login. AuthProvider, Session/CSRF và /health được giữ nguyên. Từ Ngày 7, /dashboard dùng layout V1; các dữ liệu nghiệp vụ chưa có API được đánh dấu Đang phát triển theo [kế hoạch 30 ngày](docs/ke-hoach-30-ngay.md).

- Từ Ngày 5, Google đọc cấu hình OAuth của máy. Xem [cài đặt và liên kết Google](docs/api/google-auth.md). Khi chưa nhập Client ID/Secret, dùng đăng nhập bằng tài khoản trường. Chọn Tiếng Việt hoặc English ở góc trên; hệ thống ghi nhớ lựa chọn. [Báo cáo kiểm thử Ngày 5](docs/progress/day-05.md).
- /login/otp nhận trạng thái challenge từ API khi tài khoản đã bật OTP; nếu không có challenge sẽ không cho xác minh.
- Component OTP được thử độc lập tại http://127.0.0.1:5173/tests/otp-preview.html?scenario=ready (chỉ Vite dev). Các scenario: ready, expired, send-error, cooldown. Fixture không gửi email hoặc tạo session; không dùng làm luồng đăng nhập thật.
- Bản v2 dùng ảnh sân trường và logo THPT Tự Do trong frontend/public/branding/.
- Inter được host trong bundle. Màu, kích thước và radius dùng biến CSS chung. [Chi tiết thiết kế và nguồn Figma](docs/design/login.md).

Kiểm thử UI hiện tại (thay cho script bố cục Ngày 3; không ghi đè ảnh cũ):

```powershell
$env:THPT_PLAYWRIGHT_PACKAGE=Join-Path $env:TEMP 'thpt-day03-browser/package.json'
node frontend/tests/day-04-ui.cjs
```

Cài Playwright vào TEMP theo mục kiểm thử Ngày 3 nếu máy chưa có. Bản kiểm thử thích ứng với bố cục v2 ghi [ảnh mới tại đây](docs/progress/day-05/giao-dien-v2/); giữ nguyên ảnh và [báo cáo Ngày 4](docs/progress/day-04.md).

Trên máy phát triển, Google đã nạp cấu hình. Để nghiệm thu, đăng nhập demo.student, xác thực lại bằng mật khẩu trường trong phần liên kết Google, chọn Gmail rồi đăng xuất và đăng nhập lại bằng Google. Xem [báo cáo hiện tại](DAILY-REVIEW.md).

## Dashboard V1 — Ngày 7

Dashboard lấy tên và role từ phiên /me. Sidebar, header và menu tài khoản dùng chung cho sáu vai trò; giáo viên kiêm nhiệm có thể chuyển góc nhìn. `/account/security` sử dụng bảo mật tài khoản và liên kết Google hiện có. Các module học vụ, số liệu và bộ lọc chưa có API được đánh dấu Đang phát triển; không lấy dữ liệu minh họa trong SVG. Bố cục dựa trên [thiết kế V1](docs/design/dashboard.md) và [design system](docs/design/design-system.md); [ảnh thực tế và kết quả kiểm thử](docs/progress/day-07.md).

## Email và bảo mật tài khoản — Ngày 6

Trong backend chạy `composer.bat install`, `& 'C:\xampp1\php\php.exe' database/migrate.php`, và nếu chưa có cấu hình thì `& 'C:\xampp1\php\php.exe' bin/setup-mail.php`. Nhập SMTP username, App Password và from_email trực tiếp vào `backend/config/mail.local.php`; giữ nguyên otp_key ngẫu nhiên. Không đưa cấu hình thật vào Git.

Kiểm tra kết nối bằng `& 'C:\xampp1\php\php.exe' bin/check-mail.php`. Chỉ gửi thư thử khi đã xác nhận địa chỉ nhận: thêm địa chỉ đó vào lệnh. Chủ hộp thư đã xác nhận nhận thư kiểm tra; các luồng OTP thật còn đang nghiệm thu. Xem [hướng dẫn OTP/SMTP](docs/api/email-otp.md), [bảo mật/khôi phục](docs/api/account-security.md) và [báo cáo Ngày 6](docs/progress/day-06.md).

## Thời khóa biểu — Ngày 12

API và giao diện dùng giờ `Asia/Ho_Chi_Minh`; xem [API](docs/api/timetables.md), [cấu trúc database](docs/database/timetables.md) và [báo cáo Ngày 12](docs/progress/day-12.md). Sao lưu trước migration; từ `backend/` chạy runner PHP hiện có. Trên máy này:

```powershell
& 'C:\xampp1\php\php.exe' database/migrate.php
$env:APP_ENV = 'development'
$env:THPT_SEED_DEMO = '1'
& 'C:\xampp1\php\php.exe' database/seeds/demo-subject-teachers-day12.php
& 'C:\xampp1\php\php.exe' database/seeds/demo-timetables-day12.php
```

Hai seed chỉ cho database local được cho phép; không dùng production. Tài khoản giáo viên bộ môn mới có thông tin local tại `backend/storage/private/dev-day12-users.local.json`, Git bỏ qua tệp này. Không gửi mật khẩu hoặc tệp local cho người khác. Lịch mẫu là dữ liệu hư cấu; tác vụ seed CLI sử dụng actor `demo.academic` để ghi audit, không phải thao tác đăng nhập của người dùng thật. Xem [dữ liệu demo](docs/database/demo-data.md).

## Đăng ký và duyệt lịch dạy — Ngày 13

Xem [API](docs/api/teaching-schedule-requests.md), [cơ sở dữ liệu](docs/database/teaching-schedule-requests.md) và [báo cáo](docs/progress/day-13.md). Sau backup và migration, có thể tạo dữ liệu minh họa trên local từ `backend/`:

```powershell
& 'C:\xampp1\php\php.exe' database/migrate.php
$env:APP_ENV = 'development'
$env:THPT_SEED_DEMO = '1'
& 'C:\xampp1\php\php.exe' database/seeds/demo-schedule-requests-day13.php
```

Seeder chỉ cho phép CLI/development trên database loopback được liệt kê trong script; không dùng production. Dữ liệu và các trạng thái mô phỏng được đánh dấu seed CLI, không đại diện thao tác thật. Chi tiết xem [dữ liệu demo](docs/database/demo-data.md). Không thay đổi thông tin đăng nhập và không gửi email.

## Lịch học và CSDL kiểm thử — Ngày 14

Xem [giao diện lịch học, lịch dạy và phòng học](docs/design/schedule-views.md) và [báo cáo Ngày 14](docs/progress/day-14.md). Thông tin phòng trong tiết học theo phạm vi người dùng; lịch sử dụng phòng toàn trường chỉ dành cho người có quyền. Phòng không có lịch công bố chưa chắc đã sẵn sàng sử dụng.

Runner mới có thể tạo database tạm riêng cho từng lượt kiểm thử **chỉ với test đã hỗ trợ cấu hình database qua biến môi trường**. Chạy từ thư mục gốc dự án:

```powershell
$env:APP_ENV = 'test'
& 'C:\xampp1\php\php.exe' backend/tests/test-db-run.php run -- 'C:\xampp1\php\php.exe' -r 'exit(0);'
& 'C:\xampp1\php\php.exe' backend/tests/test-db-run.php preview RUN_ID
& 'C:\xampp1\php\php.exe' backend/tests/test-db-run.php cleanup RUN_ID --execute
```

Thay `RUN_ID` bằng ID được in ra; test thành công thường tự dọn, test thất bại được giữ lại để chẩn đoán. Không truyền mật khẩu, token hoặc OTP trong lệnh hay đầu ra test. Những runner cũ còn cố định tên database chưa tương thích với cơ chế mới: không xóa các database đó cho tới khi đã chuyển đổi và xác minh. Xem [kiểm kê, điều kiện an toàn và hướng dẫn đầy đủ](docs/database/test-cleanup.md).
