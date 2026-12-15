# Thiết kế danh mục học vụ

Giao diện danh mục kế thừa [Dashboard V1](dashboard.md) và [design system](design-system.md): AppLayout, sidebar/header, Inter, navbar di động, xanh navy/blue/gold và nền trung tính. Không thay giao diện đăng nhập hay gắn ảnh chụp làm giao diện.

Ba trang dùng các thành phần HTML/React thực: năm học–học kỳ, môn học và phòng học. Giao diện cung cấp tìm kiếm, lọc, sắp xếp, phân trang, thống kê dựa trên response API, bảng, xem chi tiết và form với nhãn, validation cùng trạng thái xử lý. Giáo vụ có thao tác thêm/sửa/chọn hiện hành/ngừng sử dụng theo permission Backend; các role có quyền đọc không được nhận chức năng ghi. Nút thao tác nhạy cảm cần xác nhận.

Empty state, lỗi và loading không giả lập dữ liệu trường. Dữ liệu mẫu nếu có được tách rõ khỏi dữ liệu chính thức; thiết kế ở cả tiếng Việt và English. Bảng dùng vùng cuộn ngang riêng trên màn hẹp, giữ sidebar offcanvas/bottom navigation hiện có; không gây tràn toàn trang.

Ảnh nghiệm thu, kết quả thực tế và các phần chưa kiểm tra được ghi trong [báo cáo Ngày 8](../progress/day-08.md); không lưu mã OTP, mật khẩu, khóa hay email riêng trong ảnh.
