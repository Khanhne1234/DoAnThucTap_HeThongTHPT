# Kiểm kê và vòng đời CSDL kiểm thử

## Phạm vi và phương pháp

Ảnh chụp kiểm kê ngày 15/12/2026, MariaDB local XAMPP trên cổng 3306. Số byte là tổng `DATA_LENGTH + INDEX_LENGTH` từ `information_schema.TABLES`, **ước lượng logic**, không phải dung lượng tệp đĩa/backup; số bảng bao gồm bảng và view theo `information_schema`. Số liệu và kết nối có thể thay đổi sau thời điểm kiểm tra.

Không xóa `thpt_management`, các schema hệ thống, dự án khác, tệp cấu hình, mật khẩu, backup, migration, seed hoặc mã kiểm thử. Không suy luận schema có thể xóa chỉ từ tên. Không có CSDL cố định nào đã bị xóa trong đợt kiểm kê. Khi quét, ngoài năm luồng Daemon, chỉ thấy kết nối truy vấn tới `thpt_management`; đây là ảnh chụp nhất thời, **không chứng minh các runner đã dừng** hoặc không thể kết nối lại.

## Schema dự án THPT

Tất cả đều **GIỮ**: schema chính chứa dữ liệu thực/dùng thử; các schema test cũ có tên cố định trong runner và chưa được chứng minh khôi phục đầy đủ, bao gồm mọi dữ liệu người dùng có thể đã sửa. Migration có thể xây lại cấu trúc, còn tái tạo đúng nội dung và trạng thái kiểm thử không được đảm bảo. Tài liệu và runner dưới đây là các tham chiếu chính; seed demo có thể có nhiều phụ thuộc dữ liệu trước đó.

| Schema | Byte | Số bảng/view | Công dụng / tham chiếu | Quyết định |
|---|---:|---:|---|---|
| `thpt_management` | 1.900.544 | 46 | CSDL chính; ứng dụng và migration | Giữ tuyệt đối |
| `thpt_day03_test` | 1.409.024 | 41 | `backend/tests/day-03.php`, `day-05-google.php` | Giữ |
| `thpt_day06_test` | 1.409.024 | 41 | `backend/tests/day-06-*`, `day-08-*`, frontend `day-08-catalog-ui.cjs` | Giữ |
| `thpt_day09_seed_test` | 1.032.192 | 28 | `backend/database/seeds/demo-profile-data.php` | Giữ |
| `thpt_day09_test` | 1.409.024 | 41 | `backend/tests/day-09-*`, frontend `day-09-teachers-ui.cjs` | Giữ |
| `thpt_day10_seed_test` | 1.130.496 | 32 | `demo-profile-data.php`, `demo-student-guardian-data.php` | Giữ |
| `thpt_day10_test` | 1.409.024 | 41 | `backend/tests/day-10-*` | Giữ |
| `thpt_day10_ui_test` | 1.130.496 | 32 | `backend/tests/day-10-fixture.php`, frontend `day-10-profiles-ui.cjs` | Giữ |
| `thpt_day11_assign_test` | 1.409.024 | 41 | `backend/tests/day-11-assign*`, frontend `day-11-operations-ui.cjs` | Giữ |
| `thpt_day11_classes_test` | 1.409.024 | 41 | `backend/tests/day-11-classes-*` | Giữ |
| `thpt_day11_seed_test` | 1.409.024 | 41 | `backend/database/seeds/demo-classes-day11.php` | Giữ |
| `thpt_day12_seed_test` | 1.703.936 | 44 | `demo-timetables-day12.php`, `demo-subject-teachers-day12.php` | Giữ |
| `thpt_day12_test` | 1.802.240 | 46 | `backend/tests/day-12-*`, frontend `day-12-operations-ui.cjs` | Giữ |
| `thpt_day13_http_test` | 1.802.240 | 46 | `backend/tests/day-13-*`, frontend `day-13-operations-ui.cjs` | Giữ |
| `thpt_day13_seed_test` | 1.900.544 | 46 | `backend/database/seeds/demo-schedule-requests-day13.php` | Giữ |

Các đường dẫn seed đầy đủ nằm trong `backend/database/seeds/`; tham khảo thêm [demo-data.md](./demo-data.md). Một số runner và seeder vẫn bắt buộc chính xác tên schema, do đó **không** chạy chúng qua utility mới cho đến khi đã sửa và kiểm thử tính tương thích. Không tự ý xóa rồi kỳ vọng các runner cũ tạo lại được.

Kiểm đếm chỉ đọc bổ sung cho năm schema seed: Ngày 9 có 26 dòng, Ngày 10 có 90, Ngày 11 có 60, Ngày 12 có 411 và Ngày 13 có 421 dòng trên các bảng đã kiểm; dữ liệu seed 12/13 có cả tài khoản, giáo viên, lớp, phân công và tiết học. Chưa chứng minh khôi phục nguyên trạng các bản ghi hoặc mật khẩu đã thay đổi, vì vậy giữ nguyên cả năm.

## Schema hệ thống và các dự án khác

Không xác định được quyền sở hữu hoặc mục đích chính xác của schema ngoài THPT chỉ từ tên. Không thấy lý do để thay đổi chúng; tất cả **GIỮ**. Bảng sau thể hiện toàn bộ schema còn lại trong cùng ảnh chụp, không phải đề xuất xóa:

| Schema | Byte | Số bảng/view | Nhận định |
|---|---:|---:|---|
| `information_schema` | 212.992 | 79 | Hệ thống MariaDB |
| `mysql` | 5.037.990 | 31 | Hệ thống MariaDB |
| `performance_schema` | 0 | 52 | Hệ thống MariaDB |
| `phpmyadmin` | 409.600 | 19 | phpMyAdmin |
| `baitap_tuan5` | 294.912 | 12 | Ngoài dự án; chưa xác minh |
| `cm_khanh` | 1.064.960 | 29 | Ngoài dự án; chưa xác minh |
| `csdl1` | 16.384 | 1 | Ngoài dự án; chưa xác minh |
| `do_min` | 98.304 | 2 | Ngoài dự án; chưa xác minh |
| `internship_portfolio` | 294.912 | 7 | Ngoài dự án; chưa xác minh |
| `lab07_module4` | 475.136 | 19 | Ngoài dự án; chưa xác minh |
| `labm4_banhang` | 98.304 | 4 | Ngoài dự án; chưa xác minh |
| `labm4_detai` | 163.840 | 7 | Ngoài dự án; chưa xác minh |
| `labm4_sanpham` | 49.152 | 2 | Ngoài dự án; chưa xác minh |
| `labm4_thuvien` | 163.840 | 6 | Ngoài dự án; chưa xác minh |
| `neonshop` | 1.556.480 | 27 | Ngoài dự án; chưa xác minh |
| `news_classifier_db` | 98.304 | 3 | Ngoài dự án; chưa xác minh |
| `qlchlinhkiendientu` | 540.672 | 11 | Ngoài dự án; chưa xác minh |
| `qlsanpham` | 49.152 | 2 | Ngoài dự án; chưa xác minh |
| `qlsinhvien` | 49.152 | 2 | Ngoài dự án; chưa xác minh |
| `shopgreen` | 851.968 | 20 | Ngoài dự án; chưa xác minh |
| `student_db` | 16.384 | 1 | Ngoài dự án; chưa xác minh |
| `veggie` | 851.968 | 21 | Ngoài dự án; chưa xác minh |

## Utility thử nghiệm mới, dùng riêng cho runner nhận cấu hình qua môi trường

Tệp [test-db-run.php](../../backend/tests/test-db-run.php) có ba lệnh `run`, `preview`, `cleanup`. `run` tạo đúng một schema mới `thpt_tmp_<24 ký tự hex ngẫu nhiên>`, giữ khóa MariaDB cho lượt đó, lưu chứng cứ sở hữu ngẫu nhiên trong vùng private đã `.gitignore` bảo vệ, sau đó chạy migration hiện tại và chạy lệnh con với `THPT_DB_DATABASE` trỏ vào schema mới. Chỉ chạy các test **đã kiểm tra thật sự đọc biến này**; utility không thể ép một chương trình bỏ qua tên CSDL hardcode.

Trên Windows, ví dụ một lệnh kiểm tra đơn giản (thay đường dẫn PHP nếu XAMPP ở chỗ khác):

```powershell
$env:APP_ENV = 'test'
& C:/xampp1/php/php.exe backend/tests/test-db-run.php run -- C:/xampp1/php/php.exe -r 'exit(0);'
```

Lệnh xuất `RUN_ID` và đường dẫn log private, không xuất mã chứng minh sở hữu. Test và migration cùng thành công: utility kiểm tra marker, trạng thái và kết nối, sau đó xóa **đúng** schema do chính lượt đó tạo; log và chứng cứ private được giữ. Test lỗi: schema và log được giữ lại. Không đưa mật khẩu, token hay OTP vào đối số hoặc log; thư mục private được Git bỏ qua nhưng quyền truy cập đĩa phụ thuộc cấu hình Windows. Migration của các lượt utility được tuần tự hóa vì runner migration hiện tại dùng khóa chung. Runner ngoài utility vẫn có thể chiếm khóa đó và khiến lượt mới thất bại an toàn, giữ lại database để kiểm tra.

Xem trước và chỉ định rõ run cần xử lý:

```powershell
$env:APP_ENV = 'test'
& C:/xampp1/php/php.exe backend/tests/test-db-run.php preview RUN_ID
& C:/xampp1/php/php.exe backend/tests/test-db-run.php cleanup RUN_ID --execute
```

Schema của test thất bại không bị xóa theo mặc định. Chỉ sau khi đã đọc log private và quyết định không cần giữ schema cho chẩn đoán, dùng thêm `--discard-failed`; log vẫn được giữ. `preview` không xóa. Chương trình từ chối ID không hợp lệ, thiếu chứng cứ, marker sai, test đang giữ khóa, kết nối còn hoạt động, host không phải loopback, tài khoản thiếu quyền `PROCESS`, hoặc thiếu `APP_ENV=test`. Nếu tiến trình dừng đột ngột khi trạng thái còn `active`, không có đường xóa tự động; điều tra thủ công, không xóa dựa trên tên.

Các khóa là cơ chế phối hợp giữa các lượt dùng utility, không ngăn chương trình bên ngoài không hợp tác tạo kết nối vào đúng thời điểm kiểm tra; chỉ sử dụng utility trên máy local tin cậy. Các runner cũ cần được sửa để tạo schema theo từng lượt, truyền cấu hình nhất quán cho PHP/Node/server, đóng process, chạy lại hồi quy và xác minh tái tạo trước khi cân nhắc xử lý từng schema cũ. Không dùng wildcard để dọn.

### Backend Ngày 8–10 đã hỗ trợ schema tạm

Chạy từ `backend/`, thay `08` bằng `09` hoặc `10`:

```powershell
$env:APP_ENV = 'test'
& C:/xampp1/php/php.exe tests/test-db-run.php run -- node tests/day-08-10-isolated.cjs 08
```

Runner xác nhận marker sở hữu và khóa, chạy server riêng rồi đóng server; Ngày 8 dùng hộp thư giả. Đã kiểm thử Ngày 8: 49, Ngày 9: 38, Ngày 10: 56 PASS và tự dọn schema từng lượt. Để chạy test UI thao tác, cấu hình `THPT_PLAYWRIGHT_PACKAGE` theo môi trường rồi thêm `--ui` sau mã ngày; UI Ngày 8: 16, Ngày 9: 10, Ngày 10: 10 PASS, ảnh Ngày 8 ghi tạm. Một số runner UI và seeder khác vẫn còn phụ thuộc các database cố định; các database này vẫn phải giữ cho đến khi mọi phụ thuộc được xác minh và chuyển đổi.

### Backend schema và xác thực Ngày 2–6

Từ `backend/`, với `$env:APP_ENV = 'test'`:

```powershell
& C:/xampp1/php/php.exe tests/test-db-run.php run -- C:/xampp1/php/php.exe tests/day-02.php
& C:/xampp1/php/php.exe tests/test-db-run.php run -- C:/xampp1/php/php.exe tests/auth-per-run.php
```

Schema Ngày 2 đạt 17 PASS; bộ xác thực chạy Auth 173, Google giả lập 45 và OTP hộp thư giả 43 PASS. Server, session và hộp thư test thuộc riêng lượt chạy; schema tự dọn. Guard đối chiếu marker và khóa, từ chối database chính, marker sai và server không thuộc lượt test. Không gửi Gmail thật.

### Backend Ngày 11–13 đã hỗ trợ schema tạm

Từ `backend/`, với `$env:APP_ENV = 'test'`, chạy từng lệnh sau:

```powershell
& C:/xampp1/php/php.exe tests/test-db-run.php run -- node tests/day-11-classes-http.cjs
& C:/xampp1/php/php.exe tests/test-db-run.php run -- node tests/day-11-assignments-http.cjs
& C:/xampp1/php/php.exe tests/test-db-run.php run -- node tests/day-12-http.cjs
& C:/xampp1/php/php.exe tests/test-db-run.php run -- node tests/day-13-http.cjs
```

Bốn runner dùng server cổng ngẫu nhiên và kiểm tra marker sở hữu trước khi thao tác. Kiểm thử lần lượt 25, 41, 52 và 64 PASS; schema và server riêng được dọn. Chế độ test cố định cũ vẫn hoạt động. Các seeder và những phụ thuộc còn lại vẫn cần xem xét trước khi xóa database cố định.

UI thao tác Ngày 11–13 cũng đã có chế độ schema tạm: với `APP_ENV=test` và `THPT_PLAYWRIGHT_PACKAGE` được cấu hình, chạy utility từ `backend/` với lệnh con `node ../frontend/tests/day-11-operations-ui.cjs` (hoặc `day-12-operations-ui.cjs`, `day-13-operations-ui.cjs`). Kết quả lần lượt 11, 9, 14 PASS; PHP/Vite mở cổng riêng, schema và fixture được dọn. Mặc định không ghi lại ảnh cũ; chỉ ghi khi `THPT_UPDATE_EVIDENCE=1`.

## Kiểm thử utility đã thực hiện

| Thao tác | Kết quả |
|---|---|
| PHP lint | PASS |
| Lượt tạo schema mới, migration, test thành công và tự dọn | PASS; đã kiểm tra lại sau khi thêm yêu cầu `PROCESS` |
| Lượt test chủ động trả lỗi | PASS: schema được giữ, log private tồn tại |
| Xem trước và thử dọn schema lỗi theo mặc định | PASS: thấy trạng thái lỗi, từ chối xóa |
| Dọn đúng schema lỗi do thử nghiệm trên tự tạo với `--discard-failed` | PASS: schema được dọn, log giữ lại |
| Truyền tên `thpt_management` làm ID | PASS: từ chối ID không hợp lệ |
| Runner cũ chạy trên tên schema ngẫu nhiên | Backend Ngày 2–6 và 8–13 đã chuyển và kiểm thử; các runner UI/seeder còn lại chưa chuyển hết |
| Cleanup khi một lượt đang chạy | PASS: khóa từ chối thao tác |
| Hai lượt utility đồng thời | PASS sau khi thêm khóa điều phối migration; hai database độc lập được tự dọn. Lần thử trước khi sửa có một lượt timeout ở khóa migration cũ, được giữ rồi dọn đúng lượt sau khi lưu log |

Không schema cố định nào bị xóa trong các kiểm thử trên.
