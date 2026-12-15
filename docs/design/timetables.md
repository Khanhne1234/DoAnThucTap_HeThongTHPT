# Thiết kế thời khóa biểu — Ngày 12

Kế thừa [Dashboard V1](dashboard.md): sidebar navy, nền sáng, Inter, đường viền nhẹ và điểm nhấn vàng; không thay đổi giao diện đăng nhập. Màn hình lịch theo tuần với điều hướng, lọc theo quyền, tiết và giờ, môn, giáo viên, lớp và phòng. Giáo vụ có thao tác lịch nháp, kiểm tra xung đột, xem trước sao chép và công bố. Học sinh, phụ huynh và giáo viên chỉ nhận dữ liệu backend cho phép.

Responsive dùng danh sách theo ngày trên điện thoại, giữ điều hướng mobile hiện có; bản dịch Việt/English kế thừa i18n. Empty/loading/lỗi được phân biệt, không dùng số liệu giả làm dữ liệu thật. Khung giờ dùng `Asia/Ho_Chi_Minh`. Ảnh chạy thực tế và trạng thái kiểm thử được lưu tại [minh chứng Ngày 12](../progress/day-12/giao-dien/); không tuyên bố khớp pixel-perfect.

Rà soát $unslop theo hướng sản phẩm học vụ: điềm tĩnh, rõ ràng, màu V1 và logo trường; nhấn nội dung lịch, trạng thái có ý nghĩa, không dùng emoji, gradient trang trí hoặc số liệu tự bịa. Các nút không thay thế kiểm tra quyền backend.
