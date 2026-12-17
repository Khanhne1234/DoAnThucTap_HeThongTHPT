# Xác thực và phân quyền — Ngày 3

Base URL khi phát triển: frontend http://127.0.0.1:5173 gọi đường dẫn tương đối /api qua Vite; PHP http://127.0.0.1:8000. JSON UTF-8, Cache-Control: no-store. Không dùng localStorage/token JWT. Cookie PHP Session là nguồn phiên, HttpOnly, SameSite=Lax, Path=/api, session cookie (đóng trình duyệt có thể mất phiên tùy cài đặt trình duyệt). Secure tự bật khi PHP nhận HTTPS trực tiếp; triển khai reverse proxy HTTPS phải cấu hình TLS/cookie phù hợp tại môi trường đó, không tin mọi X-Forwarded-* từ client.

## API

| Method | Endpoint | Input | Thành công | Lỗi |
|---|---|---|---|---|
| GET | /api/auth/csrf | Cookie cùng origin | 200 data.csrf_token | 500 nếu không khởi tạo được session |
| POST | /api/auth/login | application/json: username, password; X-CSRF-Token | 200 data.user | 400 JSON sai, 413 quá 8 KiB, 415 sai content type, 422 thiếu/sai kiểu dữ liệu, 403 CSRF, 401 sai thông tin/tài khoản không hoạt động, 429 giới hạn |
| GET | /api/auth/me | Cookie phiên | 200 data.user | 401 không có/hết phiên/tài khoản không hoạt động |
| POST | /api/auth/logout | Cookie phiên; X-CSRF-Token | 200, hủy session và cookie | 401 chưa đăng nhập, 403 CSRF |
| GET | /api/auth/access | action và id tùy action; cookie phiên | 200 data.allowed=true | 401, 403 không đủ quyền/phạm vi, 422 action/id không hợp lệ |

Ví dụ response đăng nhập/me:

```json
{
  "status": "ok",
  "message": "Phiên đăng nhập hợp lệ",
  "data": {
    "user": {
      "id": 1,
      "username": "demo.teacher",
      "name": "demo.teacher",
      "roles": [
        {"code": "HOMEROOM_TEACHER", "name": "Giáo viên chủ nhiệm"},
        {"code": "SUBJECT_TEACHER", "name": "Giáo viên bộ môn"}
      ]
    }
  }
}
```

ID chỉ minh họa; tên ưu tiên từ hồ sơ nếu có, nếu chưa có thì dùng username. Không trả password_hash, session ID, thông tin sức khỏe/gia đình, địa chỉ hoặc chi tiết kết nối. Lỗi chuẩn: `{"status":"error","message":"Thông báo tiếng Việt"}`; lỗi PDO được đổi thành 503 chung, lỗi không dự kiến 500 chung.

## Trình tự frontend

1. Khi tải trang, GET /api/auth/me với credentials same-origin. 401 đưa về /login; lỗi mạng có nút Thử lại.
2. Trước POST login hoặc logout, GET /api/auth/csrf, lấy token vào bộ nhớ và gửi header X-CSRF-Token cùng cookie. Không ghi token/password vào log.
3. Login thành công regenerate session ID và xóa CSRF cũ. Mỗi POST sau lấy lại token hiện tại.
4. Route /dashboard chỉ hiển thị khi có user; /health giữ độc lập, không cần đăng nhập.
5. Logout hủy session server và cookie. Nếu đã hết phiên, frontend vẫn đưa về đăng nhập.

## Session / giới hạn đăng nhập

Cấu hình [auth.php](../../backend/config/auth.php): idle 1800 giây, session file dưới backend/storage/private/sessions. Có thể đặt THPT_SESSION_PATH để cách ly test; không có tham số HTTP thay đổi thời gian. Trước mỗi API auth kiểm tra hết hạn; API được bảo vệ kiểm tra users.is_active và đọc lại roles từ DB, sau đó cập nhật last_activity. /csrf không kéo dài phiên đăng nhập. Hết 30 phút không hoạt động phải đăng nhập lại. File session còn trên đĩa không có nghĩa phiên còn hợp lệ.

login_limits giữ bucket SHA-256 (không username/IP thô), failures và window_started (Unix time). Cửa sổ 900 giây: 5 lần sai/tài khoản hoặc 30 lần sai/IP, lượt tiếp theo 429 cùng Retry-After. Tài khoản có thật dùng ID làm bucket để biến thể hoa/thường/collation không tạo giới hạn mới; tên không tồn tại dùng tên chuẩn hóa. Chỉ tin REMOTE_ADDR, không tin header giả IP; dưới Vite local, các yêu cầu có thể chung IP loopback. Lock hàng InnoDB trong transaction theo thứ tự key để đếm chính xác khi đồng thời; tạo session mới không reset giới hạn. Đăng nhập thành công chỉ reset bucket tài khoản, không xóa tổng lỗi IP. Cửa sổ hết hạn reset khi sử dụng lại; có thể dọn hàng cũ theo chính sách vận hành khi triển khai thật.

## Phân quyền hiện thực Ngày 3

Authenticate::user yêu cầu session và user DB còn hoạt động. Authorize::role yêu cầu ít nhất một role đúng. Nhiều vai trò không tự hợp phạm vi thành quyền sửa mọi môn.

Endpoint access là **probe kiểm tra quyền**, không trả hồ sơ và không nhập/sửa điểm:

| action | Phạm vi |
|---|---|
| approve_grades | Chỉ MANAGEMENT; kiểm tra chức năng, chưa có luồng duyệt sổ điểm |
| read_student&id=... | ACADEMIC_AFFAIRS; hoặc STUDENT đúng hồ sơ; GUARDIAN có hồ sơ hoạt động + liên kết đang hiệu lực; HOMEROOM_TEACHER có phân công và enrollment đúng lớp tại ngày hiện tại |
| manage_student&id=... | ACADEMIC_AFFAIRS hoặc chủ nhiệm đúng lớp/ngày; không cấp học sinh/phụ huynh quyền quản lý |
| teaching_assignment&id=... | SUBJECT_TEACHER đúng giáo viên, phân công hoạt động, lớp/môn/giáo viên hoạt động, học kỳ và lớp cùng năm, trong kỳ/năm hiện tại |

Không trả khác biệt 404 cho hồ sơ tồn tại/không tồn tại, chỉ 403 chung. Ngày sau phải gọi lại các kiểm tra này ở entry point thật, lấy đối tượng từ DB, không tin class/teacher/user_id hoặc trạng thái điểm do client gửi. Probe 200 **không** có nghĩa sổ điểm đã draft hay đã được phép thực hiện một ghi dữ liệu: trạng thái, audit, CSRF và transaction nghiệp vụ vẫn phải kiểm tra ở module tương ứng. Các trường nhạy cảm chưa có endpoint đọc; mặc định từ chối, không SELECT * hồ sơ.

## Demo / kiểm thử

Chạy từ backend: `& 'C:\xampp1\php\php.exe' database/seed-dev-users.php`. Chỉ CLI khi APP_ENV=development (mặc định local). Bảy username/role trong báo cáo; mật khẩu ngẫu nhiên riêng từng tài khoản nằm tại `backend/storage/private/dev-users.local.json`, Git đã bỏ qua cả thư mục private. Không tạo mật khẩu mặc định trong mã.

Seed giữ password và role của user đã có, kể cả role bị thu hồi. Nếu user có trước nhưng tệp credentials bị mất, script không biết/không reset password cũ; cần khôi phục tệp riêng hoặc quy trình reset có chủ đích sau này. Tệp roles trong credentials mô tả lúc tạo, quyền thực lấy từ DB.

Kiểm thử HTTP chạy với schema và cổng ngẫu nhiên do utility sở hữu, không đổi mật khẩu/trạng thái demo. Xem [hướng dẫn chạy](../../README.md#kiểm-thử-riêng).
