# API lớp và khối học

API JSON yêu cầu phiên hợp lệ và hoàn tất OTP. Mọi thao tác POST/PATCH cần cookie phiên và `X-CSRF-Token`. Backend đọc lại permission và kiểm tra phạm vi; không dùng thông tin role do client gửi.

| Method | Endpoint | Chức năng |
|---|---|---|
| GET | `/api/classes/capabilities` | Quyền lớp của phiên |
| GET/PATCH | `/api/grade-levels`, `/api/grade-levels/{10|11|12}` | Danh mục và cập nhật trạng thái/tên/thứ tự khối |
| GET/POST | `/api/classes` | Danh sách theo phạm vi hoặc thêm lớp |
| GET | `/api/classes/statistics` | Thống kê, yêu cầu `CLASSES_READ` |
| GET/PATCH | `/api/classes/{id}` | Chi tiết hoặc cập nhật |
| GET | `/api/classes/{id}/students` | Học sinh hiện hiệu lực, yêu cầu quyền danh sách lớp |
| GET | `/api/classes/{id}/history` | Sự kiện thay đổi lớp, yêu cầu `CLASSES_READ` |
| GET | `/api/classes/{id}/teachers`, `/homeroom` | Giáo viên theo phạm vi; chi tiết tại [phân công](teaching-assignments.md) |

`CLASSES_READ` mặc định cấp Ban Giám hiệu/Giáo vụ, `CLASSES_WRITE` chỉ Giáo vụ, `CLASSES_SCOPED` giáo viên được phân công và `CLASSES_SELF` học sinh/phụ huynh. Học sinh/phụ huynh có thể xem lớp của mình/con nhưng không xem danh sách học sinh lớp. Giáo viên xem lớp thuộc phân công hiện hiệu lực; ghi chú nội bộ lớp không trả cho tài khoản scoped/self.

Danh sách nhận `search`, `academic_year_id`, `grade`, `status`, `teacher_id`, `page`, `per_page`, `sort`, `direction`; kết quả gồm `data.items`, `data.pagination`, `data.summary`. Các trường ghi gồm `code`, `name`, `grade`, `academic_year_id`, `capacity`, `room_id`, `status`, `notes`. Mã lớp duy nhất trong năm; lớp có quan hệ lịch sử không được tùy tiện đổi năm/khối. Sĩ số được tính từ xếp lớp hiệu lực. Khi giảm sức chứa dưới sĩ số hoặc lưu trữ lớp còn quan hệ hiệu lực, backend trả 409. Phòng cố định phải hoạt động và đủ sức chứa. Không có DELETE cứng.

Lỗi 400 request/lọc, 401 phiên, 403 quyền/CSRF, 404 không thấy, 409 xung đột hoặc 422 dữ liệu không hợp lệ; response không trả thông tin kết nối hay stack trace.
