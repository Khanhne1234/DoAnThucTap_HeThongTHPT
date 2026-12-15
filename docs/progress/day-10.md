# Ngày 10/30 — Hồ sơ học sinh, phụ huynh và người giám hộ

**Ngày thực hiện:** 15/12/2026 (UTC+07). **Trạng thái: HOÀN THÀNH** theo kết quả kiểm thử bên dưới.

## Công việc thực hiện

- Tận dụng các bảng học sinh, phụ huynh, quan hệ, lớp và phân công; migration 010 bổ sung bảng chi tiết và lịch sử quan hệ. Không xóa database hoặc thay thông tin xác thực.
- API hồ sơ, quan hệ, thống kê, hồ sơ bản thân và con em có tìm kiếm, lọc, phân trang, CSRF, transaction, validation và kiểm tra phạm vi ở backend. Lớp và lịch sử lấy từ quan hệ hiện có.
- Giáo vụ quản lý theo quyền; Ban Giám hiệu đọc thông tin phù hợp; giáo viên xem học sinh theo phân công hiệu lực. Học sinh xem mình, phụ huynh chỉ xem con có liên kết hiệu lực. Chưa đưa thông tin sức khỏe và hoàn cảnh riêng vào API.
- Giao diện V1 danh sách, chi tiết, biểu mẫu, quan hệ và chọn con em hỗ trợ Việt/English, responsive; Dashboard dùng API thật, không giả lập điểm, lịch hay chuyên cần.
- Mở rộng seed local hư cấu, chạy lại an toàn, giữ tài khoản và liên kết demo; fixture test tách biệt được dọn.

## Các tệp và API chính

| Nhóm | Đường dẫn chính |
|---|---|
| Database | `backend/database/migrations/010_student_guardian_details.sql`, `backend/database/migrate.php` |
| Backend | `backend/src/Modules/Profiles/Profiles.php`, `backend/routes/profiles.php`, `backend/public/index.php` |
| Demo | `backend/database/seeds/demo-student-guardian-data.php`, `backend/database/seeds/demo-profile-data.php`, `docs/database/demo-data.md` |
| Giao diện | `frontend/src/features/profiles/`, router, điều hướng, Dashboard và i18n |
| Kiểm thử | `backend/tests/day-10-fixture.php`, `backend/tests/day-10-http.cjs`, `frontend/tests/day-10-demo-ui.cjs`, `frontend/tests/day-10-profiles-ui.cjs` |
| Tài liệu | `docs/api/students.md`, `docs/api/guardians.md`, `docs/database/student-guardian-profiles.md`, `docs/design/student-guardian-profiles.md`, báo cáo này, README, DAILY-REVIEW, kế hoạch và ảnh. |

API gồm capabilities/classes; danh sách/chi tiết và ghi `/api/students`, `/api/guardians`; hồ sơ `/me`, thống kê, danh sách con em và quan hệ `/api/students/{id}/guardians`. Xem [API học sinh](../api/students.md) và [API phụ huynh](../api/guardians.md) để biết quyền và hợp đồng.

## Dữ liệu demo phát triển

| Dữ liệu | Tổng số local |
|---|---:|
| Năm học / học kỳ | 2 / 4 |
| Môn / phòng | 10 / 7 |
| Giáo viên / lớp | 6 / 3 |
| Học sinh / phụ huynh | 15 / 9 |
| Quan hệ phụ huynh–học sinh / xếp lớp | 16 / 13 |

Trong 15 học sinh có 13 đang học, 1 bảo lưu, 1 chuyển trường. PH001 có hai con liên kết; HS001 có hai người liên hệ. Giữ `demo.subject` → GV001, `demo.homeroom` → GV002, `demo.teacher` → GV003, `demo.student` → HS001 và `demo.guardian` → PH001; PH001 là cha HS001. Ban Giám hiệu và Giáo vụ dùng dữ liệu chung theo quyền. Không tạo tài khoản đăng nhập mới hay gửi OTP.

Seed Ngày 10 thêm 9 học sinh, 6 phụ huynh, 7 xếp lớp, 13 quan hệ. Chạy lần hai không thêm bản ghi; kiểm thử giữ email đã sửa, địa chỉ bị xóa, quan hệ kết thúc/xóa và bỏ liên hệ chính PASS trên DB test. Đối chiếu bảng tài khoản, role, OAuth và bảo mật trước/sau seed local không đổi. Xem [dữ liệu demo](../database/demo-data.md).

## Môi trường và kiểm thử

Windows, Node 24.14.1, npm 11.11.0, PHP 8.2.12, MariaDB 10.4.32; XAMPP 3306, PHP API 8000, Vite 5173. Cách chạy tại [README](../../README.md); chỉ seed trên DB phát triển đã xác nhận.

| Hạng mục | Kết quả thực tế | Trạng thái |
|---|---|---|
| Migration và seed | 010 verified trên dev/test; seed hai lần không trùng, giữ dữ liệu đã sửa và bảo mật. | PASS |
| Backend profiles | 56/56 HTTP trên DB test: CRUD, IDOR, CSRF, phạm vi, quan hệ hết hạn/tương lai/vô hiệu, lịch sử, ngừng phân công và quyền GVCN; fixture đã dọn. | PASS |
| UI bảy tài khoản demo | 46 kiểm tra read-only, gồm sĩ số lớp chủ nhiệm đối chiếu API và liên kết lọc lớp; ảnh dữ liệu hư cấu. | PASS |
| UI tạo/sửa/liên kết trên DB test | 10 kiểm tra, dữ liệu test được dọn. | PASS |
| Auth / Google / OTP backend | 173 / 45 / 43, fixture cách ly. | PASS |
| UI Google / OTP | 18 / 26, fixture mô phỏng. | PASS |
| Backend giáo viên / danh mục | 38 / 49 kiểm tra, DB test. | PASS |
| Migration Ngày 2 | Sau khi cập nhật 010 vào DB test cũ: 17 assertion PASS; lần đầu thiếu migration đã xử lý. | PASS |
| PHP lint / build / health | PHP lint 39 tệp, build thành công; API và DB trực tiếp/qua Vite HTTP 200. | PASS |
| UI Dashboard Ngày 7 / giáo viên Ngày 9 | 55 / 46 kiểm tra; thêm 10 kiểm tra CRUD giáo viên, ảnh hồi quy lưu tạm. | PASS |
| Danh mục Ngày 8 | UI với API thật PASS; 91 assertion quyền với 7 tài khoản. | PASS |
| Ảnh | 14 ảnh trong [giao-dien/](day-10/giao-dien/), không chứa mật khẩu/OTP/bí mật. | PASS |

## Giới hạn và Ngày 11

- Dữ liệu demo là hư cấu, không phải hồ sơ chính thức. Avatar dùng URL HTTP/HTTPS, chưa hỗ trợ upload.
- Không xây dựng hồ sơ sức khỏe, hoàn cảnh riêng, điểm, lịch, chuyên cần hoặc chức năng xếp/chuyển lớp; các phần này vẫn đang phát triển.
- Ngày 11 theo kế hoạch: **quản lý lớp, xếp lớp và phân công giáo viên**; cần đối chiếu kết quả Ngày 10 trước khi tiếp tục.
