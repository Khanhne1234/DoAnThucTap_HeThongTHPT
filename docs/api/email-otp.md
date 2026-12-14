# Email OTP và SMTP — Ngày 6

## Cấu hình trên máy phát triển

Trong thư mục backend chạy `composer.bat install` để cài các thư viện đã khóa, sau đó chạy `& 'C:\xampp1\php\php.exe' bin/setup-mail.php` nếu chưa có cấu hình local. Script không ghi đè tệp đã tồn tại và tạo khóa HMAC ngẫu nhiên. Mở `backend/config/mail.local.php` trên máy, nhập username SMTP, App Password SMTP và from_email. Mẫu mặc định là smtp.gmail.com, cổng 587, mã hóa starttls; có thể sửa host, port, encryption thành starttls hoặc smtps để dùng nhà cung cấp khác. Không gửi bí mật qua chat, commit hay tài liệu. Giữ nguyên otp_key giữa các lần chạy; thay khóa sẽ làm các challenge cũ không xác minh được.

Sau khi lưu, chạy `& 'C:\xampp1\php\php.exe' bin/check-mail.php` trong backend để kiểm tra kết nối TLS và xác thực SMTP. Chỉ sau khi xác nhận địa chỉ nhận, có thể chạy thêm địa chỉ đó như đối số thứ nhất của cùng lệnh để gửi một thư kiểm tra không chứa OTP. SMTP chấp nhận gửi không chứng minh thư đã đến: kiểm tra hộp thư nhận. Lỗi chung cần đối chiếu cấu hình, kết nối mạng, TLS và thông tin SMTP trên máy. Tệp cấu hình local được gitignore.

**Trạng thái gửi email thật:** SMTP đã chấp nhận một email kiểm tra và chủ hộp thư xác nhận đã nhận. Đây chưa chứng minh các luồng OTP thực tế; xem [báo cáo Ngày 6](../progress/day-06.md).

## Hợp đồng đăng nhập và OTP

API dùng JSON UTF-8, cookie PHP Session và CSRF: lấy `GET /api/auth/csrf`, gửi `X-CSRF-Token` trong mỗi POST. Response theo envelope `status/message/data`. Cần duy trì cùng cookie qua Vite proxy.

| Phương thức / đường dẫn | Chức năng |
|---|---|
| POST /api/auth/login | Nhận username/password. Nếu chưa bật OTP, trả user; nếu bật thì tạo thử thách và trả trạng thái pending với email đã che, thời điểm hết hạn và gửi lại. |
| GET /api/auth/otp/status | Đọc trạng thái chờ đăng nhập của phiên; không cần gửi lại mật khẩu khi refresh. |
| POST /api/auth/otp/verify | Nhận code, kiểm tra thử thách đang chờ; khi thành công trả user và tạo phiên đăng nhập. |
| POST /api/auth/otp/resend | Gửi lại mã theo giới hạn của máy chủ. |
| POST /api/auth/otp/cancel | Hủy thử thách phiên chờ. |

OTP có sáu chữ số, mục tiêu hiệu lực 5 phút, gửi lại sau 60 giây, giới hạn 3 lượt trong 15 phút theo tài khoản và IP, tối đa 5 lần sai theo mục đích và khoảng thời gian. Server kiểm tra mã và tiêu thụ challenge; đồng hồ UI không là căn cứ cấp quyền. Mã lưu dạng HMAC ràng buộc challenge/mục đích, so sánh bằng hash_equals. Gửi lại thành công vô hiệu mã trước. Trước khi xác minh, API được bảo vệ tiếp tục trả 401. Đăng nhập Google cũng yêu cầu Email OTP khi tài khoản đã bật.

Mã lỗi trong data.code có thể gồm `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LIMIT`, `OTP_NO_CHALLENGE`, `MAIL_UNAVAILABLE`. Không trả mã OTP, bí mật cấu hình, nội dung thư hoặc stack trace.

Xem [cài đặt bảo mật và khôi phục mật khẩu](account-security.md).
