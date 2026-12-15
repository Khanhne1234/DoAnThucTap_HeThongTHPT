# Cấu trúc lớp học và xếp lớp

Migration 011 và 012 mở rộng schema trên các bảng gốc `classes`, `class_enrollments`, `homeroom_assignments`, `teaching_assignments`; không tạo bản sao bảng gốc. `grade_levels` lưu khối 10–12; `class_details` lưu sức chứa, phòng cố định, trạng thái và ghi chú; `enrollment_details`, `enrollment_events`, `class_events`, `homeroom_assignment_details`, `teaching_assignment_details`, `assignment_events` lưu metadata và dấu vết; `school_operation_lock` tuần tự hóa các ghi liên quan.

Năm, lớp và thời hạn xếp lớp vẫn là nguồn dữ liệu chuẩn trong các bảng gốc. Sĩ số hiện tại tính từ bản ghi xếp lớp đang hiệu lực, không nhập trực tiếp. Các bảng metadata dùng FK bảo vệ quan hệ; API không hỗ trợ DELETE cứng. Phân công cũ chưa có metadata dùng ngày học kỳ hoặc ngày chủ nhiệm gốc làm fallback.

Runner xác minh cấu trúc 002–012, seed permission/khối một lần và không tự phục hồi quyền bị thu hồi. DDL MariaDB có thể tự commit; sao lưu trước migration, xác minh và phục hồi trong môi trường cách ly theo [hướng dẫn sao lưu](academic-catalogs.md). Bản sao trước Ngày 11 nằm trong vùng private trên máy phát triển, không commit hoặc chia sẻ.
