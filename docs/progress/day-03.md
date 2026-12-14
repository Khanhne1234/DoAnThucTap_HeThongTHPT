# Báo cáo Ngày 03/30 — Đăng nhập và phân quyền

**Ngày thực hiện:** 14/12/2026, khoảng 18:12–18:25, Asia/Bangkok (UTC+7).
**Trạng thái: HOÀN THÀNH trong phạm vi Ngày 3.**

## 1. Kế thừa và công việc đã thực hiện

Đã đọc DAILY-REVIEW.md, README, báo cáo Ngày 2, ERD, từ điển dữ liệu, ma trận quyền và mã PHP/React hiện có. Dùng lại thpt_management, Connection PDO và migration 001–004, không sửa migration đã phát hành. Giữ nguyên báo cáo/ảnh Ngày 1–2. Không reset database, không đổi tài khoản XAMPP.

- Xác thực username/password bằng PDO prepared statements, password_verify; seed bằng password_hash.
- Session cookie HttpOnly, SameSite=Lax, Path=/api; strict mode và chỉ dùng cookie; regenerate ID sau login, CSRF cũ bị hủy.
- Timeout server sau 1800 giây không hoạt động. Xóa session/cookie khi logout.
- CSRF trên POST login/logout, JSON UTF-8 và mã lỗi phù hợp; không đưa mật khẩu/hash/session ID vào JSON.
- Giới hạn lỗi đăng nhập trong MariaDB qua migration 005: cửa sổ 15 phút, 5 lỗi/tài khoản, 30 lỗi/IP; lock theo bucket trong transaction. Session mới/username viết hoa không vượt qua giới hạn tài khoản.
- Authenticate đọc lại users.is_active và roles từ DB mỗi yêu cầu bảo vệ; Authorize kiểm tra role và hồ sơ/phân công thực tế.
- Tạo CLI seed phát triển 7 tài khoản có mật khẩu ngẫu nhiên; chạy lại giữ tài khoản/password/role đã có.
- React Router, Auth Provider khôi phục qua /me, Login có hiện/ẩn mật khẩu/loading/error, protected /dashboard và logout; chuyển trang kỹ thuật cũ sang /health.
- Bổ sung endpoint probe quyền để xác minh middleware qua HTTP. Không có API sửa hồ sơ/nhập điểm/dashboard nghiệp vụ ở Ngày 3.

## 2. Tệp đã tạo hoặc sửa

| Đường dẫn tương đối | Mục đích |
|---|---|
| backend/config/auth.php | Cookie, timeout, session path, giới hạn đăng nhập |
| backend/database/migrations/005_login_limits.sql | Bảng đếm lỗi persistent, thêm vào 15 bảng cũ |
| backend/database/migrate.php | Áp dụng/xác minh thêm migration 005, vẫn kiểm tra drift |
| backend/database/seed-dev-users.php | CLI tạo demo, lưu bí mật local, idempotent |
| backend/src/Modules/Auth/Session.php | Khởi tạo/hết hạn/đổi ID/CSRF/logout |
| backend/src/Modules/Auth/AuthService.php | Login, password_verify, throttle và user/roles allowlist |
| backend/src/Http/HttpException.php | Lỗi HTTP có chủ đích |
| backend/src/Http/Middleware/Authenticate.php | Kiểm tra phiên/tài khoản và nạp lại role |
| backend/src/Http/Middleware/Authorize.php | Kiểm tra chức năng và phạm vi hồ sơ/phân công |
| backend/routes/auth.php | Đăng ký API auth và probe quyền |
| backend/public/index.php | Autoload, ghép route auth, dữ liệu JSON và lỗi an toàn |
| backend/tests/day-03.php | Fixture HTTP trên DB test riêng, dọn dữ liệu sau thử |
| frontend/package.json, frontend/package-lock.json | React Router DOM 7.18.7 |
| frontend/src/api/auth.js | Gọi API với cookie, CSRF, timeout và lỗi |
| frontend/src/features/auth/AuthProvider.jsx | User/session/loading/error/login/logout |
| frontend/src/features/auth/LoginPage.jsx | Biểu mẫu đăng nhập responsive |
| frontend/src/features/auth/DashboardPage.jsx | Xác nhận tên, đủ role và logout |
| frontend/src/components/ProtectedRoute.jsx | Chặn route chưa đăng nhập |
| frontend/src/components/HealthPage.jsx | Giữ nguyên trang kỹ thuật Ngày 1 |
| frontend/src/app/App.jsx | Router /login, /dashboard, /health |
| frontend/src/styles/global.css | CSS biểu mẫu, focus, màu và mobile |
| frontend/tests/day-03-ui.cjs | Kiểm thử Edge/Playwright, ảnh không có bí mật |
| README.md | Cách seed/chạy/test trong các terminal độc lập |
| docs/api/auth.md | Hợp đồng API, session/CSRF/throttle và phạm vi middleware |
| docs/database/{erd.md,data-dictionary.md,migrations.md} | Bổ sung login_limits, cập nhật runner |
| docs/use-cases/access-matrix.md | Phân biệt quyền đã kiểm tra với module chưa triển khai |
| docs/progress/day-03.md, DAILY-REVIEW.md | Báo cáo lịch sử và tổng kết mới nhất |
| docs/progress/day-03/* | Ảnh desktop/mobile/vai trò và kết quả test không bí mật |

**Tệp local không đưa lên Git:** backend/storage/private/dev-users.local.json, session files, dev seed lock. .gitignore hiện có đã bảo vệ chúng; đã kiểm tra git check-ignore. Không lưu mật khẩu trong mã, báo cáo hoặc ảnh.

## 3. API đã xây dựng

| Method | Endpoint | Kết quả |
|---|---|---|
| GET | /api/auth/csrf | Token CSRF gắn với session |
| POST | /api/auth/login | User và roles sau xác thực, đổi ID |
| GET | /api/auth/me | User và roles hiện hành từ DB |
| POST | /api/auth/logout | Hủy phiên và cookie |
| GET | /api/auth/access | Probe quyền: approve_grades, read_student, manage_student, teaching_assignment |

Probe chỉ trả allowed=true khi hợp lệ, 403 khi không đủ quyền; không trả hồ sơ hay ghi điểm. Khi xây module thật phải gọi middleware tại endpoint thật và thêm kiểm tra trạng thái/audit/transaction nghiệp vụ. Không dùng kết quả probe lưu ở frontend như bằng chứng quyền.

## 4. Tài khoản demo và thông tin local

| Username | Role code |
|---|---|
| demo.management | MANAGEMENT |
| demo.academic | ACADEMIC_AFFAIRS |
| demo.subject | SUBJECT_TEACHER |
| demo.homeroom | HOMEROOM_TEACHER |
| demo.student | STUDENT |
| demo.guardian | GUARDIAN |
| demo.teacher | SUBJECT_TEACHER + HOMEROOM_TEACHER |

Mở tệp **D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend\storage\private\dev-users.local.json** trên máy để lấy mật khẩu. Không gửi tệp này cùng báo cáo. Các demo chỉ phục vụ login/xác nhận role, chưa được gắn hồ sơ/lớp/phân công thật; test phạm vi dùng fixture riêng. user.name lấy từ hồ sơ nếu có, nếu chưa có thì dùng username.

Seed không reset password, không khôi phục role đã bị thu hồi. Nếu có user trước nhưng mất tệp private, không thể suy ra mật khẩu cũ; cần khôi phục tệp hoặc luồng reset có chủ đích trong giai đoạn sau.

## 5. Môi trường và dữ liệu

Windows; Node.js 24.14.1, npm 11.11.0, PHP XAMPP 8.2.12 (C:\xampp1\php\php.exe), PDO MySQL, MariaDB 10.4.32; React 19.3.1, Vite 8.4.3, Bootstrap 5.3.9, React Router DOM 7.18.7.

- CSDL phát triển thpt_management có **16 bảng**: 15 bảng Ngày 2 + login_limits; 7 demo và 6 role code.
- Schema test riêng thpt_day03_test, API test 18003, session path private/test-sessions. Fixture commit tạm để API HTTP đọc được, sau đó xóa đúng các PK fixture theo thứ tự phụ thuộc. Không dùng transaction rollback cho toàn HTTP fixture vì đó là kết nối khác.
- Sau kiểm thử, users trong DB test có 0 dòng; test sessions/bucket đã dọn, API test đã dừng. DB test giữ schema và sáu role để có thể chạy lại; không DROP database.
- API chính 8000, Vite 5173 và MariaDB 3306 vẫn chạy.

## 6. Bảng kiểm thử thực tế

**HTTP test: 173 assertion PASS**, gồm assertion nội dung an toàn/token/response cho từng yêu cầu, không có nghĩa 173 kịch bản nghiệp vụ riêng biệt. **Hồi quy Ngày 2: 17 assertion PASS.** UI test có 19 dòng PASS, bao gồm kiểm tra cho cả 7 demo.

| Lệnh/thao tác | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|
| php database/migrate.php | Thêm bảng, 001–004 không thay đổi | 16 bảng xác minh, login_limits tạo thành công | PASS |
| seed-dev-users.php và chạy lại | 7 demo, mật khẩu ngẫu nhiên, không reset | Đủ role DB, file credential hash không đổi sau rerun | PASS |
| git check-ignore private credentials/sessions | Không đưa bí mật vào Git | Hai đường dẫn được bỏ qua | PASS |
| HTTP test login 6 role + MULTI | 200, số role 1 hoặc 2 | 7/7 đúng | PASS |
| Edge UI login cả 7 demo thật | Chuyển /dashboard, đúng số role | 7/7, demo.teacher có đầy đủ hai tên vai trò | PASS |
| Sai username/password và user bị vô hiệu hóa | 401 chung, không tiết lộ lý do cụ thể | Đúng 401 | PASS |
| Thiếu dữ liệu login | 422 | Đúng 422 | PASS |
| Thiếu/sai CSRF và token cũ sau login | 403 | Đúng 403 cho các ca | PASS |
| Đổi session ID sau login | ID mới, không trả trong JSON | 7 lần đổi ID, response không lộ hash/ID | PASS |
| 5 lần sai trên 5 session mới, lượt 6 dùng tên viết hoa | 401 cho 5 lần đầu, sau đó 429 | Đúng; session mới không reset giới hạn | PASS |
| Chưa đăng nhập gọi me/access | 401 | Đúng 401 | PASS |
| STUDENT gọi quyền MANAGEMENT | 403 | Đúng 403; MANAGEMENT được 200 | PASS |
| Học sinh đọc mình/người khác | 200/403 | Đúng phạm vi | PASS |
| Guardian liên kết hợp lệ/không liên kết/hết hạn | 200/403/403 | Đúng cả ba | PASS |
| Chủ nhiệm 10A1, dạy Toán 10A2 | Quản lý hồ sơ 10A1, không 10A2; đúng phân công Toán, không phân công môn/lớp khác | Đúng 200/403 | PASS |
| Thu hồi SUBJECT_TEACHER khi session còn sống | Lượt tiếp theo mất quyền môn, vẫn giữ chủ nhiệm | 403 cho môn, 200 hồ sơ chủ nhiệm; me còn 1 role | PASS |
| Vô hiệu hóa tài khoản sau login | Me không tiếp tục phiên | 401 | PASS |
| Hai người ở hai session riêng | Không dùng chung danh tính | ID người dùng khác nhau | PASS |
| Refresh trình duyệt cả 7 demo | Khôi phục user/role từ /me | Đúng 7/7 | PASS |
| Mô phỏng last_activity cũ 1801 giây trong session test | Hết timeout mặc định 1800 giây | Me trả 401 | PASS |
| Logout rồi me | 200 logout, 401 sau đó | Đúng; UI về /login cho cả 7 demo | PASS |
| Cookie trình duyệt | HttpOnly, SameSite Lax, Path /api | Đúng các cờ, không dùng localStorage | PASS |
| Protected route khi chưa login | Chuyển về /login | Edge xác minh | PASS |
| UI loading/error/hiện-ẩn mật khẩu/mobile | Điều khiển hoạt động, không tràn ngang | Loading disabled, lỗi sai mật khẩu, toggle và viewport 390px đúng | PASS |
| PHP syntax lint toàn backend | Không lỗi | 15/15 tệp hợp lệ | PASS |
| npm.cmd run build | Build thành công | 31 modules, 3.94 giây | PASS |
| php tests/day-02.php trên DB phát triển | Giữ dữ liệu hiện có, 17 PASS | 17 PASS, snapshot không đổi sau rollback/rerun | PASS |
| Health và health/db trực tiếp/qua Vite | 4 phản hồi 200 status ok | Đúng 4/4; UI /health nhận trạng thái DB thật | PASS |
| problems và git diff --check | Không lỗi mã/whitespace | Không lỗi; chỉ thông báo LF/CRLF thông thường | PASS |

Không có ca kiểm thử bắt buộc Ngày 3 còn FAIL hoặc CHƯA KIỂM TRA. Test hết phiên là mô phỏng thời điểm hoạt động cũ trong file session **test riêng**, không chờ thật 30 phút và không thay đổi timeout production. Các luật chồng lấn thời gian, workflow sổ điểm, dữ liệu nhạy cảm và API nghiệp vụ các ngày sau chưa nằm trong phạm vi xác nhận này.

## 7. Hướng dẫn chạy dự án

Bật MySQL trong XAMPP. Từ backend (PowerShell):

~~~powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend
& 'C:\xampp1\php\php.exe' database/migrate.php
& 'C:\xampp1\php\php.exe' database/seed-dev-users.php
& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php
~~~

Terminal khác:

~~~powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\frontend
npm.cmd ci
npm.cmd run dev
~~~

Dùng lại server đã chạy, không mở tiến trình thứ hai trùng cổng. Mở http://127.0.0.1:5173/login; health tại http://127.0.0.1:5173/health. Cách tạo DB test/chạy API test và Edge/Playwright đã ghi trong README; mật khẩu được script UI đọc trực tiếp từ private, không xuất ra công cụ/log.

## 8. Rà soát giao diện và minh chứng

Dùng skill unslop của Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0, làm hướng dẫn rà soát; không sao chép ví dụ giao diện. Login được tạo mới, không có màn hình cũ để so sánh before/after. Định hướng: cổng học vụ điềm tĩnh, rõ ràng, nền sáng và xanh bảng lớp; biểu mẫu là điểm nhấn, đường kẻ sổ học vụ là chi tiết nhận diện.

Chín lớp kiểm tra: spacing theo bước 4px; màu trung tính và một accent; không icon trang trí/emoji; nhãn tiếng Việt ngắn; typography giữ hệ chữ Bootstrap, trọng lượng 400–500 trong Login; layout hai cột chuyển một cột ở mobile; bo góc/focus và disabled rõ; không cần ảnh hero cho biểu mẫu; không hiệu ứng lặp. Không thêm tính năng/claim hoặc hình AI ngoài phạm vi.

Ảnh đã xem lại, không chứa mật khẩu/cookie:
- [Login desktop](day-03/login-desktop.png)
- [Login mobile](day-03/login-mobile.png)
- [Giáo viên hai vai trò](day-03/teacher-roles.png)

Kết quả đã lưu trong day-03/: http-tests.txt, ui-tests.txt, php-lint.txt, day-02-regression.txt, build.txt, schema-verification.txt, health-regression.txt. Dữ liệu nhạy cảm và cookie jar không đưa vào minh chứng.

## 9. Lỗi còn tồn đọng và điều kiện Ngày 4

Không còn lỗi chặn Ngày 3. Authentication/authorization đã kiểm thử ở Backend và frontend. Chưa triển khai dashboard nghiệp vụ, chức năng hồ sơ, sổ điểm, lịch học hoặc quản trị tài khoản; quyền theo trạng thái sổ điểm/audit/transaction vẫn phải gắn vào module thật khi xây dựng.

**Đủ điều kiện bắt đầu Ngày 4:** dùng Auth Provider, API /me và middleware đã có để xây giao diện tổng thể theo vai trò; tiếp tục kiểm tra quyền ở Backend, không chỉ chặn route hoặc ẩn nút. Đọc báo cáo này và ma trận quyền trước khi tiếp tục.
