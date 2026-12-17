# API điểm danh và chuyên cần — Ngày 15

Mọi endpoint yêu cầu phiên đăng nhập. PUT dùng JSON và `X-CSRF-Token`, giống các thao tác học vụ hiện có. Mã lỗi: 401 chưa đăng nhập, 403 thiếu quyền/liên kết hết hiệu lực, 404 tiết không có trong phạm vi ghi nhận, 409 `ATTENDANCE_CONFLICT` khi bản ghi hoặc lịch đã đổi, 422 dữ liệu/bộ lọc không hợp lệ.

| Endpoint | Dữ liệu |
|---|---|
| `GET /api/timetables/{entryId}/attendance` | Tiết, sĩ số tại ngày diễn ra, danh sách tối thiểu, thống kê trạng thái, `revision`, khả năng ghi, audit theo quyền |
| `PUT /api/timetables/{entryId}/attendance` | Lưu thay đổi của tối đa 500 học sinh cùng transaction; nhận lại sổ mới nhất của chính lần lưu |
| `GET /api/attendance/report` | Tổng hợp nhân sự và danh sách tiết trong phạm vi; có thể nhóm lớp/khối |
| `GET /api/students/me/attendance` | Các tiết trong lịch sử của chính học sinh |
| `GET /api/guardians/me/students/{studentId}/attendance` | Cùng định dạng học sinh, kiểm tra liên kết phụ huynh ở thời điểm truy cập |

```json
{"revision":0,"changes":[{"student_id":12,"status":"present"},{"student_id":13,"status":"late"}]}
```

Các giá trị là `present`, `late`, `excused_absence`, `unexcused_absence`. `null` dỡ kết quả và trả học sinh về chưa điểm danh; học sinh không được gửi trong `changes` giữ nguyên. Người có quyền nội bộ có thể gửi thêm `internal_note` (tối đa 500 ký tự). Khi một kết quả được dỡ, ghi chú gắn với kết quả chỉ còn trong audit. Gửi lại bản đã cũ không ghi đè dữ liệu mới. Audit trả 200 thay đổi gần nhất; dùng `history_before=<id cũ nhất đã nhận>` để đọc trang tiếp theo. Bảng audit giữ toàn bộ bản ghi.

### Phạm vi và quy tắc thống kê

- Giáo viên bộ môn nhập theo đúng phân công tại ngày diễn ra, sau giờ bắt đầu tiết theo múi giờ trường. GVCN xem các tiết thuộc lớp trong khoảng phân công chủ nhiệm. Sửa ngoài phân công cần `ATTENDANCE_WRITE_ANY`. Giáo vụ mặc định được tra cứu, hiệu chỉnh, đọc audit và ghi chú nội bộ. Ban Giám hiệu mặc định chỉ đọc tổng hợp toàn trường.
- Xếp lớp tính từ ngày bắt đầu/kết thúc, gồm bản ghi `ended` tại ngày nó còn hiệu lực; bỏ bản ghi `cancelled`. Học sinh đã chuyển lớp giữ lịch sử ở lớp cũ. Quyền phụ huynh kiểm tra liên kết hiện hành, không cấp quyền từ tham số URL.
- Kết quả giữ theo `timetable_entries.id` (phiên bản). Tiết có bản nháp sửa lịch vẫn được dùng cho đến khi phiên bản mới công bố. Tiết đã bị thay thế hoặc hủy không còn được sửa; bản cũ và audit được giữ, bản mới có sổ riêng và không tự sao chép. Lịch sử cá nhân hiển thị kết quả đã lưu của tiết bị hủy/thay thế, nhưng loại các tiết đó khỏi cả tử số, mẫu số và số tiết hoạt động.
- Bộ lọc mặc định là tuần tại trường. Chọn một trong `week=YYYY-MM-DD`, cặp `from/to=YYYY-MM-DD` (không quá 366 ngày giữa hai đầu), hoặc `semester_id`. Báo cáo nhân sự hỗ trợ `group=class|grade`, `class_id`, `grade`, `scope=own|homeroom` và `summary=1`. Chi tiết giới hạn 1.000 tiết gần nhất; tổng vẫn dùng toàn bộ kết quả đúng phạm vi.
- “Đã điểm danh” là tiết đã bắt đầu và có ít nhất một lượt hợp lệ, bao gồm tiết chỉ điểm danh một phần; cá nhân dùng kết quả của chính mình. “Chưa điểm danh” là tiết đã bắt đầu nhưng chưa có kết quả hợp lệ. Tỷ lệ = (có mặt + đi muộn) / số lượt học sinh đã ghi nhận; `null` nếu mẫu số là 0. Không tính tiết chưa bắt đầu hoặc tiết lưu trữ. Thay đổi hồi tố nào làm xếp lớp không còn hợp lệ sẽ không tính lượt đó, nhưng kết quả và audit chưa bị xóa.
