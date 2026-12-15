# Ngày 08/30 — Danh mục học vụ

**Ngày thực hiện:** 15/12/2026 (UTC+07). **Trạng thái: HOÀN THÀNH** phạm vi Ngày 8 theo kiểm thử bên dưới.

## Công việc đã thực hiện

- Hoàn tất nghiệm thu bổ sung Ngày 6: người dùng xác nhận đăng nhập Google + OTP thật và vào Dashboard bằng mã gửi lại; đối chiếu phiên `/api/auth/me`, trạng thái challenge và vai trò STUDENT. Không lưu mã OTP hoặc định danh phiên trong báo cáo.
- Tận dụng các bảng `academic_years`, `semesters`, `subjects`, `rooms`; migration 008 bổ sung bảng chi tiết một-một, singleton lựa chọn hiện hành và bảng quyền. Không sửa migration cũ hoặc xóa dữ liệu lịch sử. Thay đổi năm/kỳ và ghi danh mục được khóa trong transaction; không cho chuyển học kỳ sang năm khác khi sửa.
- Cung cấp API danh sách, chi tiết, thêm, sửa và chọn hiện hành theo hợp đồng tại [tài liệu API](../api/academic-catalogs.md). API có tìm kiếm, lọc, sắp xếp cho phép, phân trang, validation, CSRF và kiểm quyền độc lập với UI; không hỗ trợ xóa cứng.
- `CATALOG_READ` cho sáu vai trò; `CATALOG_WRITE` chỉ Giáo vụ theo dữ liệu quyền trong DB. Những người đọc không thuộc Ban Giám hiệu/Giáo vụ chỉ thấy danh mục chung đang hoạt động, không phải dữ liệu học sinh. Chưa có API dữ liệu riêng theo quan hệ phụ huynh–học sinh hay phân công giáo viên; các module đó vẫn chưa triển khai.
- Xây dựng trang năm/học kỳ, môn học và phòng học theo V1; biểu mẫu, tìm kiếm, lọc, trạng thái, phân trang, xác nhận và tiếng Việt/English. Menu và route dùng quyền do backend trả về. Dashboard đọc năm/kỳ hiện hành và danh sách liên quan từ API, xử lý khi chưa chọn; không dùng localStorage làm nguồn hiện hành.
- Seed minh họa phát triển chạy lại an toàn hai lần; hai năm, bốn học kỳ, bảy môn và năm phòng mẫu khi chưa có xung đột. Không tự chọn năm/kỳ hiện hành, không coi seed là danh mục chính thức.

## Tệp chính được tạo hoặc sửa

| Nhóm | Đường dẫn và mục đích |
|---|---|
| Database | `backend/database/migrations/008_catalog_details_permissions.sql`, `backend/database/migrate.php`, `backend/database/seed-dev-catalogs.php`: mở rộng schema, runner, seed phát triển. |
| Backend | `backend/src/Modules/Catalog/Catalog.php`, `backend/routes/catalog.php`, `backend/public/index.php`: nghiệp vụ, API và kết nối router. |
| Kiểm thử | `backend/tests/day-08-fixture.php`, `backend/tests/day-08-http.cjs`: fixture cách ly và kiểm thử API; `frontend/tests/day-08-role-access.cjs`, `frontend/tests/day-08-catalog-ui.cjs`: quyền và giao diện danh mục; `frontend/tests/day-05-google-ui.cjs`, `frontend/tests/day-06-ui.cjs`, `frontend/tests/day-07-ui.cjs`: cập nhật fixture catalog hoặc nơi lưu ảnh hồi quy. |
| Frontend | `frontend/src/features/catalogs/`, `frontend/src/app/App.jsx`, `frontend/src/config/navigation.js`, các component điều hướng, dashboard, CSS và `frontend/src/i18n/locales/`: giao diện, điều hướng, bộ lọc và bản dịch. |
| Tài liệu | `docs/api/academic-catalogs.md`, `docs/database/academic-catalogs.md`, `docs/design/academic-catalogs.md`, báo cáo này, `README.md`, `DAILY-REVIEW.md`, kế hoạch 30 ngày; cập nhật bổ sung nghiệm thu trong báo cáo Ngày 6–7. |

## Database, API và bảo mật

Migration 008 được áp dụng vào DB phát triển và DB thử nghiệm. Các bảng mở rộng gồm `academic_year_details`, `semester_details`, `subject_details`, `room_details`, `academic_catalog_current`, `permissions`, `role_permissions`, `catalog_seed_state`. Quyền được kiểm tra từ DB mỗi request; tài khoản chưa hoàn tất OTP không thể gọi API được bảo vệ. Danh mục không xóa cứng dữ liệu tham chiếu. Hướng dẫn [sao lưu và phục hồi](../database/academic-catalogs.md) nêu hạn chế DDL MariaDB, không đề xuất reset hoặc DROP.

Các endpoint: `GET /api/catalog/capabilities`, `GET /api/catalog/current`; `GET/POST /api/{academic-years,semesters,subjects,rooms}`, `GET/PATCH /api/{resource}/{id}`, và `POST /api/{academic-years,semesters}/{id}/activate`. Không xây dựng endpoint dữ liệu giả cho thời khóa biểu hoặc điểm.

## Môi trường và cách chạy

Windows; Node.js 24.14.1, npm 11.11.0, PHP 8.2.12 tại `C:\xampp1\php\php.exe`, MariaDB 10.4.32. MySQL qua XAMPP cổng 3306; PHP development server 8000 và Vite 5173.

1. Bật MySQL trong XAMPP; cấu hình kết nối local theo [README](../../README.md).
2. Tại `backend/`: `& 'C:\xampp1\php\php.exe' database/migrate.php`, sau đó `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`.
3. Tại `frontend/`: `npm.cmd ci` khi cần cài phụ thuộc, sau đó `npm.cmd run dev`; mở http://127.0.0.1:5173/.
4. Seed phát triển tùy chọn: `& 'C:\xampp1\php\php.exe' database/seed-dev-catalogs.php` từ `backend/`, sau khi xác minh đúng database đích. Đăng nhập Giáo vụ để chọn năm và kỳ hiện hành nếu muốn.

## Kiểm thử

| Hạng mục | Kết quả thực tế | Trạng thái |
|---|---|---|
| Google + OTP và mã gửi lại qua Gmail thật | Người dùng xác nhận vào Dashboard; API `/me` và metadata challenge phù hợp. | PASS |
| Backend danh mục, DB test riêng | 49/49 kiểm tra; gồm phân quyền, CSRF, OTP chưa hoàn tất, validation, xung đột ngày/mã, tham chiếu, hai HTTP request đồng thời, nhất quán năm/kỳ; fixture đã dọn. | PASS |
| Backend Auth | 173 assertion, fixture cách ly. | PASS |
| Google Backend | 45 kiểm tra fixture cách ly; OAuth + OTP thật kiểm tra riêng như trên. | PASS |
| Email OTP Backend | 43 kiểm tra, DB và mailbox thử nghiệm. | PASS |
| Hồi quy schema Ngày 2 | 17 assertion PASS sau khi áp dụng migration 008 cho DB test còn thiếu; runner chạy lại và kiểm tra drift PASS. Lần chạy đầu thất bại do schema DB test cũ, đã khắc phục. | PASS |
| PHP lint | 33 tệp. | PASS |
| Frontend build | `npm.cmd run build` thành công. | PASS |
| Health trực tiếp và qua Vite | Cả hai API health HTTP 200. | PASS |
| UI Google và OTP | Google 18, OTP 26 kiểm tra bằng fixture giao diện; cập nhật mock catalog để phiên giả không gọi backend thật. | PASS |
| UI Ngày 7, bảy tài khoản demo | 55 kiểm tra, gồm giáo viên kiêm nhiệm, 403, bảo mật, responsive, ngôn ngữ, refresh, logout. | PASS |
| Danh mục với bảy tài khoản demo | 91 assertion: menu, quyền đọc và chỉ Giáo vụ có quyền ghi; POST thử không tạo dữ liệu. | PASS |
| UI danh mục với API thật | Tạo/sửa môn, tìm kiếm, validation, học sinh chỉ đọc, English, mobile 390px và mặc định năm/kỳ hiện hành bằng DB fixture; dữ liệu thử được dọn. | PASS |
| Ảnh minh chứng | 11 ảnh trong [giao-dien/](day-08/giao-dien/), sử dụng tài khoản và dữ liệu fixture, không dùng dữ liệu cá nhân thật. | PASS |
| UI lọc/phân trang, lỗi/loading, chuyển năm | Thực hiện bằng dữ liệu/API thử nghiệm; chuyển năm cập nhật các kỳ tương ứng; fixture được dọn. | PASS |

Kịch bản UI có thể chạy lại từ gốc sau khi chuẩn bị Playwright/Edge, PHP và **DB test riêng có thể dùng độc quyền**, cổng 5174/18018 trống: `$env:THPT_PLAYWRIGHT_PACKAGE=Join-Path $env:TEMP 'thpt-day08-browser/package.json'; node frontend/tests/day-08-catalog-ui.cjs`. Kịch bản tạo fixture nhận diện được, chụp lại ảnh và dọn fixture; không chạy trỏ vào DB chính. Kiểm tra bảy tài khoản demo thực bằng `node frontend/tests/day-08-role-access.cjs` với cùng biến Playwright, khi ứng dụng phát triển đang chạy; script đọc tệp tài khoản local, không in mật khẩu.

## Hạn chế và công việc tiếp theo

- Danh mục seed chỉ mang tính minh họa; cần Giáo vụ xác minh dữ liệu và chọn năm/kỳ hiện hành trước khi sử dụng thực tế. Tên, sức chứa hoặc timestamp của bản ghi cũ thiếu metadata có thể chưa đầy đủ.
- Không có audit log danh mục sẵn có để tái sử dụng; chưa triển khai nhật ký thay đổi. Danh mục chung không xác định được quan hệ phụ huynh–con hoặc phân công dạy; dữ liệu cá nhân ở các module sau phải có kiểm tra phạm vi riêng ở backend.
- Đã sửa fixture UI cũ chỉ giả lập API xác thực: fixture nay giả lập thêm API quyền danh mục thay vì làm phiên giả bị backend thật trả 401. Không thay đổi cơ chế bảo mật. Đã ngăn đổi năm của học kỳ đã có và khóa ô tương ứng trên giao diện để bảo vệ tính nhất quán.
- Lịch học, điểm, phân công và các chức năng khác chưa được thực hiện ở Ngày 8 vẫn hiển thị đang phát triển.
- Ngày 9 theo kế hoạch: quản lý hồ sơ giáo viên; chỉ bắt đầu khi kết quả Ngày 8 và các lỗi còn lại đã được đối chiếu.
