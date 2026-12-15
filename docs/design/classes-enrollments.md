# Thiết kế lớp học và xếp lớp — Ngày 11

Giao diện kế thừa Dashboard V1: sidebar navy, nền sáng, Inter, bảng và biểu mẫu cùng kiểu danh mục hiện có. Gồm danh sách/chi tiết lớp, bộ lọc theo năm, khối, trạng thái và chủ nhiệm, xếp lớp có xem trước, chuyển lớp, phân công, lớp phụ trách và lịch sử. Quyền hiển thị lấy từ API; backend kiểm tra quyền độc lập.

Màn hình xếp lớp có lựa chọn năm, khối, lớp, danh sách học sinh và checkbox; chỉ cho xác nhận sau preview hợp lệ. Giáo viên xem môn/vai trò theo phân công thực tế. Học sinh/phụ huynh không có tab danh sách học sinh khác. Bảng cuộn trong vùng riêng, modal sử dụng `dialog` cùng backdrop. Việt/English kế thừa i18n.

Đã rà soát trực quan ảnh danh sách, modal, sidebar desktop/mobile và English theo checklist $unslop. Test kiểm tra sidebar thu gọn/mở rộng, không đứt nền khi cuộn, backdrop bao phủ viewport, modal mobile và không tràn ngang. Ảnh thực tế được lưu tại [giao-dien](../progress/day-11/giao-dien/). Không tuyên bố khớp V1 ở mức pixel-perfect.
