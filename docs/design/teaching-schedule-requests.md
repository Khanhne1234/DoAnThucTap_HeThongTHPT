# Thiết kế đăng ký lịch dạy — Ngày 13

Kế thừa [Design System V1](design-system.md): navy, xanh dương, nền sáng, Inter, biểu tượng Lucide, bảng và form đã có. Giáo viên có danh sách riêng và form tạo/sửa; Giáo vụ rà soát và công bố; Ban Giám hiệu phê duyệt/từ chối. Chi tiết hiển thị lịch cũ khi có, đề xuất mới, kết quả kiểm tra và lịch sử. Bộ lọc cùng trạng thái rỗng/lỗi dùng dữ liệu thực từ API; không dùng frontend làm nguồn cấp quyền.

Mobile giữ sidebar/bottom navigation sẵn có, tránh tràn trang; bảng có vùng cuộn riêng. Việt/English dùng i18n hiện tại. Rà soát $unslop: màu V1, khoảng cách thống nhất, icon cùng bộ, không glow/emoji hoặc số liệu giả. Đã xem ảnh desktop và mobile thực tế; không tuyên bố khớp pixel-perfect. [Minh chứng Ngày 13](../progress/day-13/giao-dien/) dùng dữ liệu hư cấu; ảnh công bố thành công được chụp từ thao tác UI trên DB test riêng, các trạng thái còn lại là dữ liệu demo hoặc modal chưa xác nhận.

## Định hướng rà soát unslop

- **Sản phẩm:** quy trình đăng ký và phê duyệt tiết dạy cho giáo viên và nhà trường.
- **Tính cách:** rõ ràng, điềm tĩnh, đáng tin cậy.
- **Ngữ cảnh:** lịch học và hồ sơ nghiệp vụ của THPT Tự Do.
- **Điểm nhấn:** trạng thái đề xuất và kết quả kiểm tra xung đột có ý nghĩa.
- **Nhận diện:** sidebar navy cùng dấu chọn vàng theo V1.
