# Dữ liệu danh mục học vụ

## Cấu trúc

Giữ nguyên migration cũ và các bảng nền `academic_years`, `semesters`, `subjects`, `rooms`; không tạo bản sao danh mục. Các bảng này đã có khóa chính, mã unique hoặc khóa năm/kỳ unique, và các quan hệ đến lớp/phân công có FK RESTRICT. Năm/kỳ cũ dùng `starts_on`, `ends_on`; kỳ dùng `number` 1 hoặc 2.

Migration `008_catalog_details_permissions.sql` bổ sung các bảng chi tiết một-một `academic_year_details`, `semester_details`, `subject_details`, `room_details` để lưu tên/trạng thái/thông tin mở rộng và thời điểm tạo/cập nhật mà không thay schema lịch sử. `academic_catalog_current` có duy nhất hàng id=1 tham chiếu năm và kỳ hiện hành; `permissions`, `role_permissions` và `catalog_seed_state` phục vụ quyền. Các bảng có InnoDB/utf8mb4. Bảng chi tiết không thay thế bảng gốc; bản ghi cũ thiếu chi tiết được đọc theo giá trị fallback của API.

Các hàng gốc trước migration không có timestamps có thể trả `created_at` / `updated_at` là `null` cho tới khi có chi tiết; không suy diễn thời điểm lịch sử. FK từ bảng chi tiết sang bảng gốc dùng CASCADE, còn các quan hệ lịch sử như lớp/phân công dùng RESTRICT. API không có DELETE cứng; không xóa trực tiếp bảng gốc để tránh mất các metadata chi tiết.

Cập nhật và chọn hiện hành được thực hiện trong transaction với khóa hàng singleton, nên các thao tác danh mục qua API tuần tự hóa kiểm tra và ghi. Chọn năm khác bỏ kỳ hiện hành cũ; kỳ được chọn phải thuộc năm hiện hành. Kết thúc/lưu trữ mục hiện hành bỏ cờ tương ứng, không xóa lớp, phân công hay lịch sử. Không cấp phát lịch hoặc tự gán môn.

Runner áp dụng và đối chiếu schema 002–008; seed permission ban đầu có dấu mốc, không tự cấp lại role_permission bị thu hồi khi chạy lại. Chỉ chạy runner sau khi cấu hình kết nối đúng, không sửa các file migration đã áp dụng. DDL MariaDB có thể tự commit: khi bị ngắt, chạy lại runner để xác minh các bảng đã tồn tại và tiếp tục; không hứa rollback DDL tự động.

## Dữ liệu minh họa phát triển

Script CLI `backend/database/seed-dev-catalogs.php` bổ sung tối đa hai năm, bốn học kỳ, bảy môn và năm phòng minh họa vào **database đang cấu hình**, không phải dữ liệu trường đã xác minh. Script bỏ qua bản ghi đã tồn tại hoặc mẫu xung đột thay vì ghi đè, và không tự chọn năm/kỳ hiện hành; vì vậy số được thêm tùy trạng thái cơ sở dữ liệu. Chỉ dùng trong môi trường phát triển và kiểm tra kết nối đích trước khi chạy. Đặt `APP_ENV` khác `development` để script từ chối chạy; nếu không đặt biến, script mặc định `development`.

## Sao lưu trước migration

Dừng các thao tác ghi và migration khác; sao lưu toàn bộ CSDL bằng công cụ đi kèm XAMPP, xác minh tệp kết quả. Ví dụ PowerShell tại backend trên máy phát triển:

```powershell
& 'C:\xampp1\mysql\bin\mysqldump.exe' --single-transaction --routines --triggers -h 127.0.0.1 -P 3306 -u root --result-file='storage/private/thpt-backup.sql' thpt_management
```

Nếu tài khoản DB có mật khẩu, dùng tùy chọn `-p` và nhập riêng khi chương trình yêu cầu; không ghi mật khẩu vào lệnh, tài liệu hoặc Git. Bản sao lưu chứa dữ liệu riêng và phải được giữ trong vùng private được bảo vệ; cách này không sao lưu file tài liệu hoặc cấu hình local.

## Rollback và phục hồi

Không chạy DROP, TRUNCATE, reset database hoặc xóa migration. Nếu cần quay lại mã trước Ngày 8, trước hết ngừng ghi, sao lưu và kiểm tra ảnh hưởng của dữ liệu/quyền vừa thêm. Có thể khôi phục phiên bản mã trước trong môi trường cách ly trong khi giữ nguyên bảng mở rộng, nếu đã xác minh mã đó tương thích schema; các bảng gốc không bị thay. Nếu phải phục hồi dữ liệu, phục hồi bản sao lưu vào **database tách biệt**, đối chiếu với dữ liệu hiện tại rồi thực hiện phương án khôi phục có kiểm soát. Không nhập bản cũ ghi đè trực tiếp lên DB đang sử dụng hoặc bỏ qua dữ liệu mới; việc hợp nhất/khôi phục vào hệ thống đang dùng cần quyết định của người quản trị.

Chi tiết thực hiện, kiểm thử migration và giới hạn được ghi trong [báo cáo Ngày 8](../progress/day-08.md).
