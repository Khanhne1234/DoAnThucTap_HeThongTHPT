# API phân công giáo viên

Các API dùng phiên PHP, kiểm tra lại quyền từ DB và yêu cầu OTP hoàn tất. POST/PATCH cần `X-CSRF-Token`. Mặc định `CLASSES_READ` cho Ban Giám hiệu và Giáo vụ; `CLASSES_WRITE` chỉ Giáo vụ; `CLASSES_SCOPED` cho giáo viên, `CLASSES_SELF` cho học sinh và phụ huynh. Không cấp vai trò từ thao tác phân công.

| Method | Đường dẫn | Chức năng |
|---|---|---|
| GET/POST | `/api/teaching-assignments` | Danh sách theo quyền hoặc tạo phân công |
| GET/PATCH | `/api/teaching-assignments/{id}` | Chi tiết hoặc cập nhật phân công |
| GET | `/api/classes/{id}/teachers` | Danh sách môn và giáo viên hiệu lực của lớp trong phạm vi |
| GET/POST | `/api/classes/{id}/homeroom` | Lịch sử chủ nhiệm cho người có quyền đọc hoặc chủ nhiệm hiện hành trong phạm vi; tạo/thay chủ nhiệm bởi Giáo vụ |
| GET | `/api/teachers/me/assignments` | Phân công giảng dạy hiện hiệu lực của giáo viên hiện tại |
| GET | `/api/teachers/me/classes` | Lớp đang chủ nhiệm/dạy của giáo viên và sĩ số hiện tại |

Danh sách phân công trả `data.items`, `data.pagination`; các bộ lọc tùy chọn `teacher_id`, `subject_id`, `class_id`, `semester_id`, `academic_year_id`, `is_active`, `page`, `per_page`, `sort`, `direction`. `sort` cho phép `id`, `teacher_name`, `class_name`, `subject_name`, `starts_on`, `ends_on`. Giáo viên không có quyền đọc toàn trường chỉ nhận phân công của chính mình đang hiệu lực. Học sinh/phụ huynh không được liệt kê toàn trường; có thể xem giáo viên của lớp mình/con thông qua endpoint lớp nếu liên kết và xếp lớp còn hiệu lực.

POST phân công gồm `class_id`, `teacher_id`, `subject_id`, `semester_id`, `starts_on`, `ends_on`, `is_active`, `notes` (ngày và trạng thái có mặc định theo học kỳ). PATCH có thể sửa giáo viên, ngày, trạng thái, ghi chú; lớp/môn/học kỳ không đổi để giữ ngữ cảnh lịch sử. Học kỳ phải thuộc năm của lớp, ngày nằm trong học kỳ, lớp/môn/kỳ hoạt động, giáo viên đang công tác, tài khoản đang hoạt động có role SUBJECT_TEACHER và môn chính phù hợp. Chỉ hỗ trợ môn chính vì schema hiện chưa có danh mục các môn đủ điều kiện khác; không suy quyền từ chức vụ. Không cho hai phân công chính cùng lớp/môn/kỳ có thời gian giao nhau. Tắt phân công không xóa lịch sử.

POST chủ nhiệm gồm `teacher_id`, `starts_on`, `notes`. Giáo viên phải đang công tác, có tài khoản hoạt động và role HOMEROOM_TEACHER; lớp hoạt động và ngày thuộc năm học. Mỗi lớp và giáo viên tối đa một phân công chủ nhiệm trong cùng thời gian. Khi thay, bản ghi cũ được kết thúc ngày trước ngày bắt đầu mới trong cùng transaction; nếu có phân công tương lai xung đột thì trả 409, không tự ghi đè. Ghi chú và lịch sử đầy đủ không trả cho học sinh/phụ huynh.

Các thao tác ghi khóa singleton `school_operation_lock`, kiểm tra rồi ghi trong transaction. Sự kiện trước/sau được lưu tại `assignment_events`; dữ liệu lịch sử cũ không bị xóa. Bản ghi cũ thiếu metadata ngày giảng dạy dùng ngày học kỳ làm fallback. Quyền truy cập học sinh, lớp và probe phân công được cập nhật theo thời gian hiệu lực, không chỉ theo role.

Lỗi: 400 request/lọc sai, 401 chưa đăng nhập, 403 thiếu quyền/sai phạm vi/CSRF, 404 không tồn tại, 409 trùng hoặc xung đột, 422 dữ liệu, phạm vi ngày hoặc điều kiện giáo viên không hợp lệ; lỗi hệ thống không trả bí mật. Các mã nghiệp vụ gồm `VALIDATION_ERROR`, `INVALID_FILTER`, `TEACHER_INELIGIBLE`, `DATE_RANGE`, `YEAR_MISMATCH`, `INACTIVE_RESOURCE`, `ASSIGNMENT_OVERLAP`, `TEACHER_HOMEROOM_CONFLICT`, `HISTORY_CONFLICT`, `DUPLICATE_ASSIGNMENT`.
