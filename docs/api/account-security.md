# Bảo mật tài khoản và khôi phục mật khẩu

Tất cả POST dùng Session + `X-CSRF-Token`; các endpoint security yêu cầu phiên đã đăng nhập. Các bước nhạy cảm xác thực lại mật khẩu; khi OTP đang bật, yêu cầu thêm mã email hiện tại. Tài khoản hiện hữu mặc định chưa bật OTP. UI không thể bật OTP trước khi email được xác minh.

| Phương thức / đường dẫn | Dữ liệu / kết quả |
|---|---|
| GET /api/auth/security | Trạng thái email xác minh, OTP, challenge bảo mật của phiên. |
| POST /api/auth/security/email/start | `password`, `email`; bắt đầu xác minh email mới hoặc xác thực email hiện tại trước khi thay đổi. |
| POST /api/auth/security/email/verify | `code`; xác minh email mới. |
| POST /api/auth/security/email-otp/enable | `password`; bật OTP nếu đã xác minh email. |
| POST /api/auth/security/email-otp/disable | `password`; nếu OTP đang bật, xác nhận bằng mã email hiện tại. |
| POST /api/auth/security/verify | `code`; xác thực thay đổi bảo mật đang chờ. |
| POST /api/auth/security/resend, /cancel | Gửi lại hoặc hủy thử thách bảo mật trong phiên. |

Khi kết quả trả pending, hoàn tất challenge tương ứng trước khi coi thay đổi thành công. Mục liên kết Google sử dụng cùng xác thực lại; với OTP đang bật cần xác minh email hiện tại trước khi chuyển sang Google. Đăng nhập bằng Google cũng yêu cầu OTP khi tài khoản bật 2FA. Nếu mất quyền truy cập email, người dùng liên hệ nhà trường.

## Khôi phục mật khẩu

| Phương thức / đường dẫn | Dữ liệu / kết quả |
|---|---|
| POST /api/auth/recovery/start | `username`; phản hồi chung cho tài khoản đủ điều kiện và không đủ điều kiện. |
| POST /api/auth/recovery/verify | `code`; xác minh mã đang chờ trong Session, cấp quyền tạm trong phiên. |
| POST /api/auth/recovery/reset | `password`, `confirmation`; lưu password_hash, thu hồi phiên cũ qua session_version. |

Mật khẩu mới tối thiểu 12 ký tự và tối đa 72 byte, hai trường phải khớp. Bước xác minh chỉ hữu ích cùng Session đã yêu cầu; nó có hạn và không tạo phiên đầy đủ. Thay đổi mật khẩu không xóa vai trò hoặc liên kết Google. Người dùng đăng nhập lại bình thường; với tài khoản chưa xác minh email, UI hướng dẫn liên hệ trường. Xem [chi tiết OTP và SMTP](email-otp.md).
