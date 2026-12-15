# Ngày 09/30 — Hồ sơ giáo viên và dữ liệu demo liên kết

**Ngày thực hiện:** 15/12/2026, múi giờ UTC+07. **Trạng thái: HOÀN THÀNH** phạm vi Ngày 9 theo các kết quả bên dưới.

## Công việc đã thực hiện

- Tận dụng bảng `teachers` hiện hữu; migration 009 bổ sung `teacher_details` một-một và khóa ngoại đến môn học. Runner xác minh migration trên DB phát triển và DB test; không sửa migration cũ, xóa database hay dữ liệu cũ.
- Bổ sung API giáo viên: danh sách/chi tiết, thêm, sửa, trạng thái, `/me`, thống kê và capabilities. Phân quyền theo database ở từng request, kiểm tra đối tượng, validation, CSRF, PDO prepared statement, transaction và khóa khi sửa/liên kết. Không có API xóa cứng hoặc đổi thông tin xác thực, vai trò.
- Quyền mặc định: Giáo vụ đọc/ghi, Ban Giám hiệu đọc và thống kê, giáo viên bộ môn/chủ nhiệm chỉ đọc hồ sơ liên kết của chính mình, học sinh/phụ huynh không đọc hồ sơ nhân sự. Danh sách không trả địa chỉ, ngày sinh, tài khoản liên kết hay ghi chú nội bộ. Tôn giáo/dân tộc không được bổ sung.
- Xây dựng giao diện V1: danh sách, lọc, tìm kiếm, phân trang, chi tiết, biểu mẫu, tiếng Việt/English và responsive. Dashboard Ban Giám hiệu/Giáo vụ lấy thống kê giáo viên thật từ API. Lớp và lịch dạy trong chi tiết vẫn hiển thị chưa triển khai.
- Xây dựng seed CLI phát triển, giới hạn DB local và hai biến môi trường; seed dữ liệu hư cấu bền vững, chạy lại không trùng, không sửa mật khẩu, role, OAuth, OTP hoặc email xác thực. Thử nghiệm fixture được dọn riêng. Chỉ chọn năm/kỳ hiện hành đang phù hợp khi trước đó cả hai chưa được đặt.

## Các tệp được tạo hoặc sửa

| Nhóm | Đường dẫn và mục đích |
|---|---|
| Backend | `backend/database/migrations/009_teacher_details.sql`, `backend/database/migrate.php`, `backend/public/index.php`, `backend/routes/teachers.php`, `backend/src/Modules/Teachers/Teachers.php`: schema, quyền và API. |
| Dữ liệu demo | `backend/database/seeds/demo-profile-data.php`, `docs/database/demo-data.md`: seed và hướng dẫn dữ liệu hư cấu. |
| Frontend | `frontend/src/features/teachers/`, `frontend/src/app/App.jsx`, điều hướng/sidebar/breadcrumb, Dashboard và locale: giao diện, route, quyền và thống kê. |
| Kiểm thử | `backend/tests/day-09-http.cjs`, `backend/tests/day-09-fixture.php`, `frontend/tests/day-09-teachers-ui.cjs`, `frontend/tests/day-09-demo-ui.cjs`: API/UI, tài khoản demo và fixture. |
| Tài liệu, ảnh | `docs/api/teachers.md`, `docs/database/teachers.md`, `docs/design/teachers.md`, báo cáo này, `docs/progress/day-09/giao-dien/`, `README.md`, `DAILY-REVIEW.md`, kế hoạch 30 ngày. |

## Dữ liệu phát triển sau seed

| Loại | Tổng số local |
|---|---:|
| Năm học / học kỳ | 2 / 4 |
| Môn học / phòng | 10 / 7 |
| Giáo viên / lớp | 6 / 3 |
| Học sinh / phụ huynh / liên kết phụ huynh–học sinh | 6 / 3 / 3 |

| Tài khoản | Hồ sơ hư cấu liên kết |
|---|---|
| `demo.subject` | GV001 — Nguyễn Văn Minh, Toán |
| `demo.homeroom` | GV002 — Trần Thị Lan, Ngữ văn, chủ nhiệm 11A1 |
| `demo.teacher` | GV003 — Lê Hoàng Nam, Tiếng Anh, chủ nhiệm 12A1, giữ hai vai trò |
| `demo.student` | HS001 — Nguyễn Minh Anh, 11A1 |
| `demo.guardian` | PH001 — Nguyễn Văn An, cha của HS001 |
| `demo.management`, `demo.academic` | Sử dụng dữ liệu nhà trường và quyền thực tế |

Seed lần đầu bổ sung 3 môn, 2 phòng, 6 giáo viên, 6 học sinh, 3 phụ huynh, 3 liên kết phụ huynh–học sinh, 3 lớp, 6 xếp lớp, 2 phân công chủ nhiệm và 1 phân công dạy. Dữ liệu chỉ để phát triển; không giả lập điểm, lịch hay chuyên cần. Lần chạy lại không tạo trùng; đã kiểm tra bảo toàn chỉnh sửa, quan hệ đã kết thúc hoặc xóa. Không có bản đối chiếu tài khoản trước lần chạy đầu, nhưng mã seed không ghi các bảng tài khoản/quyền/bảo mật; đối chiếu trước/sau lần chạy lại cho thấy các bảng đó không đổi.

## API và môi trường

Các endpoint gồm `GET /api/teachers/capabilities`, `/me`, `/statistics`; `GET/POST /api/teachers`, `GET/PATCH /api/teachers/{id}`, `PATCH /api/teachers/{id}/status`. Chi tiết và mã lỗi: [API](../api/teachers.md); schema và sao lưu: [database](../database/teachers.md).

Windows, Node 24.14.1, npm 11.11.0, PHP 8.2.12, MariaDB 10.4.32; PHP tại `C:\xampp1\php\php.exe`, MySQL 3306, PHP API 8000 và Vite 5173. Cách chạy và seed tại [README](../../README.md), [dữ liệu demo](../database/demo-data.md).

## Kết quả kiểm thử

| Hạng mục | Kết quả thực tế | Trạng thái |
|---|---|---|
| Migration 009 và runner | Áp dụng DB dev/test, chạy lại VERIFIED; hồi quy schema Ngày 2 đạt 17 assertion. | PASS |
| Backend giáo viên | 38/38 kiểm tra HTTP trên DB riêng: CRUD, tìm/lọc/phân trang, validation, mã/tài khoản trùng, CSRF, 401/403/404, IDOR và dữ liệu riêng; fixture dọn. | PASS |
| Seed | Chạy hai lần trên DB test riêng và DB phát triển, không trùng; bảo toàn sửa đổi và quan hệ cũ. | PASS |
| UI 7 tài khoản demo | 46 kiểm tra quyền, dashboard, hồ sơ cá nhân, giáo viên kiêm nhiệm, tiếng Anh và responsive. | PASS |
| UI với API thật | 10/10 kiểm tra trên DB test: empty, validation, tạo/liên kết, sửa, xác nhận đổi trạng thái, tìm, lọc, 404, loading/lỗi mạng; fixture dọn. | PASS |
| PHP lint | 35 tệp. | PASS |
| Health trực tiếp và Vite | API và DB HTTP 200. | PASS |
| Backend Auth / Google / OTP | 173 / 45 / 43 kiểm tra; DB và mailbox fixture riêng đã dọn. Lần chạy Auth đầu thiếu cấu hình đường dẫn session cho server test, đã sửa cấu hình test và chạy lại PASS. | PASS |
| UI Google / OTP | 18 / 26 kiểm tra bằng fixture. Không gửi lại email thật hoặc thay cấu hình bảo mật khi hồi quy. | PASS |
| Dashboard Ngày 7 | 55 kiểm tra, bảy tài khoản demo; số giáo viên được so với API thật. | PASS |
| Danh mục Ngày 8 | 49 kiểm tra backend, 91 assertion quyền với bảy tài khoản; UI CRUD/lọc/phân trang, dashboard, loading/lỗi, ngôn ngữ và responsive trên DB test. | PASS |
| Frontend build | `npm.cmd run build` thành công sau thay đổi giao diện. | PASS |
| Ảnh giao diện | 11 ảnh tại [giao-dien/](day-09/giao-dien/), không lưu thông tin xác thực. | PASS |

## Hạn chế và Ngày 10

- Avatar hiện là URL HTTP/HTTPS; chưa có chức năng upload. Giáo viên được xem hồ sơ cá nhân, chưa mở API tự chỉnh sửa. Trường tôn giáo/dân tộc và danh mục các môn đủ điều kiện dạy chưa triển khai; không tự suy diễn dữ liệu.
- Dữ liệu demo phải được nhà trường rà soát trước khi dùng chính thức. API học sinh/phụ huynh và dữ liệu theo quan hệ con em chưa triển khai; dữ liệu nền không đồng nghĩa đã có quyền truy cập.
- Theo kế hoạch, Ngày 10 xây dựng quản lý hồ sơ học sinh, phụ huynh và người giám hộ; chỉ bắt đầu sau khi kết quả Ngày 9 được đối chiếu.
