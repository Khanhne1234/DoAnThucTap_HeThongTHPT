# Cơ sở dữ liệu thời khóa biểu — Ngày 12

Migration [013](../../backend/database/migrations/013_timetables.sql) bổ sung ba bảng, không tạo bản sao lớp, môn, giáo viên, học kỳ hay phân công:

- `lesson_periods`: mã, tên, thứ tự, buổi, giờ và trạng thái khung tiết. Mã duy nhất, không có hai khung hoạt động chồng giờ.
- `timetable_entries`: phân công, ngày, tiết, bản chụp giờ, phòng, trạng thái draft/published/cancelled, ghi chú và liên kết phiên bản `supersedes_id`.
- `timetable_change_history`: sự kiện và snapshot, gắn tài khoản tác giả của yêu cầu hoặc actor seed CLI được ghi rõ.

Mỗi tiết tham chiếu `teaching_assignments`; năm, học kỳ, lớp, môn và giáo viên lấy qua phân công. Khóa `school_operation_lock` được dùng trong các transaction ghi lịch để tuần tự hóa kiểm tra và ghi; server kiểm tra giao nhau theo khoảng giờ thực, không chỉ theo ID tiết. Sao chép và công bố tuần được transaction. Sửa lịch đã công bố tạo draft thay thế; bản cũ vẫn được xem cho tới khi công bố bản mới thành công và có lịch sử.

Khung tiết đã được sử dụng không thể sửa tên/mã/buổi/thứ tự/giờ qua API; tạo khung mới khi cần thay đổi để bảo toàn lịch sử. Không có API xóa cứng tiết hoặc lịch. DDL MariaDB có thể tự commit; đã backup vào vùng private trước khi áp migration, không đưa backup vào Git. Xem [hướng dẫn migration](migrations.md).

Seed demo gọi API nghiệp vụ nội bộ bằng actor `demo.academic`: nhật ký ghi nhận actor này do tác vụ CLI, không khẳng định người dùng thực đã thao tác. Ghi chú lịch đánh dấu nguồn seed. Không ghi secrets vào tài liệu.
