# Google OpenID Connect — Ngày 5

**Chính sách cập nhật trong nghiệm thu Ngày 6:** Google chỉ xác minh yếu tố đầu tiên. Nếu tài khoản đã bật Email OTP, callback chuyển sang /login/otp và chưa cấp phiên đầy đủ; mã đúng mới hoàn tất đăng nhập. Nếu gửi OTP thất bại, đăng nhập thất bại. Đã kiểm thử bằng fixture; Google kết hợp OTP thật chưa được nghiệm thu.

**Cập nhật Ngày 6:** `demo.student` đã có một danh tính Google liên kết trong cơ sở dữ liệu; nghiệm thu đăng nhập lại bằng Google thật còn chờ. Để liên kết, đăng nhập bằng tài khoản trường rồi xác thực lại trong mục Google, không phải chỉ thêm Gmail vào danh sách người dùng thử của Google Cloud.

## Cấu hình local

Mở `backend/config/google.local.php` bằng VS Code, nhập Client ID và Client Secret đã tạo, không gửi bí mật qua chat/commit. Tệp đã được gitignore bảo vệ và không ghi đè khi có sẵn. Biến môi trường THPT_GOOGLE_CLIENT_ID, THPT_GOOGLE_CLIENT_SECRET, THPT_GOOGLE_REDIRECT_URI, THPT_APP_ORIGIN có ưu tiên hơn file; đổi environment cần khởi động lại PHP.

Web application: Authorized JavaScript origin `http://127.0.0.1:5173`; Authorized redirect URI `http://127.0.0.1:5173/api/auth/google/callback`; app_origin `http://127.0.0.1:5173`. URI phải khớp chính xác host/port/scheme/path; không đổi 127.0.0.1 thành localhost. Vite chuyển /api về PHP 8000, cookie Session path /api được giữ. Provider configured=true chỉ xác nhận cấu hình cục bộ hợp lệ về hình thức, không chứng minh Google chấp nhận credentials.

Trong Google Auth Platform → Audience, nếu External và trạng thái Testing, thêm Gmail của bạn vào Test users, lưu, sau đó đăng nhập với chính Gmail đó. Kiểm tra chính sách tổ chức nếu Google từ chối.

## Cài đặt

Backend PHP 8.2 cần curl, openssl, PDO MySQL và Composer. Chạy `composer.bat install --no-interaction` rồi `& 'C:\xampp1\php\php.exe' database/migrate.php` trong backend. firebase/php-jwt 7.3.0 được khóa trong composer.lock; vendor bị Git bỏ qua. cURL phải xác minh SSL peer/host; đã thử PHP cURL tới Google JWKS thành công trên XAMPP này. Nếu lỗi CA, cập nhật CA bundle đáng tin cậy, không tắt SSL verification.

## API

Cùng envelope status/message/data như Ngày 3. Các POST dùng cookie Session và X-CSRF-Token từ GET /api/auth/csrf.

| Phương thức / đường dẫn | Hành vi |
|---|---|
| GET /api/auth/providers | 200 data.google.configured boolean |
| GET /api/auth/google/status | Session bắt buộc; data.linked boolean và data.email của chính user; 401 nếu mất phiên |
| POST /api/auth/google/start | CSRF; 200 data.authorization_url; 503 thiếu cấu hình; 409 nếu đang đăng nhập |
| POST /api/auth/google/link | Session + CSRF + JSON password; re-auth, rate limit; 200 data.authorization_url; 401 data.code=GOOGLE_REAUTH_FAILED khi sai password; 401 không code khi phiên mất; 422 thiếu password, 429 rate limit, 503 chưa cấu hình |
| GET /api/auth/google/callback | Google gọi qua Vite; redirect 303 cố định về frontend, không trả token |

Link thành công về /dashboard?google=linked; login thành công về /dashboard?google=login. Lỗi link về /dashboard?google=invalid_state, denied, already_linked hoặc unavailable; lỗi login về /login?google=invalid_state, denied, unavailable, not_linked hoặc inactive. Mất phiên link về /login?google=reauth_required. Frontend phải xác minh lại /api/auth/me sau callback; query không chứng minh đã đăng nhập.

## Bảo mật và lưu trữ

- state/nonce ngẫu nhiên và PKCE S256, thời hạn 10 phút, dùng một lần; POST start/link bắt buộc CSRF. Link yêu cầu mật khẩu hiện tại và áp dụng lại login throttle Ngày 3, regenerate session, đọc role/tài khoản lại từ DB.
- Chỉ request HTTPS endpoint Google cố định; cURL xác minh certificate và hostname, không follow redirects. Firebase JWT kiểm chữ ký RS256 theo Google JWKS và thời gian; backend kiểm issuer, audience, exp, iat, nonce, azp nếu có, sub, email/email_verified.
- auth_identities UNIQUE(provider, provider_subject), UNIQUE(user_id, provider), FK user RESTRICT. Subject dùng ascii_bin để tránh gộp hoa/thường; link trong transaction và unique constraint chống đua đồng thời. Không tự tạo user/role, không tự liên kết qua email.
- Không lưu access_token, refresh_token hoặc id_token. Login tra Google sub đã link và user.is_active, regenerate Session; quyền luôn từ role DB. Callback link kiểm tra user session vẫn là người đã xác thực lại.
- Session sai/đã hết hạn, state sai hoặc lặp lại đều không tạo phiên. Nếu người dùng nhấn nút Google khi đang đăng nhập, API trả 409; thao tác liên kết dùng API link.
- Lỗi mạng/Google/token được trả về mã chung, không phơi secret, DSN, stack trace hoặc JWT. Email Google chỉ được trả cho user tương ứng.

## Khắc phục

- redirect_uri_mismatch: đối chiếu nguyên chuỗi redirect URI trong Google Cloud và config, dùng đúng origin 5173.
- invalid_client: kiểm tra Client ID và Client Secret của cùng OAuth Web client, không in/gửi secret.
- access_denied: người dùng hủy hoặc Google từ chối; kiểm tra Test users và Audience.
- unavailable: lỗi cấu hình/kết nối TLS/token/Google; kiểm tra riêng CA bundle và mạng.
- token_not_yet_valid: Google đã trả mã có chữ ký hợp lệ nhưng thời điểm phát hành hoặc bắt đầu hiệu lực nằm trong tương lai theo đồng hồ máy chạy PHP. Trên XAMPP local, đồng bộ giờ Windows trong **Settings → Time & Language → Date & time → Sync now**, rồi bắt đầu lại luồng đăng nhập. Không nới kiểm tra thời gian JWT và không cần đổi Client Secret chỉ vì lỗi này.
- not_linked: đăng nhập tài khoản trường, mở liên kết Google và re-auth; không tự ghép theo email.
- already_linked: danh tính Google thuộc user khác hoặc user đã có Google khác; không tự ghi đè.

## Kiểm thử fixture và thực tế

**Kiểm tra 16/12/2026:** Chrome/Edge đi được đến màn hình đăng nhập Google. PHP XAMPP tải và đọc được hai khóa RS256 từ Google qua HTTPS. Google NTP đo đồng hồ Windows chậm khoảng 1.096,5 giây và dịch vụ Windows Time đang dừng. Fixture tái hiện việc từ chối token hợp lệ có thời điểm phát hành ở tương lai; 46 kiểm tra Google backend và 20 kiểm tra giao diện đạt. Callback thành công với Gmail thật chưa xác nhận; cần đồng bộ giờ hệ thống rồi đăng nhập lại.

Kiểm thử Google sử dụng schema tạm và fixture RSA/Google giả do `tests/auth-per-run.php` quản lý. Kiểm tra JWT RS256, issuer/audience/expiry/nonce/email, state/PKCE/replay, CSRF, từ chối truy cập, liên kết trùng và re-auth. Đây không phải kiểm thử Google thực.

Chạy trong `backend/` với `APP_ENV=test`: `php tests/test-db-run.php run -- php tests/auth-per-run.php`. Runner tạo schema, cổng, phiên và fixture giả lập riêng, rồi tự dọn; không dùng thông tin Google thật.

**Lần kiểm tra v2:** Cấu hình local đã có đủ, providers trên PHP (8000) và Vite (5173) đều trả true. Start và link trả 200 và đi được tới Google. Chưa có callback thành công từ Gmail cá nhân. Đăng nhập demo.student bằng mật khẩu trường, liên kết Gmail qua xác thực lại, đăng xuất rồi dùng Google đăng nhập và xác minh /me đúng STUDENT.

Backend tìm cấu hình theo đường dẫn lớp PHP, không phụ thuộc working directory: nạp google.local.php nếu có, nếu không dùng google.example.php. Từng biến môi trường đã định nghĩa (kể cả chuỗi rỗng) ghi đè khóa tương ứng. Trên CLI máy này không có bốn override; file local hợp lệ và gitignored. API chạy bằng PHP XAMPP 8.2.12, router public/index.php. Không cần điền lại.

Nếu callback/token endpoint trả invalid_client hoặc redirect_uri_mismatch, ứng dụng hiển thị thông báo VI/EN. Nếu lỗi xảy ra ngay trên màn hình cấp quyền của Google, không có callback để ứng dụng hiển thị: đối chiếu Web client và redirect URI trong Cloud Console. State sai/hết hạn, token không hợp lệ và lỗi mạng có trạng thái riêng, không xuất phản hồi thô. Sau bổ sung hai trường hợp lỗi cấu hình, bộ kiểm thử backend đạt 39 phép kiểm. [Kết quả Google thật](../progress/day-05/google-live-v2.txt).

Nguồn: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).
