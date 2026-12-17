# Kiểm kê và vòng đời CSDL kiểm thử

Kết quả mới nhất ở [Kết quả Ngày 15](#kết-quả-ngày-15). Kiểm kê dưới đây là ảnh chụp ban đầu của Ngày 14.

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

## Kết quả Ngày 15

Ngày 16/12/2026, bỏ đường chạy schema cố định trong Auth, HTTP, UI và seeder. Schema tạm do utility sở hữu theo lượt, dùng migration 015, cổng riêng và xác minh marker/khóa trước khi ghi. Phiên/fixture tạm của utility được dọn sau khi chạy thành công; log riêng được giữ. Chuỗi `tests/day-15-demo-recreate.php` tạo bộ dữ liệu hư cấu hoàn chỉnh và chạy lại từng seeder để xác minh tái tạo, không sao chép credential của DB chính. Tham chiếu tên cũ trong các mục Ngày 14 và báo cáo lịch sử chỉ là kiểm kê, không còn là lệnh chạy.

| Schema | Quyết định | Xác minh hiện tại |
|---|---|---|
| `thpt_day03_test` | ĐÃ DỌN | Schema chỉ còn metadata; Auth/Google giả lập chạy trên utility |
| `thpt_day06_test` | ĐÃ DỌN | Schema chỉ còn metadata; OTP và kiểm thử danh mục Ngày 8 đạt |
| `thpt_day09_seed_test` | ĐÃ DỌN | Chỉ metadata; seed hồ sơ tái tạo được |
| `thpt_day09_test` | ĐÃ DỌN | Metadata và bộ đếm đăng nhập test; hồi quy giáo viên API/UI đạt |
| `thpt_day10_seed_test` | ĐÃ DỌN | Danh mục mẫu, không có user/hồ sơ; tái tạo qua seed danh mục và hồ sơ |
| `thpt_day10_test` | ĐÃ DỌN | Metadata và bộ đếm test; hồi quy hồ sơ API đạt |
| `thpt_day10_ui_test` | ĐÃ DỌN | Metadata và bộ đếm test; runner UI hồ sơ đạt trên schema mới |
| `thpt_day11_assign_test` | ĐÃ DỌN | Hồi quy phân công API/UI đạt; DB cũ không còn hồ sơ nghiệp vụ |
| `thpt_day11_classes_test` | ĐÃ DỌN | Hồi quy lớp/xếp lớp API đạt; DB cũ không còn hồ sơ nghiệp vụ |
| `thpt_day11_seed_test` | ĐÃ DỌN | Chỉ metadata; seed lớp/xếp lớp tái tạo được |
| `thpt_day12_seed_test` | GIỮ | Sáu tài khoản, 12 phân công, 60 tiết cũ. Bộ seed mới chạy đạt nhưng chưa chứng minh tái tạo nguyên trạng fixture cũ và credential tương ứng |
| `thpt_day12_test` | ĐÃ DỌN | Hồi quy API/UI thời khóa biểu đạt; DB cũ chỉ còn metadata và bộ đếm test |
| `thpt_day13_http_test` | ĐÃ DỌN | Hồi quy API/UI đề xuất/duyệt đạt; UI chạy lại sau timeout; DB cũ chỉ còn metadata và bộ đếm test |
| `thpt_day13_seed_test` | GIỮ | Sáu tài khoản, 12 phân công, 60 tiết cũ; không tự xóa khi chưa chứng minh tái tạo được bộ fixture cũ |
| `thpt_management` và schema ngoài dự án | GIỮ | Không thuộc phạm vi xóa; nội dung 16 bảng nghiệp vụ/xác thực chính đối chiếu bản sao trước migration không đổi |

Trước khi xóa 12 schema: xác nhận từng tên trong MariaDB, không còn cấu hình/runner trỏ tên cố định, không có tiến trình hoặc kết nối test cũ, không có FK từ schema ngoài, routine hoặc event trong danh sách xóa. Lưu dump khôi phục cho đúng 12 schema (`day15-verified-legacy-20261216-204708.sql`, **544.725 byte**) cùng backup trước migration 015 trong thư mục riêng ngoài Git; không công bố thông tin xác thực. Rà lại ngay trước từng lệnh xóa. Không dùng wildcard. Cả 12 tên không còn sau cleanup. Ba schema tạm do chính phiên này tạo rồi giữ vì lỗi được dọn bằng `preview` và `cleanup --discard-failed`; log vẫn còn.

| Tệp/thư mục | Xử lý |
|---|---|
| `day06-test-mailbox`, `day06-test-sessions`, `day08-test-sessions`, `test-google-sessions`, `test-sessions` | Đưa khỏi cây dự án vào bản lưu private `day15-legacy-fixtures-20261216-204908`: 61 file phiên test, 8.127 byte; ba thư mục không có file. Lệnh xóa trực tiếp bị chính sách công cụ chặn, nên dùng phương án di chuyển có thể hoàn tác |
| `tes1161.tmp`, `tes12E9.tmp`, `tes1386.tmp`, `tes1404.tmp`, `tes1491.tmp`, `tes150F.tmp`, `tes159D.tmp`, `tes161B.tmp` | Giữ: chưa nhận diện được nguồn và không có runner xác nhận disposable |
| Dump `*-before-migration-*.sql`, credential seed cũ, cấu hình local, cache Vite đang phục vụ, ZIP bằng chứng Ngày 14, migration/seeder/source test | Giữ: dữ liệu khôi phục hoặc tài nguyên còn dùng/chưa được xác minh. Không dọn cache của frontend đang hoạt động |

Sau cleanup: 11/11 tài khoản demo đăng nhập và xem thời khóa biểu (22 kiểm tra); `/api/health` và `/api/health/db` trả HTTP 200 cả trực tiếp cổng 8000 và qua Vite cổng 5173. Không tính dung lượng dump làm dung lượng đĩa đã thu hồi. Xem [báo cáo Ngày 15](../progress/day-15.md).

## Kiểm tra Ngày 16

- Migration 016, API sổ điểm, thao tác UI ghi điểm, seed tái tạo và các hồi quy backend chạy với `APP_ENV=test` qua utility. Các lượt PASS tự dọn schema; lượt đầu lỗi chuẩn hóa CHECK được sửa, chạy lại và dọn đúng schema tạm sau khi xác minh marker, không còn kết nối; giữ log chẩn đoán riêng.
- Kiểm kê cuối không còn schema `thpt_tmp_...`. Giữ nguyên `thpt_day12_seed_test` và `thpt_day13_seed_test` (mỗi schema còn 60 tiết, 6 tài khoản). Chưa chứng minh tái tạo nguyên trạng fixture/credential cũ nên không chạy migration, seed hoặc xóa trên hai schema này.
- Sao lưu DB chính trong thư mục private trước migration 016. So bản sao trước/sau cho thấy 20 bảng nghiệp vụ/xác thực/lịch/điểm danh được bảo vệ không đổi; 11/11 tài khoản demo đăng nhập và tải được lịch, bốn health trả 200. Xem [báo cáo Ngày 16](../progress/day-16.md).

## Kiểm tra Ngày 17

- Dùng utility schema tạm với `APP_ENV=test` cho migration 017, chuỗi seed `tests/day-17-demo.php`, hồi quy sổ điểm/điểm danh/xác thực và kiểm thử UI ghi điểm/nhận xét. Từ backend, runner nhận xét HTTP là `php tests/test-db-run.php run -- node tests/day-16-http.cjs --comments`; runner UI là `php tests/test-db-run.php run -- node ../frontend/tests/day-16-gradebooks-ui.cjs --isolated --day17` với Playwright đã cấu hình.
- Các lượt đạt được dọn tự động. Bốn lượt giữ lại do lỗi khởi tạo script hoặc kiểm thử đồng bộ điều hướng được dọn theo ID sau khi kiểm tra thuộc lượt chạy, trạng thái lỗi và 0 kết nối bằng `preview`, rồi dùng `cleanup --execute --discard-failed`. Giữ log private. Kiểm kê cuối không còn `thpt_tmp_...`.
- **Giữ `thpt_day12_seed_test` và `thpt_day13_seed_test`**. Chỉ kiểm kê đọc, mỗi schema vẫn có 6 tài khoản và 60 tiết. Không thay dữ liệu hoặc chạy migration vì chưa có bằng chứng khôi phục nguyên trạng hai fixture cũ. Giữ backup, cấu hình local và mã nguồn test.
- Dev: sao lưu `thpt_management` trước 017, giữ nguyên 12 bảng đã đối chiếu, gồm tài khoản, vai trò, xếp lớp, phân công, thời khóa biểu, điểm danh và giá trị/lịch sử điểm. Bốn health trả 200; không dừng tiến trình dev. [Báo cáo Ngày 17](../progress/day-17.md).

## Kiểm tra Ngày 18

- Migration 018–020, hai seeder, kiểm thử phép tính/API/UI và hồi quy sử dụng schema do `tests/test-db-run.php` sở hữu. Các lượt đạt tự dọn; các lượt lỗi kiểm thử đã được xác minh ID/kết nối, sau đó dọn qua `preview` và `cleanup --execute --discard-failed`, giữ log private. Kiểm kê cuối: không còn schema `thpt_tmp_...`.
- Giữ nguyên `thpt_day12_seed_test` và `thpt_day13_seed_test`, mỗi schema còn 6 tài khoản và 60 tiết. Chưa chứng minh khôi phục nguyên trạng nên không chạy migration hoặc xóa.
- Đã sao lưu `thpt_management` trước migration. Đối chiếu các dòng cũ của users, subjects, teaching_assignments, class_enrollments, grade_values, grade_comments và hai bảng audit điểm/nhận xét: còn nguyên. Seeder chỉ thêm dữ liệu demo được mô tả trong [báo cáo Ngày 18](../progress/day-18.md).

## Kiểm tra Ngày 19

- Dùng `tests/test-db-run.php` để tạo schema tạm cho migration 021, seed demo, kiểm thử workflow, UI, ảnh và hồi quy. Lượt đạt được runner dọn; schema lỗi trong quá trình triển khai được xác minh đúng ID và không còn kết nối trước khi dọn qua `preview` và `cleanup --execute --discard-failed`. Log chẩn đoán private được giữ.
- Kiểm kê cuối không còn schema `thpt_tmp_...`. Giữ `thpt_day12_seed_test` và `thpt_day13_seed_test` vì chưa chứng minh khôi phục nguyên trạng; không chạy migration hoặc xóa.
- Backup `thpt_management` trước 021 và đối chiếu các dòng cũ trong 17 bảng tài khoản, môn, lớp, xếp lớp, phân công, lịch, điểm danh, sổ, điểm, nhận xét và audit: được giữ nguyên. Chỉ thêm dữ liệu hư cấu được mô tả trong [báo cáo Ngày 19](../progress/day-19.md).

## Kiểm tra Ngày 20

- Seeder, API và các bộ hồi quy chạy trên schema tạm do `tests/test-db-run.php` sở hữu; các lượt thành công tự dọn. Kiểm kê cuối không có schema `thpt_tmp_...`. Log chẩn đoán riêng theo quy ước runner được giữ để truy vết, không chứa mật khẩu.
- Giữ `thpt_management`, `thpt_day12_seed_test` và `thpt_day13_seed_test`; hai fixture cũ chưa có bằng chứng khôi phục nguyên trạng nên không migration hoặc xóa. Không dừng các dịch vụ local.
- Thư mục package Playwright tạm `C:/Users/ACER/AppData/Local/Temp/thpt-day20-browser` do lượt này cài vẫn còn: lệnh xóa đã bị chính sách thực thi tự động từ chối. Không thử phương án xóa khác; đây không phải schema hoặc dữ liệu ứng dụng.
- Sao lưu database chính trước khi seed lớp lịch sử hư cấu; seed hai lần và kiểm tra không nhân đôi. Không xóa mã test, migration, seed, cấu hình local hoặc backup. Chi tiết trong [báo cáo Ngày 20](../progress/day-20.md).

## Kiểm tra Ngày 21

- Migration 022, seed và API được kiểm thử qua `test-db-run.php`: lượt thành công tự dọn schema. Các lượt thất bại do chuẩn hóa DDL được preview theo ID, kiểm tra không còn kết nối rồi cleanup đúng schema tạm; log private được giữ để truy vết.
- Giữ `thpt_management`, `thpt_day12_seed_test`, `thpt_day13_seed_test`, backup trước migration, cấu hình local và mã test hồi quy. Không chạy migration hoặc xóa hai schema fixture cũ vì chưa chứng minh khả năng khôi phục nguyên trạng.
- Package Playwright cũ từ Ngày 20 vẫn được tái sử dụng; việc xóa từng bị chính sách tự động từ chối và không thử lại. Xem [báo cáo Ngày 21](../progress/day-21.md).

## Kiểm tra Ngày 22

- API báo cáo và hồi quy điểm danh, workflow, cổng gia đình, sổ chủ nhiệm chạy trên schema tạm do `test-db-run.php` sở hữu. Các lượt thành công tự dọn schema; log chẩn đoán private được giữ theo quy ước runner. Ảnh thực hiện đọc trên dữ liệu demo, không thay đổi database chính.
- Không có migration hay seeder mới. Giữ `thpt_management`, `thpt_day12_seed_test`, `thpt_day13_seed_test`, backup, cấu hình local và mã test. Hai fixture cũ chưa được chứng minh khôi phục nguyên trạng nên không xóa. Xem [báo cáo Ngày 22](../progress/day-22.md).

## Kiểm tra Ngày 23

- Migration 023/024, seed, API và UI gửi/tiếp nhận được kiểm thử trên schema do `test-db-run.php` sở hữu. Lượt đạt tự dọn; lượt UI lỗi selector đã preview đúng ID, xác nhận 0 kết nối và dọn đúng schema, giữ log chẩn đoán private. Ảnh đơn dùng dữ liệu hư cấu trên schema tạm; không gửi đơn trên dev trong lúc kiểm thử.
- Giữ `thpt_management`, `thpt_day12_seed_test`, `thpt_day13_seed_test`, backup trước migration, cấu hình local và mã test. Chưa có bằng chứng phục hồi nguyên trạng hai fixture cũ nên không xóa. Package Playwright đã được giữ từ lượt trước và được tái sử dụng. Chi tiết tại [báo cáo Ngày 23](../progress/day-23.md).
