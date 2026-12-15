# Giao diện thời khóa biểu — Ngày 14

## Phạm vi

Giao diện dùng Design System V1 và dữ liệu từ các API thời khóa biểu hiện có. Học sinh xem lịch của mình, giáo viên xem lịch giảng dạy hoặc lớp thuộc phạm vi được cấp, phụ huynh chọn một con em có liên kết hợp lệ. Quyền và phạm vi vẫn được backend kiểm tra, không dựa vào lựa chọn trên trình duyệt.

## Cách xem

- Chuyển **Theo tuần** hoặc **Theo ngày**, chọn ngày trong tuần, về **Hôm nay**, chuyển tuần trước hoặc sau. Năm học và học kỳ là bộ lọc dữ liệu API. Lịch theo tuần được giới hạn ở khoảng thứ Hai đến Chủ nhật.
- Lưới desktop chia tiết theo buổi sáng/chiều, đánh dấu ngày hiện tại và dùng màu viền khác nhau cho môn học. Thẻ vẫn ghi tên môn, không chỉ dựa vào màu sắc.
- Điện thoại hiển thị danh sách theo ngày và buổi để tránh tràn ngang; vẫn có thể chuyển giữa xem một ngày và xem cả tuần.
- Dòng **Tiết tiếp theo trong tuần** và viền nổi bật dùng các tiết đã công bố trong kết quả của tuần đang xem, theo giờ `Asia/Ho_Chi_Minh`. Đồng hồ trên trang cập nhật mỗi 30 giây; dữ liệu lịch được tải lại khi đổi bộ lọc hoặc tải lại trang. Không khẳng định đó là tiết tiếp theo ngoài tuần đang xem.
- Chọn một tiết để xem môn, ngày, thời gian, lớp, giáo viên, phòng và trạng thái; tòa nhà/tầng chỉ hiện khi API có dữ liệu. Ghi chú chỉ xuất hiện khi được API trả về theo quyền. Giáo vụ có quyền sửa tiếp tục sử dụng các thao tác hiện có.
- Giáo viên có quyền `SCHEDULE_REQUEST_OWN` có liên kết nhanh đến đăng ký lịch dạy. Giáo viên kiêm nhiệm chuyển giữa lịch dạy cá nhân và lớp được phép xem bằng bộ lọc lớp; không cấp thêm quyền.
- Phụ huynh đổi con em qua danh sách API liên kết; giao diện tải lại lịch cho hồ sơ được chọn. Backend vẫn xác nhận quan hệ hợp lệ.
- Danh mục phòng hiển thị thông tin thực tế; Ban Giám hiệu và Giáo vụ có quyền có thể xem lịch sử dụng ngày/tuần và chọn khung giờ. Không có lịch công bố không đồng nghĩa phòng sẵn sàng sử dụng; học sinh và phụ huynh xem thông tin phòng thuộc tiết học của mình.

## Giới hạn

- Không dùng dữ liệu mẫu cứng, không tạo API lịch giả hoặc cho phép xem lịch chưa công bố trái quyền.
- API giới hạn tối đa 1.000 tiết mỗi lượt; giao diện cảnh báo nếu kết quả bị cắt. Tên, tòa nhà hay tầng trống không được suy diễn.
- Không có lịch thì hiển thị trạng thái rỗng; lỗi API và thiếu quyền được thông báo thay vì thể hiện dữ liệu cũ là dữ liệu hiện hành.
- Chuỗi điều khiển, trạng thái và chi tiết được hỗ trợ tiếng Việt và English. Nội dung nghiệp vụ như tên môn, tên lớp và tên phòng lấy nguyên từ cơ sở dữ liệu.

## Kiểm thử

`frontend/tests/day-14-timetable-ui.cjs` sử dụng tài khoản phát triển và dữ liệu thật tại máy, không in mật khẩu. Chạy bằng Edge và Playwright theo hướng dẫn trong README; các kiểm thử chỉ đọc, không tạo hay sửa tiết học. Bộ kiểm thử kiểm tra thao tác ngày/tuần, modal, các góc nhìn, đổi con em, ngôn ngữ, lỗi runtime và độ rộng mobile. Nếu tài khoản yêu cầu OTP tương tác hoặc thiếu lịch/con em, test ghi rõ chưa kiểm tra thay vì giả lập vượt xác thực.
