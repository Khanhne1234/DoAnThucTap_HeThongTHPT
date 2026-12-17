# API sổ theo dõi chủ nhiệm — Ngày 21

API nội bộ dùng phiên đăng nhập, envelope và CSRF theo quy ước dự án. Không có endpoint cho học sinh/phụ huynh; việc ghi nhận quyết định đã ban hành không đồng nghĩa ký, duyệt hay công bố quyết định.

| Phương thức | Đường dẫn | Ý nghĩa |
|---|---|---|
| GET | `/api/homeroom-tracking/classes` | Lớp trong phạm vi được đọc |
| GET | `/api/homeroom-tracking/classes/{classId}/students` | Học sinh có ghi danh hợp lệ trong phạm vi |
| GET / POST | `/api/homeroom-tracking/classes/{classId}/students/{studentId}/records` | Danh sách / tạo bản ghi |
| GET / PUT | `/api/homeroom-tracking/classes/{classId}/students/{studentId}/records/{id}` | Chi tiết kèm lịch sử / cập nhật |

Vai trò GVCN cần `STUDENTS_SCOPED`, vai trò chủ nhiệm thực tế và phân công đang hiệu lực. Với từng bản ghi, ngày phát sinh phải nằm trong phân công và khoảng ghi danh của học sinh ở lớp đó; chi tiết và danh sách đều kiểm tra. Giáo viên bộ môn không được suy ra quyền chủ nhiệm chỉ từ `STUDENTS_SCOPED`. Giáo vụ có quyền `STUDENTS_WRITE` được ghi nhận; BGH có `STUDENTS_READ` tra cứu nhưng không ghi. Quyền được đối chiếu trong backend mỗi lần đọc/ghi.

Các trường chính: `kind` là `note`, `reward`, `discipline`; `status` là `internal`, `proposal`, `decision`. Ngày phát sinh `event_date` không được ở tương lai; `follow_up_date` được đặt tương lai. Bản ghi có `title`, `content` và các trường thích hợp: `follow_up`, `follow_up_date`, `follow_up_result`, `recognition_form`, `incident_reason`, `measure`, `decision_reference`, `decision_date`. Quyết định cần số/căn cứ và ngày; khen thưởng cần hình thức ghi nhận, kỷ luật cần lý do và hình thức xử lý. Đây là văn bản tự nhập để ghi lại quyết định có sẵn, không phải danh mục hoặc quy tắc thẩm quyền ký đã được trường xác nhận.

GVCN có thể tạo/sửa ghi chú nội bộ và đề xuất trong phạm vi; chỉ người có `STUDENTS_WRITE` được tạo/sửa trạng thái quyết định. Nội dung đã ghi có lịch sử trước/sau, người và thời gian. Tạo gửi `request_key` duy nhất ổn định cho mỗi thao tác: gửi lại cùng nội dung trả lại cùng bản ghi (`replayed: true`), dùng lại khóa với nội dung khác trả 409. Cập nhật gửi `version` đang thấy; phiên bản cũ trả 409 `VERSION_CONFLICT`, cần tải và đối chiếu trước khi lưu lại. Việc lưu và ghi lịch sử trong transaction.

API trả 401 chưa đăng nhập, 403 thiếu quyền/sai phạm vi, 404 không có học sinh hay bản ghi trong phạm vi, 409 xung đột và 422 dữ liệu không hợp lệ. Học sinh/phụ huynh không được đọc danh sách, chi tiết hay lịch sử này; cổng kết quả học tập Ngày 20 vẫn chỉ đọc snapshot điểm đã công bố. Không kết nối bản ghi với điểm, đánh giá hoặc xếp hạng.
