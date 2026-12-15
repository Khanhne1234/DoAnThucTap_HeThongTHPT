# Ngày 14/30 — Lịch học, lịch dạy, phòng học và kiểm kê

**Thực hiện:** 15/12/2026, múi giờ Asia/Ho_Chi_Minh. **Trạng thái tổng thể: CHƯA HOÀN THÀNH.** Giao diện và các kiểm thử nêu dưới đây đã thực hiện; yêu cầu chuyển toàn bộ runner cũ sang database tạm và dọn các database cũ chưa được hoàn tất, nên không tuyên bố Ngày 14 đã xong hoàn toàn.

## Công việc đã thực hiện

- Mở rộng thời khóa biểu V1 với ngày/tuần, hôm nay, chọn ngày và tuần, bộ lọc năm học/học kỳ, phân nhóm sáng/chiều, màu môn, chi tiết tiết học, vị trí phòng nếu có, trạng thái rỗng và hai ngôn ngữ. Tiết tiếp theo trong tuần đang xem được tính lại theo đồng hồ mỗi 30 giây; chuyển bộ lọc hoặc tải lại để cập nhật dữ liệu từ API. Dashboard không tự tải lại theo đồng hồ.
- Giáo viên xem lịch dạy và lớp thuộc phạm vi, liên kết nhanh đăng ký; giáo viên kiêm nhiệm dùng phân công và lớp được cấp. Phụ huynh chuyển giữa con em có liên kết hợp lệ. Không dùng dữ liệu minh họa làm số liệu thật và không tạo API giả.
- Bổ sung giao diện lịch sử dụng phòng cho người có quyền, lọc ngày/tuần và khung giờ; không nhầm **không có lịch đã công bố** với **phòng thực sự trống hoặc khả dụng**. Học sinh/phụ huynh chỉ nhận thông tin phòng thuộc tiết được xem. Backend bổ sung tòa nhà/tầng khi có dữ liệu và giữ kiểm tra phân quyền.
- Dashboard dùng API thực cho lịch và số phòng có lịch đã công bố; ảnh được chụp sau khi tải xong. Tối ưu lazy loading theo route. Build trước **558,07 kB / gzip 159,06 kB**; build cuối **430,39 kB / gzip 133,51 kB** đối với chunk JS chính, giảm **127,68 kB** chưa nén. Đây không phải tổng dung lượng tải của toàn bộ ứng dụng.
- Kiểm kê toàn bộ 37 schema MariaDB, trong đó có 14 schema kiểm thử THPT hiện hữu; [bảng tên, kích thước, tham chiếu và quyết định](../database/test-cleanup.md). Không xóa database chính, database khác hoặc 14 schema cố định vì runner còn phụ thuộc và chưa xác minh tái tạo đầy đủ.
- Utility mới tạo schema riêng ngẫu nhiên cho mỗi lượt test tương thích, bảo vệ bằng điều kiện môi trường, marker, khóa, kiểm tra kết nối; hỗ trợ preview và chỉ dọn schema xác định, giữ log khi lỗi. Đã thử một lượt thất bại, từ chối xóa khi còn chạy, hai lượt song song và tự dọn. Đã chuyển backend Ngày 2–6 và 8–13; một số runner UI và seeder cũ vẫn hardcode database, chưa được chuẩn hóa.
- Xác nhận hai ảnh Ngày 13 ban đầu trùng SHA-256; chụp lại ảnh lịch sử đúng nội dung. Không xóa minh chứng lịch sử. Không thay đổi cấu hình OAuth, OTP, SMTP, mật khẩu hay tài khoản chính.

## Tệp chính đã tạo hoặc chỉnh sửa

| Nhóm | Tệp |
|---|---|
| Thời khóa biểu | `frontend/src/features/timetable/Timetable.jsx`, `TimetableSummary.jsx`, `timetable.css`, `translations.js`; `backend/src/Modules/Timetable/Timetable.php` |
| Phòng, điều hướng | `frontend/src/features/rooms/`, `frontend/src/features/catalogs/CatalogPage.jsx`, `frontend/src/app/App.jsx`, `frontend/src/components/navigation/Breadcrumb.jsx`, Dashboard |
| Kiểm thử | `frontend/tests/day-14-timetable-ui.cjs`, `frontend/tests/day-14-roles-ui.cjs`, `frontend/tests/day-14-next-lesson-clock.cjs`, `backend/tests/test-db-run.php`, bộ guard/runner/fixture backend Ngày 2–13 |
| Tài liệu | [Thiết kế](../design/schedule-views.md), [kiểm kê và cleanup](../database/test-cleanup.md), README, báo cáo và DAILY-REVIEW; tệp kế hoạch bị mất trong lúc làm việc, đang chờ người dùng xác nhận trước khi khôi phục |
| Minh chứng | [11 ảnh Ngày 14](day-14/giao-dien/); chụp lại `day-13/giao-dien/04-lich-su-dang-ky.png` |

## Kiểm thử thực tế

| Hạng mục | Kết quả | Trạng thái |
|---|---|---|
| UI lịch ngày/tuần, chi tiết, tuần, giáo viên kiêm nhiệm, phụ huynh đổi con, English/mobile | 24 kiểm tra trên dữ liệu thật, 0 bỏ qua | PASS |
| Đồng hồ tiết tiếp theo | Đồng hồ Playwright giả lập đi qua giờ bắt đầu: tiết tiếp theo tự đổi từ 07:50 sang 10:30 trên dữ liệu demo | PASS |
| 11 tài khoản demo | 22 kiểm tra: đăng nhập/vai trò và tải lịch từng tài khoản; sau cleanup fixture | PASS |
| Lịch phòng | Giáo vụ HTTP 200; học sinh, phụ huynh, giáo viên HTTP 403; 20 tiết mỗi phía học sinh/phụ huynh không trả ghi chú riêng; UI phòng và mobile 390 px; đã sửa thiếu CSS khi truy cập URL trực tiếp và chụp lại | PASS trong phạm vi đã kiểm tra |
| Dashboard và hồi quy UI | Dashboard 55; Google UI 18; OTP UI 26. Google/OTP UI dùng API giả lập | PASS |
| Backend xác thực, Google, OTP | 173 assertion; Google 45 giả lập; OTP 43 qua hộp thư test; fixture dọn | PASS |
| Schema và xác thực trên schema tạm | Schema Ngày 2: 17; Auth 173, Google mock 45, OTP mock 43; guard 4, schema tự dọn | PASS |
| Backend thời khóa biểu, đăng ký/duyệt | Ngày 12: 52; Ngày 13: 64; gồm kiểm tra trùng, phân quyền và quy trình phê duyệt; fixture dọn | PASS |
| Backend Ngày 8–10 trên schema tạm | Ngày 8: 49; Ngày 9: 38; Ngày 10: 56; server riêng, fixture và schema được dọn | PASS |
| UI thao tác Ngày 8–10 trên schema tạm | Ngày 8: 16; Ngày 9: 10; Ngày 10: 10; server riêng và schema được dọn | PASS |
| UI thao tác Ngày 11–13 trên schema tạm | Ngày 11: 11; Ngày 12: 9; Ngày 13: 14; PHP/Vite cổng riêng và schema được dọn | PASS |
| Backend Ngày 11–13 trên schema tạm | Lớp 25, phân công 41, lịch 52, duyệt lịch 64; cổng riêng và schema tự dọn | PASS |
| Build, lint, health | `npm.cmd run build` thành công; 65 tệp PHP lint; health API/DB trực tiếp và qua Vite đều HTTP 200 | PASS |
| Migration, seeder | Migration xác minh trên test DB; seed Ngày 13 tạo 3 bản ghi test, 7 bỏ qua do thiếu phân công; đã dọn đúng 3 bản ghi và lịch sử phát sinh | PASS trong phạm vi đã kiểm tra |
| Utility cleanup | Tạo/migration/tự dọn, giữ khi lỗi, preview, từ chối lượt đang chạy, hai lượt đồng thời | PASS cho test tương thích; runner cũ CHƯA TƯƠNG THÍCH |
| Google OAuth / Gmail thật trong phiên này | Không đăng nhập Google thật hoặc gửi thư; không thay đổi cấu hình | CHƯA KIỂM TRA LẠI |
| Hồi quy toàn bộ runner và seeder cũ | Chưa chạy hoặc chuyển toàn bộ runner/seeder | CHƯA KIỂM TRA |

## Cleanup và dữ liệu

| Tên database hoặc tệp | Dung lượng trước | Hành động | Lý do và kết quả |
|---|---:|---|---|
| `thpt_management` | Khoảng 1.900.544 byte logic tại lúc kiểm kê | GIỮ | Database chính; hoạt động bình thường |
| 14 database `thpt_day...` chính xác trong [kiểm kê](../database/test-cleanup.md) | Từng mục trong bảng kiểm kê | GIỮ | Test/seed cũ tham chiếu tên cố định; chưa đủ bằng chứng tái tạo an toàn |
| Schema hệ thống và các dự án khác | Từng mục trong bảng kiểm kê | GIỮ | Không thuộc phạm vi dọn hoặc chưa xác minh chủ sở hữu |
| Schema `thpt_tmp_...` do utility tự tạo khi thử | Chưa đo trước khi xóa | ĐÃ DỌN từng lượt xác minh | Test thành công; một test lỗi được giữ rồi dọn chính xác sau khi giữ log |
| Hai ảnh Ngày 13 được nêu trong yêu cầu | Ban đầu cùng SHA-256 | CHỤP LẠI ảnh lịch sử | Hai ảnh hiện khác nội dung/hash, không xóa bằng chứng |
| Tệp fixture seed phát sinh trong test | 3 dòng đề xuất + lịch sử và marker liên quan | ĐÃ DỌN chính xác | Chỉ xóa các fixture vừa tạo tại schema test, kiểm tra marker trước khi xóa |
| Các tệp, cache, bản sao và backup khác | Quét tên phát hiện 17 tệp log/tmp/bak/sql.gz; chưa kiểm kê hết nội dung hoặc dung lượng | GIỮ | Chưa đủ căn cứ xác minh không cần thiết; không xóa source test, backup hoặc cấu hình |

Không có database cố định nào đã xóa; kiểm tra cuối không còn schema `thpt_tmp_...` nào. Dung lượng đĩa tiết kiệm được **chưa đo được**, không suy ra từ `DATA_LENGTH` hoặc từ hai ảnh thay thế. Sau thử nghiệm: database chính còn 11 tài khoản demo, 7 giáo viên, 17 học sinh, 18 phân công, 61 tiết công bố và 10 đề xuất; hai API health hoạt động. Trước Ngày 14, báo cáo Ngày 13 ghi 11 tài khoản, 7 giáo viên, 18 phân công, 61 tiết và 10 đề xuất; số học sinh được kiểm tra hiện tại, không có số đầu kỳ để đối chiếu.

Khi kiểm tra Git, nhiều minh chứng cũ Ngày 1–5 đã ở trạng thái bị xóa trong working tree từ trước công việc này; Ngày 14 không tự khôi phục hoặc xóa thêm các tệp đó. Cần kiểm tra riêng nếu muốn phục hồi chúng.

## Chạy, giới hạn và Ngày 15

Bật MySQL XAMPP. Backend: từ `backend/`, chạy `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`. Frontend: từ `frontend/`, chạy `npm.cmd run dev -- --host 127.0.0.1 --port 5173`; mở `http://127.0.0.1:5173`. Hướng dẫn utility và các yêu cầu quyền MariaDB nằm trong [test-cleanup.md](../database/test-cleanup.md).

Cần chuyển dần từng runner cũ sang schema ngẫu nhiên, kiểm thử seed/tái tạo, đóng kết nối, kiểm kê lại và chỉ xóa chính xác database đã xác minh disposable; tiếp tục kiểm kê tệp ngoài hai ảnh đã xử lý và chạy các hồi quy còn thiếu. Không tắt bảo mật để chạy test. Ngày 15 theo kế hoạch là **điểm danh và thống kê chuyên cần**; chỉ bắt đầu sau khi xử lý các phần còn thiếu và xác nhận lại dữ liệu, phân quyền, backup và hồi quy.
