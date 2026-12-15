# Dữ liệu hồ sơ giáo viên

Migration `009_teacher_details.sql` **không thay đổi bảng `teachers` hiện hữu**: bảng gốc tiếp tục giữ mã duy nhất, họ tên, liên kết tài khoản duy nhất, email, điện thoại, trạng thái hoạt động và thời điểm tạo/sửa. Bảng `teacher_details` quan hệ một-một bằng `teacher_id`, có khóa ngoại RESTRICT tới `teachers` và `main_subject_id` tùy chọn tham chiếu `subjects`. Các thuộc tính mở rộng gồm ngày sinh, giới tính, avatar URL, địa chỉ, môn chính, tổ, trình độ, cơ sở/ngành đào tạo, bằng cấp, chứng chỉ, ngày công tác, số năm kinh nghiệm, thành tích, ghi chú, chức vụ và trạng thái công tác.

Trạng thái `active`, `on_leave`, `inactive` là thông tin hồ sơ, **không cấp hoặc thu hồi quyền đăng nhập**. `teachers.is_active` giữ tương thích: bằng 0 khi inactive, bằng 1 khi active/on_leave. Hồ sơ cũ chưa có dòng chi tiết được đọc theo `is_active`; không tự bịa ngày sinh hay metadata. Role của giáo viên lấy từ `user_roles` theo tài khoản liên kết.

Runner `backend/database/migrate.php` kiểm tra schema theo migration 002–009, thêm bảng mới nếu chưa có và dừng nếu có xung đột cấu trúc. Quyền `TEACHERS_READ`, `TEACHERS_WRITE`, `TEACHERS_SELF` chỉ được seed một lần có dấu mốc `teacher_permissions_v1`, do đó chạy lại không tự phục hồi quyền đã bị thu hồi. Chạy runner lại sau khi xác nhận database đích. Việc ghi hồ sơ và chi tiết nằm trong một transaction; hàng giáo viên được khóa trước khi sửa, tài khoản được khóa và kiểm tra vai trò khi liên kết. Các khóa unique/FK đảm bảo không trùng liên kết và bảo vệ tham chiếu.

Không có API xóa cứng hoặc chức năng quản lý thông tin nhạy cảm như tôn giáo/dân tộc. Danh sách không chứa địa chỉ/ngày sinh/ghi chú nội bộ; chi tiết bị giới hạn theo quyền. Không giả định các vai trò học sinh/phụ huynh được xem dữ liệu nhân sự.

Trước migration trên môi trường có dữ liệu cần sao lưu, xác minh và có phương án phục hồi; xem [sao lưu và rollback](academic-catalogs.md). MariaDB có thể commit DDL độc lập, không được coi rollback transaction là hoàn tác được migration. Không reset hay DROP dữ liệu hiện hữu.
