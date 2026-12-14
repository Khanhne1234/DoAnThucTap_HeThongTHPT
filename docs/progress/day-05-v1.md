# Ngày 05/30 — Google và Tiếng Việt/English

**Trạng thái: CHƯA HOÀN THÀNH nghiệm thu Google thật.** Đã triển khai chọn ngôn ngữ, đăng nhập và liên kết Google. Luồng tài khoản trường vẫn hoạt động. API phát triển trả `configured: false`; các bài kiểm thử dùng Google giả không thay thế đăng nhập bằng Gmail thật.

## Thay đổi

| Phần | Tệp chính (tính từ gốc dự án) | Kết quả |
|---|---|---|
| Backend | `backend/src/Modules/Auth/GoogleOAuth.php`, `backend/routes/auth.php`, `backend/config/google.example.php`, `backend/composer.{json,lock}` | OAuth/OIDC với state, nonce, PKCE và kiểm tra chữ ký; liên kết yêu cầu xác thực lại mật khẩu. Không cấp quyền dựa theo email Google. |
| Dữ liệu | `backend/database/migrations/006_auth_identities.sql`, `docs/database/{erd,data-dictionary,migrations}.md` | Đã áp dụng migration; danh tính Google gắn duy nhất với tài khoản trường, không lưu token Google. |
| Giao diện Google | `frontend/src/api/auth.js`, `frontend/src/features/auth/{GoogleAccountPanel,GoogleSignInButton,DashboardPage,AuthMethodSelector}.jsx` | Nút Google đọc cấu hình từ API; cho phép liên kết từ phiên đã đăng nhập. |
| Ngôn ngữ | `frontend/src/i18n/index.js`, `frontend/src/i18n/locales/{vi,en}.json`, `frontend/src/components/LanguageSwitcher.jsx`, các màn hình xác thực, `frontend/src/main.jsx`, `frontend/src/styles/global.css`, `frontend/package*.json` | Chuyển ngôn ngữ ngay, giữ nội dung form và lựa chọn sau refresh; dịch thông báo lỗi, OTP và vai trò. |
| Kiểm thử | `backend/tests/day-05-google.php`, `frontend/tests/day-05-{google-ui,i18n}.cjs` | Fixture Google tách khỏi tài khoản Google và dữ liệu thật. |

**API mới:** GET `/api/auth/providers`, GET `/api/auth/google/status`, POST `/api/auth/google/start`, POST `/api/auth/google/link`, GET `/api/auth/google/callback`. Hợp đồng, mã lỗi và hướng dẫn cấu hình: [Google Auth](../api/google-auth.md). Quy ước bản dịch: [đa ngôn ngữ](../design/internationalization.md).

## Kết quả kiểm thử

| Phép thử | Kết quả thực tế | Trạng thái |
|---|---|---|
| VI ↔ EN, chuyển khi đang nhập, refresh, đăng nhập/đăng xuất, lỗi, OTP, vai trò kép, mobile | 7 nhóm kiểm tra đạt | PASS |
| Tài khoản trường và hồi quy | 7 tài khoản demo đăng nhập được; 68 kiểm tra UI Ngày 4 và 173 assertion Backend Ngày 3 đạt | PASS |
| Google chưa cấu hình | Provider trực tiếp và qua proxy trả HTTP 200, configured=false; UI thông báo và vẫn cho đăng nhập bằng tài khoản trường | PASS |
| Google đã cấu hình **bằng fixture** | 37 kiểm tra backend và 15 kiểm tra UI: callback, trạng thái liên kết, chống trùng, tài khoản vô hiệu hóa, lỗi và hướng điều hướng | PASS |
| Build, PHP lint, health | Vite build thành công, PHP lint đạt; cả hai health endpoint trực tiếp và qua proxy đều đạt | PASS |
| Google thật: chọn Gmail, đồng ý, liên kết rồi đăng xuất và đăng nhập lại bằng Google | Máy chưa có Client ID/Secret thực tế; chưa nhận callback thành công từ Google | CHƯA KIỂM TRA |

[Ảnh desktop/mobile](day-05/giao-dien/) và [kết quả lệnh](day-05/). Ảnh liên kết có chữ `mo-phong` dùng fixture; ảnh dashboard tài khoản trường không phải minh chứng đăng nhập Google thật.

## Chạy và nghiệm thu trên Windows

1. Bật MySQL trong XAMPP. Trong thư mục backend chạy `composer.bat install`, `& 'C:\xampp1\php\php.exe' database/migrate.php` rồi `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`. Trong terminal thứ hai ở frontend chạy `npm.cmd ci` rồi `npm.cmd run dev`.
2. Mở http://127.0.0.1:5173/login. Để thử ngay, chọn đăng nhập bằng tài khoản, dùng `demo.student`; mật khẩu nằm trong `backend/storage/private/dev-users.local.json` trên máy. Không gửi tệp này.
3. Để nghiệm thu Google, nhập Client ID/Secret của OAuth Web client trong `backend/config/google.local.php`. Redirect URI phải khớp chính xác `http://127.0.0.1:5173/api/auth/google/callback`. Nếu dự án Google ở chế độ Testing, thêm Gmail vào Test users.
4. Từ dashboard của tài khoản trường, thực hiện liên kết, xác nhận tại Google rồi đăng xuất và thử **Đăng nhập với Google** bằng cùng Gmail. Chỉ đánh dấu Ngày 5 hoàn thành khi callback thật khôi phục đúng người dùng và vai trò. Chưa bắt đầu OTP/SMTP Ngày 6.
