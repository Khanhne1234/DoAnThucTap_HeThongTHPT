# Thiết kế hồ sơ giáo viên — Ngày 9

## Hướng thiết kế

- **Sản phẩm:** hồ sơ nhân sự phục vụ giáo vụ, lãnh đạo và giáo viên THPT Tự Do.
- **Tính cách:** rõ ràng, tin cậy, gần gũi với nhà trường.
- **Không gian:** thông tin học vụ đã có trong thiết kế Dashboard V1; nền sáng, sidebar navy và dữ liệu được ưu tiên đọc.
- **Điểm nhấn:** bảng hồ sơ và số liệu thống kê thật, trạng thái công tác được phân biệt bằng nhãn màu có chữ.
- **Chi tiết nhận diện:** logo THPT Tự Do, viền mảnh, nền hàng tiêu đề và điểm nhấn xanh dương đồng nhất với danh mục học vụ.

Giữ nguyên layout, header, sidebar và bộ font Inter/Noto Sans V1. Các thành phần mới tái sử dụng style danh mục: màu primary `#123A62`, nút `#1661A7`, nền `#F3F6FA`, chữ `#16324C`, viền `#DCE5EE`. Không dùng gradient trang trí hoặc emoji. Biểu mẫu chia ba nhóm cá nhân, chuyên môn, công tác; trường bắt buộc và lỗi hiển thị cạnh trường, thao tác thay đổi trạng thái có xác nhận. Ảnh hồ sơ dùng URL http(s) hoặc avatar mặc định; không tải ảnh trực tiếp lên máy chủ ở Ngày 9.

## Quyền và dữ liệu

Danh sách, thống kê và chi tiết quản trị yêu cầu quyền `TEACHERS_READ`; thao tác ghi yêu cầu `TEACHERS_WRITE`. Giáo viên có `TEACHERS_SELF` xem hồ sơ của mình; không có chức năng tự sửa trong Ngày 9. Học sinh và phụ huynh không thấy hoặc truy cập hồ sơ nhân sự. Các quyền lấy từ API và backend kiểm tra độc lập; không dựa vào localStorage. Lớp chủ nhiệm và lịch dạy trong hồ sơ hiển thị trạng thái chưa kết nối khi API chuyên biệt chưa có. Dashboard Ban Giám hiệu/Giáo vụ hiển thị tổng giáo viên từ API thống kê, không hardcode số liệu.

## Responsive và trạng thái

Ở desktop, bảng có cột mã, ảnh, tên, môn, trình độ, email, trạng thái và thao tác; vùng bảng cuộn ngang riêng khi không đủ chỗ, không làm tràn toàn trang. Mobile chuyển thẻ thống kê thành hai cột và thông tin chi tiết thành hai hoặc một cột. Có trạng thái đang tải, không có kết quả, lỗi và thử lại; dữ liệu demo hiển thị trong ảnh là dữ liệu hư cấu. UI có Tiếng Việt/English.

## Rà soát $unslop

Đã đối chiếu danh sách dấu hiệu của skill với bố cục V1: không có gradient màu/glow, emoji hoặc hiệu ứng chuyển động thừa; thông tin dùng cấp bậc chữ rõ, icon cùng bộ, khoảng cách và bề mặt kế thừa style danh mục. Quan sát ảnh thật ở desktop và mobile; sau khi thấy tên bị ngắt dòng quá hẹp đã giữ tên trên cùng một dòng và để riêng vùng bảng cuộn khi thiếu chỗ, rút nhãn cột ảnh khỏi nhãn trường URL. Không tuyên bố pixel-perfect hay tạo số liệu minh họa thay dữ liệu thật.

Ảnh minh chứng: [giao diện Ngày 9](../progress/day-09/giao-dien/). Hợp đồng và giới hạn dữ liệu: [API hồ sơ giáo viên](../api/teachers.md).
