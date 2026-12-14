# Dashboard theo vai trò — tham chiếu V1

Đối chiếu với [sáu SVG và hướng dẫn V1](../progress/day-07/): học sinh, giáo viên, giáo vụ, ban giám hiệu, phụ huynh và mobile học sinh. Bố cục dùng chung sidebar/header, banner, các khu vực tổng quan, lịch hoặc công việc, thông báo và truy cập nhanh. Các giá trị nghiệp vụ chưa có API phải ở trạng thái chưa triển khai hoặc chưa có dữ liệu, không dùng số liệu mẫu.

Phiên `/api/auth/me` cung cấp người dùng và role. Góc nhìn role chỉ lọc cách hiển thị, không cấp quyền. Route `/dashboard/view/:role` hiển thị 403 khi role không thuộc phiên; các đường dẫn chưa biết hiển thị 404. Đây là bảo vệ giao diện, không thay thế HTTP 401/403 và các middleware Backend. Các endpoint đã có vẫn thực thi quyền độc lập; các endpoint nghiệp vụ tương lai phải kiểm tra cả quyền chức năng lẫn phạm vi theo [ma trận quyền](../use-cases/access-matrix.md). `/me` chưa cung cấp permission code chi tiết; chưa có permission guard theo mã chức năng để tuyên bố đã hoàn thành. Tài khoản nhiều role có các chức năng hợp lệ của từng vai trò nhưng không được mở rộng phạm vi học sinh hoặc phân công.

Ngày 7 đã đối chiếu bằng mắt cả sáu SVG với ảnh chạy desktop và mobile: giữ kết cấu, palette, logo, sidebar, header, banner, thẻ, bảng, panel thông báo, bảo mật và truy cập nhanh. Không khẳng định pixel-perfect: kích thước co giãn và các vùng dữ liệu được thay bằng trạng thái đang phát triển, thay vì tên, lịch và số liệu minh họa trên SVG. Bộ lọc năm/học kỳ và các lối tắt nghiệp vụ chưa có API được vô hiệu hóa; truy cập cài đặt tài khoản dùng chức năng thật. Bottom navigation học sinh có các mục tổng quan, lịch học, kết quả và tài khoản; chức năng chưa triển khai không thể mở.

## Rà soát unslop

- **Sản phẩm:** cổng học vụ cho nhân sự nhà trường, học sinh và phụ huynh.
- **Tính cách:** rõ ràng, điềm tĩnh, phù hợp môi trường giáo dục.
- **Ngữ cảnh:** phòng học và hồ sơ nhà trường; dùng logo thật và màu V1.
- **Điểm nhấn:** banner navy, đường nhấn vàng và các thẻ trạng thái theo bản duyệt.
- **Chi tiết nhận diện:** dấu vàng tại mục điều hướng đang chọn.

Đã rà khoảng cách, màu, Inter hỗ trợ tiếng Việt, icon Lucide, trạng thái bàn phím, responsive và nội dung rỗng; không sao chép số liệu SVG, hiệu ứng sáng/glow hay tạo hình trang trí. Bộ lọc và chức năng chưa có API được khóa. Ảnh mobile nghiệm thu được chụp theo viewport 390×844; thiết kế là responsive, không phải ảnh SVG được nhúng làm giao diện.

Thông tin nghiệm thu, mức độ đối chiếu và ảnh bản chạy xem [báo cáo Ngày 7](../progress/day-07.md). Các API tài khoản, Email OTP, Google và trang đăng nhập được tái sử dụng.
