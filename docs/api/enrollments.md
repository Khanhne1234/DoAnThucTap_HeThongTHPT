# API xếp lớp và chuyển lớp

Các endpoint yêu cầu phiên hợp lệ, kiểm tra quyền trong DB; POST cần CSRF. Giáo vụ có `CLASSES_WRITE` để thao tác. `CLASSES_READ` xem danh sách theo chức năng; giáo viên scoped chỉ thấy bản ghi học sinh **đang hiệu lực** trong lớp được phân công. Phụ huynh không được xem danh sách học sinh lớp.

| Method | Endpoint | Chức năng |
|---|---|---|
| GET/POST | `/api/enrollments` | Danh sách theo quyền; xếp một học sinh |
| GET | `/api/enrollments/eligible-students?class_id=...` | Học sinh đủ điều kiện cho lớp |
| POST | `/api/enrollments/bulk/preview` | Xem trước, không ghi dữ liệu |
| POST | `/api/enrollments/bulk` | Xếp nhiều học sinh trong một transaction |
| POST | `/api/enrollments/{id}/transfer` | Chuyển lớp, giữ lịch sử |
| GET | `/api/students/{id}/enrollment-history` | Lịch sử theo quyền hoặc học sinh/phụ huynh đúng liên kết |

Preview/bulk nhận `class_id`, `student_ids` và `starts_on`. Preview trả `valid`, `remaining` và `items` với mã theo từng học sinh; commit kiểm tra lại trong transaction, không ghi một phần nếu có lỗi. Xếp một học sinh nhận `student_id` thay cho mảng. Transfer nhận `class_id`, `starts_on`, `reason`; lớp đích cùng khối/năm, thời hạn hợp lệ, sức chứa đủ. Bản ghi cũ được kết thúc ngày trước hiệu lực, bản ghi mới và sự kiện được tạo cùng transaction; không xóa lịch sử.

Các thao tác ghi khóa singleton `school_operation_lock` và khóa hồ sơ học sinh trước khi kiểm tra, giảm xung đột khi nhiều yêu cầu đồng thời. Kiểm tra học sinh đang học, lớp đang hoạt động, chồng lấn cùng năm và sức chứa. Các mã lỗi gồm `STUDENT_INELIGIBLE`, `ENROLLMENT_OVERLAP`, `CAPACITY_EXCEEDED`, `TRANSFER_INVALID`, `CLASS_INVALID`; xem HTTP status thực tế từ response.
