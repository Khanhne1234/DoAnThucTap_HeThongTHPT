# Dữ liệu học sinh và người giám hộ

Migration 010_student_guardian_details.sql giữ nguyên các bảng students, guardians, student_guardians, classes và class_enrollments. Ba bảng mở rộng một-một student_details, guardian_details, student_guardian_details thêm thông tin hồ sơ và người liên hệ chính. Bảng student_guardian_events ghi snapshot mỗi lần thay đổi; khi chỉnh quan hệ cũ lần đầu, API ghi trạng thái cũ trước rồi trạng thái mới trong cùng transaction. Khóa ngoại RESTRICT bảo vệ lịch sử; không cung cấp DELETE API. Tình trạng học tập và người liên hệ chính không thay đổi role hoặc quyền đăng nhập.

Quyền mới được thêm một lần bằng marker student_guardian_permissions_v1 qua migration runner; chạy lại không cấp lại quyền đã bị thu hồi. Người dùng có quyền ghi nhưng thiếu quyền đọc tương ứng bị từ chối trước khi thực hiện giao dịch. Hồ sơ tài khoản liên kết theo user_id duy nhất và role tương ứng, không thay dữ liệu xác thực. Chỉ email liên hệ của hồ sơ được chỉnh qua API.

Lớp hiện tại được suy ra từ class_enrollments đang active, có ngày hiệu lực hợp lệ và thuộc lớp/năm hiện hành theo ngày; không ghi đè lớp khi sửa hồ sơ. Lịch sử lớp đọc từ cùng bảng. Phạm vi giáo viên dùng phân công thực tế, hiệu lực ngày và role trong DB. Phụ huynh phải có quan hệ hiệu lực, trạng thái hồ sơ active và role hợp lệ. Không có trường sức khỏe/gia cảnh riêng tư.

Trước migration cần sao lưu và xác minh database đích; xem [hướng dẫn sao lưu và phục hồi](academic-catalogs.md). MariaDB có thể tự commit DDL, không dùng DROP/reset để rollback. Việc thử nghiệm ghi dùng DB riêng, fixture được nhận diện và dọn riêng với dữ liệu demo phát triển.
