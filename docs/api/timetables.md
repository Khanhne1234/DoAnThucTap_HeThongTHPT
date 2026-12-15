# API tiết học và thời khóa biểu — Ngày 12

API dùng session, JSON UTF-8 và CSRF token cho POST/PATCH. Quyền backend lấy lại từ database: `CLASSES_WRITE` được tạo/sửa/công bố và xem trước xung đột; `CLASSES_READ` tra cứu toàn trường; `CLASSES_SCOPED` và `CLASSES_SELF` chỉ xem lịch đã công bố trong phạm vi phân công, xếp lớp hoặc quan hệ đang hiệu lực. Vai trò không được tăng bằng tham số URL.

| Phương thức | Đường dẫn | Mục đích |
|---|---|---|
| GET, POST | `/api/lesson-periods` | Danh sách / tạo khung tiết |
| PATCH | `/api/lesson-periods/{id}` | Cập nhật khung tiết |
| GET, POST | `/api/timetables` | Danh sách / tạo tiết nháp |
| GET, PATCH | `/api/timetables/{id}` | Xem / sửa nháp, tạo phiên bản nháp từ lịch công bố, hoặc hủy |
| POST | `/api/timetables/check-conflicts` | Kiểm tra đề xuất, không ghi |
| POST | `/api/timetables/copy-week/preview` | Xem trước sao chép, không ghi |
| POST | `/api/timetables/copy-week` | Sao chép thành bản nháp trong transaction |
| POST | `/api/timetables/{id}/publish` | Công bố một tiết nháp |
| POST | `/api/timetables/publish-week` | Công bố các tiết nháp của lớp trong tuần bằng transaction |
| GET | `/api/timetables/me`, `/api/timetables/me/today`, `/api/timetables/me/next-lesson` | Lịch trong phạm vi của phiên, hôm nay, tiết tiếp theo |
| GET | `/api/teachers/me/timetable`, `/api/teachers/me/timetable/today`, `/api/teachers/me/timetable/next-lesson` | Lịch thực dạy của giáo viên |
| GET | `/api/students/me/timetable` | Lịch học sinh hiện tại |
| GET | `/api/guardians/me/students/{studentId}/timetable` | Lịch con em có quan hệ hợp lệ |
| GET | `/api/classes/{id}/timetable`, `/api/rooms/{id}/timetable` | Lịch lớp theo phạm vi / lịch phòng dành cho quyền đọc toàn trường |

Bộ lọc danh sách: `from`, `to` (`YYYY-MM-DD`, tối đa 366 ngày chênh lệch), `class_id`, `teacher_id`, `room_id`, `semester_id`, `academic_year_id`, `status`; status và phòng chỉ dùng khi có quyền phù hợp. Mặc định là tuần hiện tại theo `Asia/Ho_Chi_Minh`. Người không có quyền toàn trường chỉ thấy lịch `published`; ghi chú nội bộ được loại bỏ. Kết quả tối đa 1000 tiết; `data.truncated=true` cho biết danh sách bị cắt, không được coi số phần tử là tổng toàn bộ.

## Ví dụ yêu cầu

Tạo tiết nháp dùng phân công thực tế:

```json
{"assignment_id": 1, "lesson_date": "2026-12-15", "period_id": 1, "room_id": 1, "notes": ""}
```

Kiểm tra xung đột dùng cùng payload; có thể thêm `id` khi kiểm tra sửa một tiết. Kết quả `data.valid` và `data.conflicts`, gồm `TEACHER_CONFLICT`, `CLASS_CONFLICT`, `ROOM_CONFLICT`. Server kiểm tra lại trong transaction khi lưu và công bố. Không chấp nhận client tùy ý đổi `supersedes_id` khi sửa.

Sao chép: `{"class_id": 1, "source_week": "2026-12-14", "target_week": "2026-12-21"}`; cả hai ngày là thứ Hai. Công bố tuần: `{"class_id": 1, "week": "2026-12-14"}`. Công bố một tiết dùng JSON rỗng `{}`. Hủy dùng PATCH `{"status":"cancelled"}`; không xóa cứng lịch sử.

Khung tiết ghi `code`, `name`, `display_order`, `session` (`morning`/`afternoon`), `start_time`, `end_time`, `is_active`. Khoảng giờ dùng quy tắc `[bắt đầu, kết thúc)`: các tiết tiếp giáp được phép. Khung tiết đã gắn lịch không cho sửa thông tin làm thay đổi ý nghĩa lịch sử.

Lỗi phổ biến: 400 input sai, 401 chưa xác thực, 403 quyền/CSRF, 404 không tồn tại, 409 xung đột hoặc trạng thái không hợp lệ, 422 dữ liệu/điều kiện nghiệp vụ sai. Phản hồi không chứa thông tin cấu hình hay mật khẩu. Xem thêm [database](../database/timetables.md).
