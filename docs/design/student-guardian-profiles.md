# Thiết kế hồ sơ học sinh và người giám hộ — Ngày 10

## Hướng thiết kế

- **Sản phẩm:** tra cứu và quản lý hồ sơ học sinh, người giám hộ trong hệ thống THPT Tự Do.
- **Tính cách:** dễ đọc, rõ quyền truy cập, phù hợp môi trường nhà trường.
- **Bối cảnh:** kế thừa Dashboard V1 và danh mục/hồ sơ giáo viên; nền sáng, sidebar navy, Inter và các bảng dữ liệu có viền nhẹ.
- **Điểm nhấn:** thông tin hồ sơ và các mối quan hệ thực tế, không dùng số liệu học tập minh họa như dữ liệu thật.
- **Chi tiết nhận diện:** logo trường, cấu trúc V1 và điểm nhấn vàng tại mục điều hướng đang chọn.

Danh sách, bộ lọc, modal, trạng thái tải/lỗi/rỗng và bảng dùng lại ngôn ngữ thiết kế của danh mục và hồ sơ giáo viên. Bảng chỉ cuộn ngang trong vùng riêng; biểu mẫu và thẻ tự xếp lại trên mobile. Thông tin chi tiết dùng các nhóm cá nhân, học tập và gia đình. Phụ huynh có bộ chọn con em; giáo viên, học sinh và phụ huynh chỉ có dữ liệu được API cho phép. Các module điểm và lịch chưa phát triển vẫn được ghi rõ.

Dashboard giáo viên chủ nhiệm hiển thị lớp và sĩ số do API phân công trả về, có liên kết tới danh sách học sinh được lọc theo lớp; API kiểm tra độc lập phạm vi và thời gian hiệu lực. Dashboard học sinh và phụ huynh dùng hồ sơ thực, không gán số liệu giả.

## Rà soát unslop

Giữ palette, khoảng cách và kiểu chữ V1 đã duyệt, không thêm gradient, glow hoặc emoji. Dùng một bộ icon tuyến tính, trạng thái đi kèm chữ, chú ý tiêu đề và nhãn có thể đọc được ở Tiếng Việt/English. Ảnh minh chứng được chụp từ ứng dụng chạy với dữ liệu demo hư cấu; không xem đó là dữ liệu thật của trường. Kiểm thử trực quan cụ thể được ghi tại [báo cáo Ngày 10](../progress/day-10.md).
