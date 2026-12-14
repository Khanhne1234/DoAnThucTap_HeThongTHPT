# Báo cáo Ngày 04/30 — Giao diện đăng nhập theo Figma

**Ngày thực hiện:** 14/12/2026, khoảng 18:51–19:08, Asia/Bangkok (UTC+7).
**Trạng thái: HOÀN THÀNH trong phạm vi Ngày 4.**

## 1. Kế thừa và nguồn thiết kế

Đã đọc DAILY-REVIEW.md cũ, README, báo cáo Ngày 3, docs/api/auth.md, ma trận quyền, router/AuthProvider/client và middleware hiện tại. Giữ Backend xác thực Session/CSRF/phân quyền Ngày 3; chưa có Google OAuth hoặc OTP/SMTP Backend để tích hợp. Không thay đổi migration hoặc dữ liệu nghiệp vụ.

Figma chính thức: https://www.figma.com/design/V8U4LO5HeAL5932s9u2DAW?node-id=2-2.

Figma MCP báo không có quyền đọc file. Đã mở được bản xem công khai bằng trình duyệt, xem ba màn hình, mobile và phóng to màn tài khoản. Dùng bố cục/họa tiết của bản xem và đúng thông số chủ dự án cung cấp: Inter, #195F50, #F2F7F4, #FFFFFF, #17342F, #526762, radius 24px, card desktop 478px, button 52px. **Không tuyên bố đã đọc metadata qua MCP hoặc so sánh pixel-perfect.** Nguồn tham chiếu và quyết định được ghi trong [thiết kế](../design/login.md).

## 2. Công việc đã hoàn thành

- /login: màn chọn phương thức, logo/placeholder, tiêu đề Cổng thông tin học sinh, mô tả, Google/tài khoản, ngôn ngữ và footer.
- /login/account: biểu mẫu gọi API thật, hiện/ẩn mật khẩu, loading/error, điều hướng lại phương thức; đăng nhập thành công vẫn đến /dashboard.
- /login/otp: component OTP sẵn cho Ngày 6 nhưng chưa có challenge thật nên khóa nhập/xác minh và hướng dẫn quay lại. Không chặn đăng nhập mật khẩu thật bằng một bước OTP giả.
- EmailOtpForm tái sử dụng: 6 ô số, dán mã, focus/phím điều hướng, email che, countdown, verify/resend callbacks và lỗi. Thử độc lập trong Vite dev, không có mã OTP mặc định trong Backend.
- Google chỉ báo chưa cấu hình khi bấm, không chuyển sang URL giả hoặc tự tạo session. Chưa tích hợp Ngày 5.
- CSS token dùng chung; Inter host trong bundle, lucide cho icon chức năng, Google/cờ giữ màu nhận diện.
- frontend/public/branding/ đã có; không tự tạo logo. Thêm school-logo.png vào đây và refresh sẽ dùng ảnh; khi chưa có ảnh hiển thị placeholder.
- Giữ AuthProvider, ProtectedRoute, API client, dashboard xác nhận vai trò và /health. Chưa làm dashboard/sidebar nghiệp vụ (kế hoạch mới ở Ngày 7).
- Cập nhật kế hoạch 30 ngày đúng nội dung yêu cầu; Ngày 1–3 theo báo cáo, Ngày 4 chốt sau kiểm thử; các ngày sau vẫn CHƯA THỰC HIỆN.

## 3. Tệp đã tạo hoặc sửa

| Đường dẫn tương đối | Mục đích |
|---|---|
| frontend/src/features/auth/AuthLayout.jsx | Shell chung, card giữa, ngôn ngữ và họa tiết |
| frontend/src/features/auth/AuthMethodSelector.jsx | Màn chọn phương thức và trạng thái Google |
| frontend/src/features/auth/LoginForm.jsx | Form dùng login thật của AuthProvider |
| frontend/src/features/auth/EmailOtpForm.jsx | OTP UI/callback contract, không xác thực giả |
| frontend/src/features/auth/SchoolLogo.jsx | PNG thực hoặc placeholder |
| frontend/src/features/auth/AuthFooter.jsx | Footer bản quyền |
| frontend/src/features/auth/LoginPage.jsx | Wrapper chuyển người đã đăng nhập về dashboard |
| frontend/src/app/App.jsx | Route /login, /login/account, /login/otp |
| frontend/src/styles/global.css | Token màu/type/kích thước, responsive/focus/loading |
| frontend/src/main.jsx | Import font Inter local |
| frontend/package.json, frontend/package-lock.json | @fontsource/inter và lucide-react |
| frontend/public/branding/.gitkeep | Giữ thư mục chuẩn bị logo |
| frontend/tests/otp-preview.html, frontend/tests/otp-preview.jsx | Harness chỉ dev cho các trạng thái OTP |
| frontend/tests/day-04-ui.cjs | Kiểm thử real login, navigation, responsive, OTP và ảnh |
| docs/design/login.md, docs/design/figma-reference.png | Nguồn thiết kế và cách thực hiện/giới hạn xác minh |
| docs/ke-hoach-30-ngay.md | Kế hoạch và trạng thái thực tế |
| docs/progress/day-04.md, DAILY-REVIEW.md | Báo cáo lịch sử và mới nhất |
| docs/progress/day-04/giao-dien/*.png | 26 ảnh thực tế |
| docs/progress/day-04/{ui-tests.txt,backend-regression.txt,build.txt,health-regression.txt} | Minh chứng lệnh/kiểm thử |
| README.md | Hướng dẫn URL mới, logo, harness và test Ngày 4 |

Không sửa các báo cáo Ngày 1–3, ảnh Ngày 3 hoặc file zip đã có của người dùng. Đã đối chiếu SHA256 báo cáo Ngày 3 trước/sau, khớp. Không chỉnh password demo, không tạo tài khoản mới cho Ngày 4. Bí mật vẫn chỉ ở tệp private đã được Git bỏ qua.

## 4. Phân biệt UI và Backend

| Phần | Trạng thái |
|---|---|
| Tài khoản/mật khẩu, Session, CSRF, /me, logout | Backend thật Ngày 3 |
| Bảo vệ dashboard, danh sách role, teacher kiêm nhiệm | Dữ liệu thật từ Backend |
| Google button | Trạng thái chưa cấu hình; OAuth thật dự kiến Ngày 5 |
| /login/otp trong ứng dụng | Chưa có challenge/API thật, không cho verify |
| /tests/otp-preview.html và scenario | Fixture UI chỉ Vite dev, không có trong build entry production |
| OTP mã đúng/sai/hết hạn/gửi lại/lỗi email trong ảnh | Minh họa UI có banner rõ, không gọi SMTP hoặc tạo session |
| Logo PNG | Chờ người dùng thêm; placeholder đã chạy, tải PNG khi có đã test bằng response ảnh giả lập |

Fixture UI dùng email example.com và mã thử riêng trong source test; không phải mật khẩu hoặc OTP Backend. Sau verify UI thành công, /api/auth/me vẫn 401.

## 5. Môi trường

Windows, Node.js 24.14.1, npm 11.11.0; PHP XAMPP 8.2.12, MariaDB 10.4.32. Giữ React 19.3.1, Vite 8.4.3, Bootstrap 5.3.9, React Router DOM 7.18.7. Thêm @fontsource/inter 5.3.2 và lucide-react 1.91.0; npm install báo 0 vulnerabilities tại lần cài.

Frontend 5173 → proxy PHP 8000 → DB thpt_management cổng 3306. Backend regression dùng riêng thpt_day03_test, API 18003 và test-sessions. Fixture đã dọn, số user trong DB test = 0; API test đã dừng. Không reset DB phát triển.

## 6. Bảng kiểm thử thực tế

**68 kiểm tra UI PASS**, **173 assertion Backend Ngày 3 PASS**, không có FAIL sau vòng kiểm tra cuối. Assertion Backend có kiểm tra phản hồi/token cho từng request; không gọi chúng là 173 nghiệp vụ riêng.

| Thao tác/lệnh | Mong đợi | Thực tế | Kết quả |
|---|---|---|---|
| Đối chiếu bản xem Figma + token prompt | Bố cục/card/màu/font phù hợp | Đã xem canvas công khai; ảnh tham chiếu lưu, áp dụng token bắt buộc | PASS (đối chiếu trực quan) |
| Figma MCP đọc metadata | Lấy layer/token trực tiếp | Công cụ không có quyền đọc file; dùng trình duyệt thay thế | CHƯA KIỂM TRA qua MCP |
| Kiểm tra computed style trong Edge | Card 478px, radius 24px, Inter, trắng; button 52px | Khớp các giá trị | PASS |
| Logo khi thiếu PNG / có PNG | Placeholder / ảnh tự tải | Test 404 fallback và response PNG giả lập đều đúng | PASS |
| Google button | Hiện chưa cấu hình, không đăng nhập giả | Thông báo đúng, URL giữ /login | PASS |
| Link tài khoản / quay lại phương thức | Điều hướng đúng | /login → /login/account → /login | PASS |
| Hiện/ẩn password | type text/password thay đổi | Đúng cả hai | PASS |
| Sai thông tin đăng nhập | Lỗi API thật hiển thị | Response 401 được trình bày, không chứa bí mật | PASS |
| Loading đăng nhập | Khóa submit chờ response | Nút disabled, ảnh loading đã lưu | PASS |
| Login 7 demo thật | /dashboard, đúng role | 7/7 thành công | PASS |
| Refresh 7 phiên | /me khôi phục đúng user/role | 7/7 đúng | PASS |
| demo.teacher | Hai vai trò cùng lúc | Giáo viên bộ môn + Giáo viên chủ nhiệm | PASS |
| Logout 7 demo | Về /login, /me 401 | Đúng 7/7 | PASS |
| Dashboard chưa login | Không được vào | Redirect /login | PASS |
| Responsive 320/390/768/1280/1920 | Không tràn ngang ở 4 trang/test variant | 20/20 phép đo scrollWidth đạt | PASS |
| /login/otp chưa có challenge | Không cho nhập/verify | Digit inputs và verify disabled | PASS |
| OTP quay lại | Về form tài khoản | /login/account | PASS |
| Mask email | Không hiển thị email nguyên | h***@example.com | PASS (UI) |
| Dán mã, Backspace | Chia đủ 6 ô, quay focus đúng | Đúng | PASS (UI) |
| OTP sai | Hiện mã không đúng | Alert fixture đúng | PASS (UI) |
| OTP thành công UI | Có status nhưng không đăng nhập thật | /me vẫn 401 | PASS (UI) |
| OTP hết hạn | Khóa verify và báo hết hạn | Đúng | PASS (UI) |
| Gửi lại thành công | Reset expiry, bật countdown | Đúng, resend khóa lại | PASS (UI) |
| Gửi email lỗi | Hiện lỗi gửi | Đúng alert fixture | PASS (UI) |
| Countdown | Tự mở gửi lại sau thời hạn | Test đồng hồ trình duyệt, mở sau 4 giây cho fixture 3 giây | PASS (UI) |
| node frontend/tests/day-04-ui.cjs | Toàn bộ yêu cầu UI đạt | TOTAL 68 checks PASS | PASS |
| php backend/tests/day-03.php trên DB test | Giữ auth/role/scope/CSRF/throttle/timeout | TOTAL 173 assertions PASS, cleanup complete | PASS |
| npm.cmd run build | Build production | 2238 modules transformed; 7.27s, CSS 244.72 kB, JS 276.92 kB trước gzip | PASS |
| GET health và health/db trực tiếp/qua proxy | 4 HTTP 200 JSON ok | 4/4 đúng | PASS |
| /health UI | Nhận trạng thái CSDL thật | Đã kết nối cơ sở dữ liệu | PASS |
| Problems và git diff --check | Không lỗi mã/whitespace | Không lỗi | PASS |
| Google OAuth thực | Luồng cấu hình/token Google thật | Chưa triển khai theo kế hoạch Ngày 5 | CHƯA KIỂM TRA — ngoài Ngày 4 |
| SMTP/OTP thực | Gửi/nhận/xác minh server thật | Chưa có Backend, theo kế hoạch Ngày 6 | CHƯA KIỂM TRA — ngoài Ngày 4 |

Các mục CHƯA KIỂM TRA không được trình bày như tích hợp đã chạy. Yêu cầu Google/OTP UI của Ngày 4 đã hoàn tất; không chuyển sang tích hợp Ngày 5 trong lượt này.

## 7. Ảnh và minh chứng

[Thư mục 26 ảnh](day-04/giao-dien/), desktop 1280×800 và mobile 390×844:

- 01: chọn phương thức; 02: Google chưa cấu hình.
- 03: tài khoản trống; 04: lỗi đăng nhập Backend thật; 05: loading.
- 06: xác nhận giáo viên kiêm nhiệm từ Backend.
- 07: OTP ứng dụng chưa có challenge.
- 08–13: OTP minh họa (sẵn sàng, sai, thành công UI không đăng nhập, hết hạn, gửi lại, lỗi email).

Ảnh mật khẩu có nội dung được che, không ghi cookie hoặc thông tin đăng nhập private. Phiên fixture không xuất dữ liệu thật. [Thiết kế](../design/login.md) ghi rõ contract component, responsive và rà soát unslop (Damir Sokolovsky / @heydamir, CC BY 4.0).

Log: ui-tests.txt, backend-regression.txt, build.txt, health-regression.txt trong thư mục Ngày 4. Ảnh tham chiếu Figma không có nghĩa đã truy cập metadata thiết kế.

## 8. Cách chạy

Dùng lại MySQL/XAMPP và hai server đang chạy. Nếu cần mở lại:

~~~powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\backend
& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php
~~~

~~~powershell
cd D:\HeThongQLTHPT\quan-ly-hoc-sinh-thpt\frontend
npm.cmd ci
npm.cmd run dev
~~~

- Chọn phương thức: http://127.0.0.1:5173/login
- Tài khoản: http://127.0.0.1:5173/login/account
- OTP chưa có challenge: http://127.0.0.1:5173/login/otp
- OTP fixture dev: http://127.0.0.1:5173/tests/otp-preview.html?scenario=ready (expired, send-error, cooldown để thử trạng thái khác)
- Health: http://127.0.0.1:5173/health

Mật khẩu demo vẫn trong backend/storage/private/dev-users.local.json, không gửi cùng báo cáo. Test UI hiện tại dùng day-04-ui.cjs; script UI Ngày 3 thuộc bố cục cũ và không chạy lại để tránh ghi đè ảnh lịch sử. Xem README để cài Playwright trong TEMP và chạy backend regression trên DB riêng.

## 9. Tồn đọng và điều kiện bắt đầu Ngày 5

Không có lỗi chặn trong phạm vi Ngày 4. Logo thật chờ chủ dự án thêm theo đúng đường dẫn. MCP chưa đọc được metadata nên chỉ có đối chiếu canvas/thông số đã nêu, không cam kết pixel-perfect.

Đủ điều kiện bắt đầu Ngày 5: form tài khoản và Session/CSRF/phân quyền vẫn hoạt động, giao diện chọn phương thức sẵn sàng để nối URL OAuth thật. Ngày 5 cần cấu hình Google OAuth (client/redirect URL, liên kết tài khoản) và kiểm thử bảo mật/đăng nhập thực; không đưa Google secret vào frontend. OTP/SMTP thực thuộc Ngày 6, không đánh dấu đã hoàn thành vì có UI.

[Kế hoạch 30 ngày](../ke-hoach-30-ngay.md) hiện chỉ đánh dấu Ngày 1–4 HOÀN THÀNH; Ngày 5–30 CHƯA THỰC HIỆN.
