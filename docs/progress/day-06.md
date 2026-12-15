# Ngày 06/30 — Email OTP, SMTP và bảo mật tài khoản

## Cập nhật nghiệm thu SMTP

- Nghiệm thu bổ sung Ngày 8: người dùng cho biết đã vào Dashboard bằng mã được gửi lại. Dữ liệu challenge ghi nhận lượt gửi lại, mã trước bị hủy và mã mới đã dùng; kiểm tra phiên 2FA gọi `/api/auth/me` trả HTTP 200, đúng tài khoản thử và role STUDENT. **PASS gửi lại OTP qua Gmail thật.** Cùng với bằng chứng Google + OTP thật và khôi phục mật khẩu đã ghi, các điều kiện nghiệm thu thực tế còn thiếu đã đạt. Không ghi OTP, email riêng hay session ID.

Các dòng bên dưới là lịch sử tại thời điểm kiểm tra trước; trạng thái “chờ/chưa kiểm tra” ở đó được thay thế bởi kết quả nghiệm thu bổ sung phía trên.

- 15/12/2026, nghiệm thu bổ sung: người dùng xác nhận đăng nhập Google và OTP thành công; kiểm tra phiên xác thực ghi nhận phương thức Google + OTP và gọi `/api/auth/me` trong phiên đó trả HTTP 200, đúng tài khoản thử và role STUDENT. **PASS Google kết hợp OTP thật.** Không lưu OTP hay session ID. Gửi lại OTP thật vẫn chờ kiểm tra riêng.

- 15/12/2026: Nghiệm thu Google thật bằng tài khoản đã liên kết `demo.student`; callback quay về dashboard, `/api/auth/me` trả HTTP 200 và role STUDENT. **PASS Google thật khi OTP chưa bật.** Tài khoản thử riêng có bật OTP và đã liên kết Google; nghiệm thu Google + OTP chờ giới hạn 3 lượt gửi/15 phút.

- 15/12/2026: Người dùng xác nhận đăng nhập bằng **mật khẩu mới và OTP** thành công. Từ dashboard thực, `GET /api/auth/me` trả HTTP 200, đúng tài khoản thử và role STUDENT. Mật khẩu ban đầu bị từ chối HTTP 401 sau khôi phục: **PASS khôi phục và đăng nhập lại**. Gửi lại OTP thật và Google + OTP thật vẫn cần kiểm tra riêng.

- Nghiệm thu mới: đã gửi **một thư kiểm tra** tới địa chỉ username SMTP được người dùng xác nhận. Máy chủ SMTP chấp nhận và người dùng xác nhận đã nhận thư: **PASS gửi và nhận thư kiểm tra thật**. Không ghi địa chỉ hoặc nội dung bí mật vào báo cáo.
- Tài khoản học sinh riêng đã được tạo để kiểm thử email xác minh, 2FA và khôi phục; đã ghi nhận dùng mã thật nhưng chưa xác nhận đầy đủ qua phiên giao diện. Bản ghi liên kết Google chưa đủ chứng minh đăng nhập Google thật.
- Sửa lỗ hổng Google OAuth bỏ qua Email OTP: nếu tài khoản bật OTP thì callback phải chờ OTP trước khi cấp phiên. Kiểm thử Google Backend **45 PASS bằng fixture**, gồm OTP sai/đúng/dùng lại và lỗi gửi; Google + OTP thật **CHƯA KIỂM TRA**.
- Nghiệm thu với tài khoản phát triển riêng và SMTP thật: đã quan sát email được xác minh, 2FA bật, challenge khôi phục và challenge đăng nhập đã được dùng; challenge đăng nhập ghi nhận một lần nhập sai trước khi được dùng thành công. Băm mật khẩu không còn khớp mật khẩu ban đầu. Đang chờ xác nhận dashboard /me, kiểm tra gửi lại mã và Google thật; các thông tin này không thay thế xác nhận giao diện.
- Đã đối chiếu email xác minh đúng địa chỉ SMTP đã được người dùng chấp thuận. Đăng nhập qua API bằng mật khẩu ban đầu sau khôi phục trả **HTTP 401**. Tài khoản thử giữ nguyên để tiếp tục nghiệm thu; tệp mật khẩu ban đầu không còn là mật khẩu hiện tại.
- Giới hạn 3 lần gửi/15 phút đã được thực thi; gửi lại OTP thật phải chờ cửa sổ giới hạn. Không thay đổi dữ liệu giới hạn hoặc vô hiệu bảo mật để thử.

- Theo yêu cầu mới, đã tạo lại `otp_key` bằng 32 byte ngẫu nhiên an toàn, lưu cố định trong cấu hình local và kiểm tra các giá trị SMTP khác được giữ nguyên. Các challenge OTP phát hành trước khi đổi khóa không còn xác minh được.
- Kiểm tra kết nối TLS và xác thực SMTP: **PASS**. Kiểm tra Git bỏ qua cấu hình local: **PASS**. PHP lint 27 tệp, frontend build, health trực tiếp và qua proxy: **PASS**. Chạy lại 43 kiểm tra HTTP bằng DB/hộp thư mô phỏng: **PASS**, dữ liệu thử được dọn.
- Gửi và tiêu thụ mã xác minh email, đăng nhập và khôi phục thật đã được ghi nhận trong cơ sở dữ liệu; **CHƯA HOÀN TẤT** nghiệm thu phiên đăng nhập, gửi lại và khôi phục qua giao diện. Không đồng nhất SMTP nhận kết nối với thư đến hộp nhận.
- Giới hạn gửi 3 thư trong 15 phút áp dụng chung theo tài khoản và IP. Khi nghiệm thu thật, xác minh email, đăng nhập, gửi lại và khôi phục có thể phải chờ hết cửa sổ giới hạn; không sửa dữ liệu để giả lập kết quả thật.

**Ngày 14–15/12/2026. Trạng thái: HOÀN THÀNH sau nghiệm thu bổ sung Ngày 8.** SMTP thật, 2FA, khôi phục mật khẩu, Google + OTP và gửi lại mã thật đã được xác minh như cập nhật phía trên.

## Kết quả

| Hạng mục | Kết quả | Trạng thái |
|---|---|---|
| PHPMailer và cấu hình | Composer cài PHPMailer 7.5.0; PHP XAMPP 8.2.12 và OpenSSL. File cấu hình local được Git bỏ qua. Kiểm tra kết nối và xác thực SMTP thành công. | PASS |
| Gửi và nhận email thật | Thư thử được SMTP chấp nhận; người dùng xác nhận đã nhận. | PASS |
| OTP thật | Email đã xác minh, mã khôi phục và đăng nhập đã được dùng; dashboard sau OTP trả /me 200 đúng tài khoản thử, role STUDENT. Gửi lại OTP chưa xác minh. | PASS đăng nhập; CHƯA KIỂM TRA gửi lại |
| Đăng nhập, OTP, bảo mật và đặt lại mật khẩu | 43 phép kiểm với cơ sở dữ liệu riêng và mailer giả: xác minh email, bật/tắt OTP, đăng nhập chưa và đã bật OTP, sai/hết hạn/dùng lại mã, giới hạn 5 lần sai, gửi lại và 3 lần/15 phút, hủy, lỗi gửi, khôi phục, từ chối mật khẩu cũ và thu hồi phiên. | PASS (mô phỏng) |
| Màn hình và đa ngôn ngữ | 26 phép kiểm UI mô phỏng; bảo mật, OTP, khôi phục, VI/EN, desktop/mobile. [Ảnh minh chứng](day-06/giao-dien/) che nội dung nhạy cảm. | PASS (mô phỏng) |
| Tài khoản và phiên thật | 7 tài khoản demo đăng nhập, vai trò, refresh và đăng xuất; giáo viên kiêm nhiệm đủ hai vai trò. | PASS |
| Hồi quy Google và phân quyền | Backend Ngày 3: 173 assertion; Google backend 45, Google UI 18 phép kiểm mô phỏng. Google thật với demo.student đã vào dashboard, /me 200 và role STUDENT; Google + OTP thật đang chờ nghiệm thu. | PASS mô phỏng và Google không OTP; Google + OTP CHƯA KIỂM TRA |
| Kỹ thuật | 27 file PHP lint; frontend build; health và providers trực tiếp/qua proxy. | PASS |

## Công việc và tệp chính

- Cài `backend/composer.json`, `composer.lock`; `config/mail.example.php`, `bin/setup-mail.php`, `bin/check-mail.php`, `src/Modules/Auth/EmailService.php`: SMTP STARTTLS/SMTPS với PHPMailer, kết nối có timeout. Giữ khóa HMAC và mật khẩu trong cấu hình local.
- Migration `backend/database/migrations/007_security_otp.sql` đã chạy trên DB dự án và DB kiểm thử, bổ sung bảng `user_security_settings` và `auth_otp_challenges`; runner `backend/database/migrate.php` được cập nhật. Tài khoản cũ mặc định chưa bật OTP.
- `backend/src/Modules/Auth/{Otp,AccountSecurity,AuthService,Session,GoogleOAuth}.php`, `backend/src/Http/Middleware/Authenticate.php`, `backend/routes/{auth,security}.php`, `backend/public/index.php`: challenge gắn phiên/mục đích, HMAC, transaction, giới hạn, xác thực lại và thu hồi phiên theo version.
- `frontend/src/features/auth/{OtpPage,EmailOtpForm,RecoveryPage,SecurityPanel,DashboardPage,AuthProvider,LoginForm,GoogleAccountPanel}.jsx`, router, API client, CSS và bản dịch VI/EN: luồng đăng nhập, bảo mật, xác minh và đặt mật khẩu mới.
- Test `backend/tests/day-06-{router,fixture}.php`, `backend/tests/day-06-http.cjs`, kiểm thử UI và Google hồi quy; kết quả [HTTP](day-06-http-tests.txt), [UI](day-06/ui-test.txt), [demo](day-06/demo-accounts.txt), [Google UI](day-06/google-ui-regression.txt). Fixture được dọn sau test.

## API

POST `/api/auth/login`; GET `/api/auth/otp/status`; POST `/api/auth/otp/{verify,resend,cancel}`; GET `/api/auth/security`; POST `/api/auth/security/email/{start,verify}`, `/api/auth/security/email-otp/{enable,disable}`, `/api/auth/security/{verify,resend,cancel}`; POST `/api/auth/recovery/{start,verify,reset}`. Hợp đồng, giới hạn và hướng dẫn chạy: [Email OTP](../api/email-otp.md), [Bảo mật tài khoản](../api/account-security.md).

## Chạy và việc còn lại

Bật MySQL XAMPP, từ backend chạy `composer.bat install`, `& 'C:\xampp1\php\php.exe' database/migrate.php`, sau đó `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`. Từ frontend chạy `npm.cmd install` rồi `npm.cmd run dev`; mở http://127.0.0.1:5173/login. Xem README để biết đầy đủ các bước.

SMTP và nhận thư thử đã xác minh. Còn cần xác minh email, bật OTP, đăng xuất, nhận mã và đăng nhập lại, thử khôi phục mật khẩu trên tài khoản thử. Cần nghiệm thu riêng Google thật sau liên kết. Chỉ chuyển Ngày 7 sau khi các bước thực tế đạt và cập nhật lại kết quả.
