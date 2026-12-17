# Dữ liệu demo phát triển Ngày 9–12

## Bổ sung thời khóa biểu minh họa Ngày 12

Sau migration 013 và seeder giáo viên Ngày 12, chạy trong `backend/`:

```powershell
$env:APP_ENV = 'development'
$env:THPT_SEED_DEMO = '1'
& 'C:\xampp1\php\php.exe' database/seeds/demo-timetables-day12.php
```

Script chỉ chạy CLI trên host loopback với database `thpt_management` hoặc schema tạm đang được sở hữu bởi `test-db-run.php`. Lịch mẫu gọi trực tiếp nghiệp vụ kiểm tra, tạo nháp và công bố, có khóa giao dịch và kiểm tra trùng như API. Nếu có lịch đã tồn tại, dữ liệu bị sửa hoặc xung đột, script không ghi đè. Nếu một bản nháp được tạo nhưng chưa công bố do lỗi hoặc xung đột phát sinh, kết quả báo `pending_review`; lần chạy lại không tự công bố bản nháp có thể đã được người dùng chỉnh sửa. Cần xem và xử lý thủ công bản nháp đó.

Lần chạy development ngày 15/12/2026 tạo **9 khung tiết và 60 tiết đã công bố**, từ 14/12 đến 25/12/2026, cho 10A1, 11A1 và 12A1. Mỗi lớp có sáu môn Toán, Ngữ văn, Tiếng Anh, Vật lý, Hóa học và Sinh học; mỗi môn dùng phân công và phòng hợp lệ. Lần chạy lại tạo 0 bản ghi, không có bản nháp chờ; đối chiếu khoảng giờ thực tế không phát hiện trùng lớp, giáo viên hoặc phòng.

Vì cấu trúc audit yêu cầu một actor hợp lệ, các tiết seed được ghi `created_by` và `actor_user_id` là tài khoản demo Giáo vụ `demo.academic`; ghi chú từng tiết nêu rõ **seed CLI**. Đây là tác vụ seed tự động, không phải khẳng định giáo viên/nhân viên đó đã tự thao tác. Không thay đổi thông tin đăng nhập của tài khoản này.

## Bổ sung giáo viên bộ môn Ngày 12

Chạy trong `backend/`, sau migration 011–012, với hai biến `APP_ENV=development` và `THPT_SEED_DEMO=1`:

```powershell
$env:APP_ENV = 'development'
$env:THPT_SEED_DEMO = '1'
& 'C:\xampp1\php\php.exe' database/seeds/demo-subject-teachers-day12.php
```

Seeder chỉ hoạt động qua CLI trên database development loopback `thpt_management` hoặc schema tạm đang được sở hữu bởi `test-db-run.php`. Bốn tài khoản mới `demo.literature`, `demo.physics`, `demo.chemistry`, `demo.biology` chỉ có vai trò giáo viên bộ môn. GV Ngữ văn là hồ sơ hư cấu mới; ba tài khoản còn lại liên kết hồ sơ mẫu Vật lý/Hóa/Sinh chưa có tài khoản. Không thay đổi quyền hay thông tin bảo mật của bảy tài khoản cũ và không gửi email. Mật khẩu ngẫu nhiên chỉ lưu tại `backend/storage/private/dev-day12-users.local.json` trên máy phát triển, đã được Git bỏ qua; không sao chép vào báo cáo.

Sau lần chạy đầu: **7 hồ sơ giáo viên, 18 phân công bộ môn**, gồm 12 phân công mới cho bốn môn Ngữ văn/Vật lý/Hóa/Sinh ở các lớp 10A1, 11A1, 12A1 trong học kỳ hiện hành. Chạy lại không thêm hoặc ghi đè dữ liệu. Thử nghiệm trên database riêng xác nhận giữ vai trò và mật khẩu cũ, không khôi phục phân công đã ngừng hay thay đổi trạng thái giáo viên đã chỉnh sửa; từ chối môi trường production. Các con số ở mục Ngày 11 bên dưới là ảnh chụp trước bổ sung này.

## Bổ sung Ngày 11

Sau migration 011–012, chạy seed bổ sung từ `backend/` với `APP_ENV=development` và `THPT_SEED_DEMO=1` như bên dưới:

```powershell
& 'C:\xampp1\php\php.exe' database/seeds/demo-classes-day11.php
```

Script chỉ chạy CLI với host loopback, database `thpt_management` hoặc schema tạm đang được sở hữu bởi `test-db-run.php`. Script khóa giao dịch chung, dùng marker `demo11:` và không ghi đè bản ghi đã tồn tại. Hai hồ sơ hư cấu `D11-HS016` và `D11-HS017` được để chưa xếp lớp để thực hành. Các lớp 10A2, 11A2, 12A2 được bổ sung khi không xung đột; không di chuyển học sinh có lớp. Chỉ bổ sung phân công khi giáo viên có môn chính và role bộ môn phù hợp, không cấp thêm role hoặc tạo tài khoản. Ở thời điểm kết thúc Ngày 11, GV004–GV006 chưa liên kết tài khoản có role bộ môn; GV002 chỉ có role chủ nhiệm. Bốn môn còn thiếu đã được bổ sung bằng seeder riêng của Ngày 12 như mô tả ở trên, không nâng quyền tài khoản cũ.

Kết quả local sau seed: **6 lớp, 17 học sinh, 13 xếp lớp, 6 phân công bộ môn và 2 phân công chủ nhiệm**. HS001 vẫn thuộc 11A1, chủ nhiệm GV002. Seed thêm 3 lớp, 2 học sinh chưa xếp lớp và 5 phân công; chạy lại không thêm. Trên DB test riêng, thử sửa tên lớp, vô hiệu phân công và xóa học sinh mẫu rồi chạy lại: các thay đổi đều được giữ; fixture đã dọn, không xóa database test. Mỗi bản ghi seed có marker để nhận diện; seed CLI không mạo nhận người dùng làm tác giả trong bảng nhật ký thao tác API.

Đây là dữ liệu **hư cấu**, chỉ phục vụ phát triển cục bộ, không phải hồ sơ thật hoặc dữ liệu chính thức của trường. Dữ liệu còn lại sau các bài kiểm thử; fixture kiểm thử dùng cơ sở dữ liệu riêng và được dọn riêng. Thông tin liên hệ mẫu dùng miền `example.invalid`, không thay địa chỉ xác thực tài khoản. Không gửi email hoặc OTP.

## Cách chạy

Sau khi cấu hình database local và chạy migration đến 010, từ `backend/` trên PowerShell:

```powershell
$env:APP_ENV = 'development'
$env:THPT_SEED_DEMO = '1'
& 'C:\xampp1\php\php.exe' database/seeds/demo-profile-data.php
& 'C:\xampp1\php\php.exe' database/seeds/demo-student-guardian-data.php
```

Các script chỉ chạy bằng CLI khi hai biến trên được khai báo; host phải là loopback và tên database phải là `thpt_management` hoặc schema tạm đang được sở hữu bởi `test-db-run.php` với `APP_ENV=test`. Không hỗ trợ seed từ HTTP. Chỉ chạy với môi trường phát triển đã xác minh; không dùng trên production.

Script sử dụng transaction và khóa seed; tra cứu user/role theo username, không tạo hay đổi tài khoản, mật khẩu, quyền, Google OAuth hoặc thiết lập 2FA. Bản ghi đã tồn tại không bị ghi đè. Marker `demo09:` trong `catalog_seed_state` xác định các bản ghi/quan hệ do script tạo; nếu mã phổ biến đã bị dùng thì thử mã tiền tố `D9-`, nếu cả hai xung đột thì bỏ qua và thông báo. Nếu tài khoản đã liên kết hồ sơ khác không do script tạo, script bỏ qua để bảo toàn hồ sơ. Các quan hệ đã được tạo/nhận diện không tự tạo lại khi người dùng xóa về sau.

Seeder Ngày 10 là phần bổ sung độc lập sau seeder Ngày 9. Chỉ những hồ sơ đã đánh dấu `demo09:` hoặc mới tạo với mã `D10-` được bổ sung, không sửa hồ sơ người dùng khác; mã đang trùng thì bỏ qua. Marker `demo10:` ghi nhận từng hồ sơ, quan hệ, xếp lớp và lần bổ sung trường. Chỉ điền trường đang trống một lần; nếu người dùng về sau xóa nội dung hoặc xóa/vô hiệu hóa liên kết thì chạy lại không tái tạo hay khôi phục. Lớp và xếp lớp dựa trên khóa ngoại và lớp demo đã có của năm hiện hành, không lưu trùng tên lớp vào hồ sơ.

Chỉ khi cả năm và kỳ hiện hành đều chưa được chọn, script có thể chọn năm đang hoạt động chứa ngày hiện tại và học kỳ phù hợp; nếu trước đó đã có lựa chọn thì không thay đổi. Nếu chưa có năm phù hợp, script không bịa năm hoặc bắt buộc thiết lập hiện hành. Seeder tận dụng danh mục đã có; chạy seeder Ngày 8 trước nếu cần bổ sung năm và học kỳ.

## Bộ dữ liệu sau seed Ngày 10 (lịch sử, trước bổ sung Ngày 11)

| Loại dữ liệu | Tổng số |
|---|---:|
| Năm học / học kỳ | 2 / 4 |
| Môn học / phòng học | 10 / 7 |
| Giáo viên / lớp | 6 / 3 |
| Học sinh / phụ huynh | 15 / 9 |
| Liên kết phụ huynh–học sinh / xếp lớp | 16 / 13 |

| Tài khoản | Hồ sơ hư cấu |
|---|---|
| `demo.subject` | GV001 — Nguyễn Văn Minh, Toán |
| `demo.homeroom` | GV002 — Trần Thị Lan, Ngữ văn; lớp chủ nhiệm mẫu 11A1 |
| `demo.teacher` | GV003 — Lê Hoàng Nam, Tiếng Anh; lớp chủ nhiệm mẫu 12A1; giữ cả hai vai trò đã cấp |
| `demo.student` | HS001 — Nguyễn Minh Anh, lớp mẫu 11A1 |
| `demo.guardian` | PH001 — Nguyễn Văn An, quan hệ cha với HS001 |

PH001 hiện có hai con em mẫu có liên kết hiệu lực; HS001 có hai người liên hệ mẫu. Trạng thái hồ sơ học sinh mẫu gồm 13 đang học, 1 bảo lưu và 1 chuyển trường. Các địa chỉ và email liên hệ là hư cấu, không thay email xác thực, không có hồ sơ sức khỏe nhạy cảm hay giấy tờ định danh thật. Hai hồ sơ bảo lưu/chuyển trường không bị tự xếp vào lớp hiện tại.

Ban Giám hiệu và Giáo vụ sử dụng dữ liệu chung và quyền đã được cấp, không có quyền quản trị đặc biệt do seed thêm. Ngoài các hồ sơ trên có thêm hồ sơ và quan hệ hư cấu tối thiểu để chuẩn bị cho các ngày sau; không có điểm số, lịch học, chuyên cần hoặc báo cáo giả.

## Kết quả xác minh

Seeder Ngày 10 chạy trên DB test riêng và DB phát triển: lần đầu thêm 9 học sinh, 6 phụ huynh, 7 xếp lớp và 13 liên kết; lần hai không phát sinh bản ghi. Trên DB test, kiểm tra giữ email đã sửa, địa chỉ đã xóa về NULL, quan hệ đã kết thúc và quan hệ đã xóa: PASS. Kiểm tra trước/sau seed DB phát triển với bảng users, user_roles, auth_identities và user_security_settings không đổi. Các tài khoản liên kết GV001/GV002/GV003/HS001/PH001 và PH001 là cha HS001 được đối chiếu lại. Không ghi thông tin xác thực trong tài liệu.

## Dữ liệu đề xuất lịch dạy minh họa Ngày 13

Sau migration 014, chạy `database/seeds/demo-schedule-requests-day13.php` từ backend với `APP_ENV=development` và `THPT_SEED_DEMO=1`. Script chỉ cho phép DB local `thpt_management` hoặc schema tạm đang được sở hữu bởi `test-db-run.php`, dùng transaction và marker `demo13:request:*`; chạy lại không tạo trùng hay ghi đè nội dung đã chỉnh sửa. Chỉ dùng dữ liệu hư cấu, không thay đổi user/mật khẩu/OAuth/OTP và không gửi thư.

Lần chạy dev tạo 10 đề xuất: 3 DRAFT (gồm hai mẫu xung đột), một SUBMITTED, một REVISION_REQUIRED, một PENDING_APPROVAL, một APPROVED, một REJECTED, một WITHDRAWN và một PUBLISHED. Hai đề xuất nháp minh họa xung đột chưa công bố; cả hai phát hiện trùng giáo viên/phòng. Lịch đã công bố tăng từ 60 lên 61: 60 lịch trước được giữ, một tiết mới được seed qua service lịch; không phát hiện xung đột trong 61 tiết công bố. Có sẵn đề xuất chờ Giáo vụ và Ban Giám hiệu để thực hành.

History demo dùng `actor_user_id=NULL`, `action=seed_example` và comment nêu rõ do seed CLI, không giả mạo hành động người thật. Bảng lịch cũ yêu cầu actor không null nên tiết seed công bố ghi actor kỹ thuật `demo.academic` với ghi chú seed CLI; đây không phải khẳng định tài khoản đó đã thao tác. Thử trên database test riêng với ba trường hợp đủ hồ sơ: chạy lại không ghi đè lý do/trạng thái đã sửa; bảy trường hợp không đủ hồ sơ test được bỏ qua; test fixture đã dọn. Trên dev, 10/10 trường hợp được tạo và lần chạy lại thêm 0.

## Chuyên cần Ngày 15

Sau migration 015, đặt `APP_ENV=development`, `THPT_SEED_DEMO=1`, chạy `php database/seeds/demo-attendance-day15.php` từ `backend/`. Seeder chỉ nhận lịch hư cấu đánh dấu từ Ngày 12, đã công bố và đã đến giờ; lấy danh sách từ xếp lớp đúng ngày. Lần chạy lại không sửa sổ đã có và luôn chừa ít nhất tiết đủ điều kiện mới nhất theo mỗi lớp để thực hành. Actor `demo.academic` đại diện tác vụ CLI. Không tạo hay cập nhật tài khoản, không thay OAuth/OTP/SMTP. Trên môi trường test, dùng chuỗi tái tạo trong [kiểm kê cleanup](test-cleanup.md).

## Sổ điểm và nhận xét Ngày 16–17

Sau migration 017, với `APP_ENV=development` và `THPT_SEED_DEMO=1`, chạy lần lượt [seed sổ điểm](../../backend/database/seeds/demo-gradebooks-day16.php) (nếu chưa có) và [seed nhận xét](../../backend/database/seeds/demo-grade-comments-day17.php) từ backend. Dùng bộ xếp lớp, phân công và thời khóa biểu demo còn hiệu lực; nhận xét chừa các học sinh chưa nhập và bỏ qua sổ đã có bản ghi nhận xét, kể cả mục đã xóa nội dung. Actor demo là tài khoản kỹ thuật đại diện tác vụ seed. Không tạo thêm tài khoản hay thay điểm cũ. [Kết quả và ảnh mẫu](../progress/day-17.md).
