# Tổng kết Ngày 14/30 — Thời khóa biểu, phòng học và kiểm kê

**15/12/2026 — CHƯA HOÀN THÀNH toàn bộ.** Giao diện và các kiểm thử chính đã thực hiện; 14 database kiểm thử cũ còn được runner tham chiếu cố định nên chưa đủ căn cứ xóa an toàn. Chi tiết: [báo cáo Ngày 14](docs/progress/day-14.md).

## Đã thực hiện

- Giao diện lịch học/lịch dạy theo ngày, tuần và chi tiết tiết; lọc năm học/học kỳ, chuyển con em có liên kết, tiếng Việt/English và mobile. Phòng hiển thị theo quyền, không coi việc thiếu lịch công bố là xác nhận phòng trống.
- Dashboard dùng dữ liệu thật. Build cuối giảm chunk JavaScript chính từ **558,07 kB xuống 430,39 kB**; không bỏ kiểm tra quyền, OAuth hay OTP. Đã sửa CSS bị thiếu khi truy cập trực tiếp trang lịch phòng.
- Kiểm kê 37 schema, giữ database chính và 14 database test cũ, xây utility database tạm có khóa và preview. Đã chụp lại ảnh lịch sử Ngày 13 bị trùng. [Kiểm kê và cách sử dụng](docs/database/test-cleanup.md).
- Đã chuyển kiểm thử backend Ngày 2–6 và 8–13 sang schema tạm; các bộ kiểm thử đạt và schema tự dọn. Các runner UI/seeder cũ vẫn chưa chuyển hết.
- Đã chạy UI thao tác Ngày 8–10 trên schema tạm: 16, 10 và 10 kiểm tra PASS, không ghi đè ảnh nghiệm thu cũ.
- Đã chạy UI thao tác Ngày 11–13 trên schema tạm: 11, 9 và 14 kiểm tra PASS, fixture và schema đã dọn.
- Dữ liệu chính sau thử nghiệm: 11 tài khoản demo, 7 giáo viên, 17 học sinh, 18 phân công, 61 tiết đã công bố và 10 đề xuất. Không thay đổi cấu hình OAuth, OTP, SMTP hoặc mật khẩu.

## Kiểm thử

| Hạng mục | Kết quả | Trạng thái |
|---|---|---|
| UI thời khóa biểu Ngày 14 | 24 kiểm tra; học sinh, giáo viên, kiêm nhiệm, phụ huynh, mobile và English | PASS |
| Tiết tiếp theo | Đồng hồ giả lập đi qua giờ bắt đầu và tự chuyển tiết kế tiếp | PASS |
| 11 tài khoản | 22 kiểm tra đăng nhập/vai trò và xem lịch | PASS |
| Lịch phòng | Giáo vụ 200; học sinh/phụ huynh/giáo viên 403; kiểm tra không lộ ghi chú riêng | PASS trong phạm vi đã kiểm tra |
| Backend | Auth 173, Google mock 45, OTP hộp thư test 43, lịch 52, đăng ký/duyệt 64 | PASS |
| UI hồi quy | Dashboard 55, Google mock 18, OTP mock 26 | PASS |
| Build, lint, health, migration | Build thành công; 65 PHP lint; 4 health HTTP 200; migration test xác minh | PASS |
| Utility DB tạm | Tự dọn, giữ khi lỗi, từ chối khi đang chạy và hai lượt song song | PASS đối với test tương thích |
| Runner cũ, toàn bộ tệp dư thừa | Chưa chuyển các runner hardcode, chưa kiểm kê hết tệp; chưa xóa 14 database cố định | CHƯA HOÀN THÀNH |
| Kế hoạch 30 ngày | Tệp biến mất trong lúc làm việc; đã hỏi người dùng trước khi khôi phục | CHỜ XÁC NHẬN |
| Google và Gmail thật trong phiên này | Không thực hiện lại; không có thư thật được gửi | CHƯA KIỂM TRA LẠI |

[11 ảnh giao diện](docs/progress/day-14/giao-dien/) · [Thiết kế](docs/design/schedule-views.md) · [Báo cáo đầy đủ](docs/progress/day-14.md).

## Việc còn lại và Ngày 15

Chuyển từng runner cũ sang database tạm, kiểm thử tái tạo/cleanup, tiếp tục kiểm kê tệp và chạy các hồi quy còn thiếu trước khi đánh dấu Ngày 14 hoàn thành. Ngày 15 theo kế hoạch: **điểm danh và thống kê chuyên cần**; chưa triển khai trong phiên này.
