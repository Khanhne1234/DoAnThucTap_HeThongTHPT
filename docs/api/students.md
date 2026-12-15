# API hồ sơ học sinh

API JSON sử dụng phiên PHP, yêu cầu hoàn tất OTP và kiểm tra lại role/permission từ database mỗi request. POST/PATCH yêu cầu token CSRF. Không trả thông tin xác thực, OTP hoặc khóa bí mật.

| Method | Endpoint | Mục đích |
|---|---|---|
| GET | /api/profiles/capabilities | Các permission hồ sơ của phiên |
| GET | /api/profiles/classes | Các lớp có học sinh hiện tại trong phạm vi READ/SCOPED |
| GET | /api/profiles/homeroom-classes | Lớp chủ nhiệm và số học sinh hiện hiệu lực cho giáo viên có quyền scoped |
| GET/POST | /api/students | Danh sách theo phạm vi hoặc tạo hồ sơ |
| GET | /api/students/me | Hồ sơ liên kết với tài khoản STUDENT |
| GET | /api/students/statistics | Thống kê toàn trường, yêu cầu STUDENTS_READ |
| GET/PATCH | /api/students/{id} | Chi tiết theo phạm vi hoặc cập nhật |
| PATCH | /api/students/{id}/status | Cập nhật trạng thái |
| GET/POST | /api/students/{id}/guardians | Đọc hoặc tạo quan hệ |
| PATCH | /api/students/{id}/guardians/{guardianId} | Sửa/ngừng quan hệ, có lưu snapshot lịch sử |

STUDENTS_READ được cấp mặc định BGH và Giáo vụ; STUDENTS_WRITE chỉ Giáo vụ; STUDENTS_SCOPED hai role giáo viên; STUDENTS_SELF học sinh. GVCN chỉ thấy học sinh có enrollment và phân công chủ nhiệm hiện hiệu lực; giáo viên bộ môn phải có phân công đang hoạt động trong học kỳ và năm học hiện tại. Học sinh chỉ hồ sơ chính mình; phụ huynh chỉ hồ sơ con có liên kết hiệu lực. Không tự suy ra liên hệ theo email hoặc số điện thoại. Giáo viên bộ môn chỉ nhận mã, tên, lớp và năm; GVCN nhận thêm liên hệ cần thiết. BGH không nhận địa chỉ, điện thoại, email, tài khoản liên kết. Thông tin sức khỏe/hoàn cảnh không được thêm hoặc trả về.

Danh sách nhận search, status, academic_year_id, grade, class_id, sort, direction, page, per_page; lớp/năm dựa vào enrollment hiện thời, không phải bộ lọc lịch sử. Trả data.items, data.pagination và data.summary.total. Danh sách không có địa chỉ, ngày sinh, email, điện thoại. Chi tiết BGH/Giáo vụ, HS tự xem hoặc PH hợp lệ có class_history theo dữ liệu hiện có; giáo viên không được xem lịch sử lớp ngoài phạm vi.

Trường ghi: code, full_name, date_of_birth, gender (male, female, other, undisclosed), email, phone, avatar_url (HTTP/HTTPS), permanent_address, temporary_address, admitted_on, status, account_username. Trạng thái active, reserved, transferred, graduated, inactive. Mã/tên/ngày sinh/giới tính bắt buộc, ngày nhập học không trước hoặc bằng ngày sinh. Không nhận class_id khi ghi; không xếp lớp, đổi vai trò hoặc mật khẩu qua endpoint này. Liên kết tài khoản kiểm tra STUDENT và unique.

Liên kết POST nhận guardian_id, relationship, starts_on, ends_on, is_active, is_primary; PATCH không gửi guardian_id. Quan hệ hợp lệ father, mother, guardian, other hoặc nhãn Cha, Mẹ, Người giám hộ, Khác. Quan hệ xem quyền khi is_active=1, ngày hiện tại nằm giữa hai mốc và hồ sơ phụ huynh active. Không có DELETE; quan hệ cũ được giữ, thay đổi được snapshot trong student_guardian_events.

Lỗi 400 sai request/lọc, 401 chưa đăng nhập, 403 thiếu quyền hoặc ngoài phạm vi, 404 không tồn tại, 405 sai method, 409 trùng mã/tài khoản/quan hệ, 422 dữ liệu không hợp lệ, 503 dịch vụ DB. data.code có VALIDATION_ERROR, INVALID_FILTER, DUPLICATE_CODE, ACCOUNT_INVALID, ACCOUNT_ALREADY_LINKED, DUPLICATE_RELATION, FORBIDDEN, NOT_FOUND.
