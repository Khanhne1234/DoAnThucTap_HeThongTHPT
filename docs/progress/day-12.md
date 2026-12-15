# Ngày 12/30 — Thời khóa biểu và kiểm tra trùng lịch

**Ngày thực hiện:** 15/12/2026 (Asia/Ho_Chi_Minh). **Trạng thái: HOÀN THÀNH** trong phạm vi Ngày 12; các giới hạn vận hành và bài nghiệm thu không chạy lại được ghi dưới đây.

## Kết quả Ngày 11 và dữ liệu bổ sung

Ngày 11 đã hoàn thành sau khi người dùng cho phép tạo tài khoản bộ môn phát triển. Tạo riêng `demo.literature`, `demo.physics`, `demo.chemistry`, `demo.biology`, mỗi tài khoản chỉ có role `SUBJECT_TEACHER`. Ngữ văn dùng hồ sơ hư cấu mới; ba hồ sơ Vật lý/Hóa/Sinh đã tồn tại được liên kết khi phù hợp. Bổ sung 12 phân công, không thay đổi 7 tài khoản cũ, mật khẩu, OAuth, 2FA hoặc quyền của chúng. Có **7 giáo viên và 18 phân công bộ môn**. Bốn tài khoản mới đăng nhập HTTP và khôi phục phiên thành công; thông tin local nằm ở `backend/storage/private/dev-day12-users.local.json`, Git bỏ qua. Không gửi email tới địa chỉ giả. Xem [dữ liệu demo](../database/demo-data.md) và [Ngày 11](day-11.md).

## Công việc đã thực hiện

- Sao lưu database phát triển vào vùng private trước khi thay đổi schema; xác nhận bản dump có dấu kết thúc và Git bỏ qua. Migration 013 tạo `lesson_periods`, `timetable_entries`, `timetable_change_history`; đã chạy, xác minh và chạy lại runner trên DB test và dev, không xóa lịch sử.
- API thời khóa biểu dựa trên phân công thật và ngày cụ thể. Quản lý tiết/khung giờ, tạo/sửa/hủy nháp, kiểm tra xung đột, preview và sao chép tuần, công bố tiết hoặc cả tuần. Sửa tiết đã công bố tạo phiên bản draft và giữ bản cũ tới khi công bố; có lịch sử.
- Kiểm tra chồng lấn thời gian cho giáo viên, lớp, phòng; cho phép tiếp giáp. Kiểm tra phân công, trạng thái giáo viên/môn/lớp/phòng, học kỳ/năm học, sức chứa; khóa giao dịch và tài nguyên liên quan khi ghi. Chặn sửa ý nghĩa khung giờ đã dùng, tránh thay đổi hồi tố; công bố tuần rollback nếu một tiết không hợp lệ. Đã sửa nguy cơ kiểm tra theo khung giờ mới nhưng công bố snapshot cũ và không cho client đổi `supersedes_id` tùy tiện.
- Backend kiểm tra session, CSRF, quyền thực và phạm vi hiện tại; giáo viên xem lịch dạy hoặc lớp chủ nhiệm, học sinh xem lớp mình, phụ huynh xem con có quan hệ hợp lệ. Người dùng thông thường chỉ thấy lịch công bố. API riêng cho lịch dạy hôm nay/tiết tiếp theo tránh nhầm lịch lớp chủ nhiệm với tiết giáo viên trực tiếp dạy. Xử lý ngày/giờ `Asia/Ho_Chi_Minh`; kết nối được dùng để kiểm tra phạm vi lịch cũng dùng UTC+07.
- Giao diện V1, bộ lọc, lịch tuần, trạng thái, modal, xung đột, sao chép có preview, công bố, mobile theo ngày và Việt/English. Dashboard gọi API thật; chọn con phụ huynh; không bịa số liệu. Danh sách có cảnh báo nếu bị giới hạn 1000 tiết, Dashboard không hiển thị số đếm bị cắt như tổng.
- Seed phát triển có **9 khung tiết, 60 tiết đã công bố** cho 10A1/11A1/12A1 trong hai tuần 14–25/12/2026; có Toán, Ngữ văn, Tiếng Anh, Vật lý, Hóa học và Sinh học. Truy vấn độc lập phát hiện **0 xung đột** giữa các tiết đã công bố theo khoảng giờ; hiện không có draft demo. Seed dùng `demo.academic` làm actor bắt buộc của API và ghi rõ nguồn seed CLI trong ghi chú/audit; không coi đó là thao tác của người dùng thật.

## Tệp chính

| Nhóm | Tệp |
|---|---|
| Schema/backend | `backend/database/migrations/013_timetables.sql`, `backend/database/migrate.php`, `backend/src/Modules/Timetable/Timetable.php`, `backend/routes/timetables.php`, `backend/public/index.php`, `backend/src/Modules/Classes/Classes.php` |
| Dữ liệu demo | `backend/database/seeds/demo-subject-teachers-day12.php`, `backend/database/seeds/demo-timetables-day12.php`, [mô tả dữ liệu demo](../database/demo-data.md) |
| Frontend | `frontend/src/features/timetable/`, router `frontend/src/app/App.jsx`, navigation/sidebar/breadcrumb/mobile, Dashboard và i18n |
| Kiểm thử | `backend/tests/day-12-fixture.php`, `day-12-http.cjs`, `day-12-demo-teachers-http.cjs`; `frontend/tests/day-12-demo-ui.cjs`, `day-12-operations-ui.cjs`, `day-12-conflicts-ui.cjs`; cập nhật test Dashboard để đối chiếu API thật |
| Tài liệu | [API](../api/timetables.md), [database](../database/timetables.md), [thiết kế](../design/timetables.md), README, kế hoạch 30 ngày, báo cáo Ngày 11, báo cáo này và DAILY-REVIEW |

## Kiểm thử thực tế

| Hạng mục | Kết quả | Trạng thái |
|---|---|---|
| Backup, migration 013 và runner | Backup private thành công trước migration; DB test và dev xác minh 013; chạy lại runner PASS | PASS |
| Seed giáo viên | Bốn user role bộ môn, 12 phân công; chạy lại 0 thay đổi, giữ chỉnh sửa và không nâng quyền user cũ; từ chối production | PASS |
| Seed lịch | DB test và dev 9 khung/60 tiết công bố; chạy lại không trùng; 0 xung đột giờ; kiểm tra giữ draft đã sửa và báo cần rà soát | PASS |
| Backend thời khóa biểu | **52/52** trên DB test riêng: tiết, validation, giáo viên/lớp/phòng trùng, liền kề, trạng thái tài nguyên, sức chứa, học kỳ/phân công, preview không ghi, version, copy, publish-week rollback, CSRF/401/403/404/IDOR, đồng thời, chuyển lớp và phạm vi; fixture đã dọn | PASS |
| UI 11 tài khoản | **51/51**: lịch được phép, Dashboard, hai con phụ huynh, chuyển tuần/ngày, mobile không tràn, English, runtime | PASS |
| UI thao tác thực | **9/9** trên DB test riêng: tạo khung, kiểm tra, tạo draft, công bố tuần; loading/empty/503 giả lập; fixture đã dọn | PASS |
| UI xung đột | Ba tình huống trùng giáo viên/lớp/phòng qua preview API thật, chỉ đọc trên dữ liệu demo | PASS |
| Lớp/xếp lớp và phân công Ngày 11 | **25/25** và **41/41**, DB test riêng, fixture đã dọn | PASS |
| Hồi quy backend | Auth **173**, Google giả lập **45**, OTP hộp thư test **43**, danh mục **49**, giáo viên **38**, học sinh/phụ huynh **56**; fixture đã dọn | PASS |
| Hồi quy frontend | Google mock **18**, OTP mock **26**, Dashboard **55**, UI giáo viên **10**, học sinh/phụ huynh **10**, thao tác và quyền danh mục đạt; ghi dữ liệu ở DB test riêng, fixture đã dọn | PASS |
| Build, lint, health | `npm.cmd run build` thành công; lint **53 tệp PHP**; health API và DB trực tiếp và qua Vite đều HTTP 200 | PASS |
| Google OAuth/Gmail thật lần này | Chỉ chạy hồi quy giả lập; không tự gửi email hay yêu cầu lại thao tác Google. Nghiệm thu thật trước đây nằm ở báo cáo Ngày 6 | CHƯA KIỂM TRA LẠI |

## Minh chứng và cách chạy

[15 ảnh giao diện](day-12/giao-dien/) gồm khung giờ, Giáo vụ, thêm tiết, ba thông báo xung đột, preview sao chép, công bố, học sinh, giáo viên, phụ huynh, Dashboard, mobile và English. Ba ảnh xung đột dùng preview thật không ghi; ảnh công bố phản ánh trạng thái published sau thao tác thật trên DB test. Đã đối chiếu trực quan ảnh desktop và mobile với V1, không tuyên bố pixel-perfect. Không lưu mật khẩu, OTP, token hay secret trong ảnh.

Bật MySQL XAMPP. Từ `backend/`: `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`. Từ `frontend/`: `npm.cmd run dev -- --host 127.0.0.1 --port 5173`. Truy cập `http://127.0.0.1:5173`, chọn Thời khóa biểu. Lệnh migration/seed và bảo vệ dữ liệu xem [README](../../README.md).

## Giới hạn và Ngày 13

- Build có chunk chính khoảng **547 kB** sau minify, Vite cảnh báo trên 500 kB; route lịch đã tách riêng, build vẫn thành công. Tiếp tục cân nhắc code splitting khi tối ưu hiệu năng.
- API danh sách giới hạn 1000 tiết và báo `truncated`; cần bộ lọc hẹp hơn nếu vượt giới hạn. Không dùng kết quả bị cắt làm tổng thống kê.
- Khung giờ đã tham chiếu bởi lịch không cho đổi thông tin qua API, phải tạo khung mới để bảo toàn lịch sử. Chưa triển khai AI xếp lịch, đăng ký lịch dạy hoặc quy trình phê duyệt.
- Ngày 13 theo kế hoạch: **đăng ký, duyệt lịch dạy và công bố lịch học**; tiếp tục dựa trên quyền và phiên bản đã xây dựng, không tự triển khai trước trong Ngày 12.
