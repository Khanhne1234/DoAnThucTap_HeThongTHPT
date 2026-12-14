# Ngày 05/30 — Đăng nhập THPT Tự Do, giao diện v2

**Nghiệm thu bổ sung 15/12/2026:** Người dùng đã đăng nhập Google thật bằng danh tính liên kết, callback quay về dashboard và /me trả `demo.student` cùng role STUDENT. Đây là kiểm tra Google trên tài khoản chưa bật OTP; xem [Ngày 6](day-06.md) về Google kết hợp OTP.

**Cập nhật 14/12/2026:** Kiểm tra cơ sở dữ liệu cho thấy tài khoản `demo.student` đã liên kết Google. Chưa xác minh được lần đăng xuất và đăng nhập lại bằng Google cùng phản hồi /me; không đánh dấu hoàn thành chỉ dựa trên bản ghi liên kết.

**14/12/2026 · CHƯA HOÀN THÀNH nghiệm thu Gmail cá nhân.** PHP và Vite đều trả `configured=true`. Trình duyệt đã tới màn hình nhập/chọn tài khoản **của Google thật**. Khi kiểm tra, `demo.student` chưa liên kết Gmail. Phiên đăng nhập bằng mật khẩu trường không phải bằng chứng đăng nhập bằng Google.

| Kiểm tra | Kết quả thực tế | Trạng thái |
|---|---|---|
| Nạp cấu hình | XAMPP PHP 8.2.12, nạp được 4 khóa; autoload JWT, cURL và OpenSSL hoạt động; Google JWKS trả 200 qua HTTPS. File local được Git bỏ qua. | PASS |
| API trực tiếp và Vite | HTTP 200 cả cổng 8000/5173 cho providers (true), health và health/db. | PASS |
| Bắt đầu đăng nhập và liên kết thật | Cả hai POST trả 200; đúng Google host, redirect URI, state, nonce và PKCE S256. Cả hai tới Google; đã thấy màn nhập/chọn tài khoản khi đăng nhập. | PASS |
| Chọn Gmail cá nhân → callback liên kết | Chưa có xác nhận của chủ Gmail và chưa có liên kết khi kiểm tra. | CHƯA KIỂM TRA |
| Đăng xuất → Google → dashboard → /me | Chưa thể xác nhận demo.student/STUDENT **bằng Google** trước khi liên kết. | CHƯA KIỂM TRA |
| Tài khoản trường và hồi quy giao diện | 98 kiểm tra UI: 7 tài khoản, 2 vai trò giáo viên, kết quả /me của học sinh, lỗi/loading, hiện mật khẩu, bảo vệ dashboard, refresh/logout, quên mật khẩu, route cũ, OTP và bố cục. | PASS |
| Thiết kế | Đối chiếu ảnh desktop với ảnh mẫu 1440 × 900 trong ZIP. Ảnh trường phủ nền, lớp phủ bên phải 41%, card 480px, logo giữ tỷ lệ. Không tràn ngang ở 320/390/768/1280/1440/1920px. | PASS |
| Tiếng Việt/English | 7 nhóm i18n đạt; đổi ngôn ngữ giữ nguyên form, duy trì sau refresh, đăng xuất, OTP. Callback mô phỏng giữ lựa chọn và dịch đúng lỗi. | PASS |
| Backend và Google mô phỏng | 173 assertion hồi quy; 39 kiểm tra Backend Google; 18 kiểm tra UI với API mô phỏng. Đã dọn fixture trong DB test riêng. | PASS |
| PHP lint, frontend build | 18 tệp PHP ngoài vendor và cấu hình private đạt lint; lint riêng cấu hình Google local thành công. npm.cmd run build đạt. | PASS |

## Thay đổi

- Dùng ảnh và logo thật trong `frontend/public/branding/`. Sửa `AuthLayout.jsx`, `LoginForm.jsx`, `App.jsx`, `EmailOtpForm.jsx`, `global.css`; bỏ màn hình trung gian. `/login/account` chuyển tới `/login`. Quên mật khẩu hướng dẫn liên hệ trường; không có đăng ký công khai hay email giả.
- `LanguageSwitcher.jsx`, `frontend/src/i18n/locales/{vi,en}.json`: chuyển ngôn ngữ bằng chuột hoặc bàn phím, dịch hướng dẫn và lỗi Google; giữ `thpt.language`.
- `backend/src/Modules/Auth/GoogleOAuth.php`, `GoogleSignInButton.jsx`: phân biệt lỗi client/redirect, state, token, người dùng từ chối và lỗi dịch vụ. Không trả lỗi thô, không tự liên kết theo email. Giữ Session, CSRF, OIDC và migration 006 hiện có.
- API: GET `/api/auth/providers`, GET `/api/auth/google/status`, POST `/api/auth/google/start`, POST `/api/auth/google/link`, GET `/api/auth/google/callback`.
- Cập nhật `backend/tests/day-05-google.php`, `frontend/tests/day-04-ui.cjs`, `day-05-i18n.cjs`, `day-05-google-ui.cjs` cho bố cục mới và các mã lỗi.

## Chạy và nghiệm thu

Khởi động theo [README](../../README.md); không cần nhập lại OAuth. Mở [đăng nhập](http://127.0.0.1:5173/login), dùng `demo.student` và mật khẩu trong `backend/storage/private/dev-users.local.json`. Trong phần liên kết Google, xác thực lại mật khẩu trường, chọn Gmail và chấp thuận. Sau khi dashboard xác nhận liên kết, đăng xuất và đăng nhập lại bằng Google. Mở [API /me](http://127.0.0.1:5173/api/auth/me) trong cùng trình duyệt: username phải là `demo.student`, roles phải chứa `STUDENT`. Chỉ sau khi bước này đạt mới đóng Ngày 5 và bắt đầu OTP/SMTP Ngày 6.

[Ảnh giao diện v2](day-05/giao-dien-v2/) · [Kết nối Google thật](day-05/google-live-v2.txt) · [Kiểm thử giao diện](day-05/day-04-ui-v2.txt) · [Kiểm thử Backend Google](day-05/day-05-google-v2.txt) · [API và cấu hình](../api/google-auth.md) · [Thiết kế](../design/login.md) · [Báo cáo trước v2](day-05-v1.md). Các ảnh OTP “minh-hoa” chỉ chứng minh UI. Ảnh dashboard là phiên tài khoản trường; chưa có ảnh liên kết Gmail/đăng nhập Google thành công.
