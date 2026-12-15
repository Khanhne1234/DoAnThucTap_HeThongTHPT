# Ngày 13/30 — Đăng ký, phê duyệt và công bố lịch dạy

**Ngày thực hiện:** 15/12/2026, múi giờ Asia/Ho_Chi_Minh. **Trạng thái: HOÀN THÀNH trong phạm vi Ngày 13**, với các giới hạn nêu cuối báo cáo.

## Công việc đã thực hiện

- Đọc lại kết quả Ngày 11–12, API, schema và Design System V1. Backup database trước migration vào vùng private được Git bỏ qua. Trước thay đổi: 11 tài khoản demo, 7 giáo viên, 18 phân công, 9 khung giờ, 60 tiết đã công bố và không có lịch trùng.
- Migration `014_schedule_requests.sql` tạo `teaching_schedule_requests` và `teaching_schedule_request_history`; kiểm tra trên database test riêng, áp dụng và xác minh database phát triển, không thay đổi cấu hình Google/SMTP/OTP. Mỗi đề xuất ứng với một tiết và có version, snapshot tiết gốc, liên kết kết quả, trạng thái và lịch sử.
- Xây dựng API tạo/sửa nháp, kiểm tra, gửi/rút, rà soát, yêu cầu sửa, duyệt/từ chối, preview và công bố. Kiểm tra lại phân công, học kỳ, lớp, môn, giáo viên, phòng, sức chứa và khoảng giờ khi gửi/rà soát/duyệt/công bố; draft được lưu khi trùng để chỉnh sửa. Đề xuất đang xử lý trùng nhau có cảnh báo không lộ lịch riêng.
- Công bố có khóa và transaction chung với thời khóa biểu Ngày 12: chỉ đề xuất đã duyệt được công bố; dời/hủy giữ lịch gốc tới khi công bố thành công. Chặn luồng lịch trực tiếp khi cùng phân công/ngày/tiết hoặc tiết gốc liên quan tới đề xuất đang xử lý, kể cả draft lịch trực tiếp đã tạo từ trước. Lịch độc lập vẫn sử dụng luồng Ngày 12. Hai đề xuất trùng công bố đồng thời chỉ một thành công.
- Kiểm tra permission, CSRF, quyền chủ sở hữu và version backend ở từng bước. Không cho giáo viên đa vai trò duyệt chính mình; danh tính tác giả thực lấy từ sự kiện tạo ngay cả khi hồ sơ bị ngắt liên kết. Thu hồi role, thay người được phân công hoặc thay tài khoản giáo viên có hiệu lực ngay; lỗi công bố rollback và không đổi trạng thái đã duyệt.
- Giao diện V1 Việt/English cho giáo viên, Giáo vụ, Ban Giám hiệu; lọc, so sánh lịch, cảnh báo, lịch sử và Dashboard. Form cho lưu nháp hoặc gửi; nếu gửi trùng, bản nháp được giữ và lần thử lại sửa đúng bản nháp thay vì tạo trùng. Học sinh/phụ huynh chỉ thấy lịch chính thức.
- Seed local tạo 10 đề xuất mô phỏng, trong đó 2 nháp có xung đột; một đề xuất đã công bố sinh một tiết mới. Giữ nguyên 60 tiết cũ, tổng hiện tại 61 tiết công bố và 0 xung đột. Lịch sử 10 đề xuất seed có actor NULL/action `seed_example` và chú thích không phải hành động người thật. Bảng lịch cũ yêu cầu actor nên tiết seed dùng actor kỹ thuật `demo.academic`, ghi rõ nguồn CLI; xem [dữ liệu demo](../database/demo-data.md).

## State machine và phân quyền

`DRAFT → SUBMITTED → PENDING_APPROVAL → APPROVED → PUBLISHED`; `REVISION_REQUIRED` có thể được chủ sở hữu sửa và gửi lại, `REJECTED`/`WITHDRAWN` là trạng thái kết thúc. Từ chối và yêu cầu chỉnh sửa bắt buộc lý do. Giáo viên chỉ thao tác đề xuất của mình; Giáo vụ rà soát/công bố; Ban Giám hiệu duyệt/từ chối; không tự duyệt. Quyền được đọc lại từ database, không lấy từ frontend/localStorage. Chi tiết: [hợp đồng API](../api/teaching-schedule-requests.md), [schema](../database/teaching-schedule-requests.md), [thiết kế](../design/teaching-schedule-requests.md).

## Tệp chính đã tạo hoặc sửa

| Nhóm | Tệp/đường dẫn |
|---|---|
| Migration/backend | `backend/database/migrations/014_schedule_requests.sql`, `backend/database/migrate.php`, `backend/src/Modules/ScheduleRequests/ScheduleRequests.php`, `backend/routes/schedule-requests.php`, `backend/public/index.php`, `backend/src/Modules/Timetable/Timetable.php` |
| Seed | `backend/database/seeds/demo-schedule-requests-day13.php`, [dữ liệu demo](../database/demo-data.md) |
| Frontend | `frontend/src/features/schedule-requests/`, router, navigation/sidebar/breadcrumb, Dashboard và i18n |
| Kiểm thử | `backend/tests/day-13-fixture.php`, `backend/tests/day-13-http.cjs`, `frontend/tests/day-13-demo-ui.cjs`, `frontend/tests/day-13-operations-ui.cjs`; cập nhật mock capability/OTP cho các bài UI cũ |
| Tài liệu | API, database, thiết kế nêu trên; README, kế hoạch, báo cáo này và DAILY-REVIEW |

## Dữ liệu demo thực tế

10 đề xuất: 3 `DRAFT`, 1 `SUBMITTED`, 1 `REVISION_REQUIRED`, 1 `PENDING_APPROVAL`, 1 `APPROVED`, 1 `REJECTED`, 1 `WITHDRAWN`, 1 `PUBLISHED`. Có đủ ví dụ chờ xử lý để thực hành. Hai draft xung đột minh họa giáo viên/phòng, không công bố. Đối chiếu 61 tiết chính thức: **0 cặp xung đột** theo thời gian thực. Không thay mật khẩu, tài khoản cũ, quyền cũ, OAuth hay OTP; không gửi email. Thông tin tài khoản demo xem tài liệu Ngày 12, không ghi mật khẩu trong báo cáo.

## Kiểm thử đã chạy

| Hạng mục | Kết quả thực tế | Trạng thái |
|---|---|---|
| Backup/migration | Dump private thành công trước 014; migration xác minh DB test và dev | PASS |
| Seed và an toàn | Dev tạo 10, lần hai thêm 0; test riêng tạo 3 trường hợp đủ hồ sơ, 7 trường hợp thiếu được báo SKIP, chạy lại giữ trạng thái/lý do đã sửa, fixture dọn; từ chối production | PASS trong phạm vi đã kiểm tra |
| Backend Ngày 13 | **64/64**: quyền/IDOR/CSRF, version, gửi/rà soát/sửa/duyệt/từ chối/rút/công bố, ba loại trùng, cảnh báo proposal trùng, thay đổi phân công, thu hồi role, không tự duyệt sau ngắt liên kết, dời/hủy, rollback, đồng thời và chặn bypass; fixture DB test đã dọn | PASS |
| UI Ngày 13 | **38/38** kiểm tra với 11 tài khoản, menu/quyền, lọc giáo viên qua API, mobile và English; chỉ đọc dữ liệu dev | PASS |
| UI nghiệp vụ | **14/14** trên DB test riêng: tạo, gửi, rà soát, duyệt, công bố, học sinh/phụ huynh thấy lịch trong UI, từ chối có lý do; gửi trùng giữ nháp và retry cập nhật cùng bản ghi; fixture dọn | PASS |
| Hồi quy backend | Thời khóa biểu **52**, lớp **25**, phân công **41**, danh mục **49**, giáo viên **38**, học sinh/phụ huynh **56**, Auth **173**, Google giả lập **45**, OTP hộp thư test **43**; fixture dọn | PASS |
| Hồi quy frontend | Google mock **18**, OTP mock **26**, Dashboard **55**, UI giáo viên **10**, UI học sinh/phụ huynh **10**, UI danh mục và 7 role đạt; fixture dọn | PASS |
| Build/lint/health | `npm.cmd run build` thành công; 57 tệp PHP lint hợp lệ; health API/DB trực tiếp và qua proxy HTTP 200 | PASS |
| Google OAuth và Gmail thực trong phiên Ngày 13 | Không gửi email thật hay yêu cầu đăng nhập Google; các kiểm thử trên dùng mock/test mailbox | CHƯA KIỂM TRA LẠI |

OTP UI ban đầu bị gián đoạn vì test mock chưa chặn API lịch thật và kích hoạt 401; đã bổ sung mock lịch cho fixture, chạy lại **26/26 PASS**. Test Google ban đầu thiếu server fixture và dùng client ID thử sai định dạng; sau khi thiết lập server test với cấu hình giả hợp lệ, chạy lại **45/45 PASS**, fixture được dọn. Không thay cấu hình Google hay SMTP thật.

## Minh chứng, chạy dự án và hạn chế

[15 ảnh giao diện](day-13/giao-dien/) ghi các màn hình và modal theo yêu cầu; ảnh xung đột dùng preview thật trên dữ liệu demo, ảnh công bố thành công lấy từ thao tác UI thật trên database test riêng. Các modal duyệt/từ chối trong ảnh còn lại chỉ minh họa trước xác nhận; các thao tác thành công được xác minh riêng bằng test. Không chụp mật khẩu/OTP/token.

Bật MySQL XAMPP. Từ `backend/`: `& 'C:\xampp1\php\php.exe' -S 127.0.0.1:8000 -t public public/index.php`. Từ `frontend/`: `npm.cmd run dev -- --host 127.0.0.1 --port 5173`. Truy cập `http://127.0.0.1:5173`. Hướng dẫn migration/seed: [README](../../README.md).

- Mỗi đề xuất tương ứng một tiết; chưa có form gom nhiều tiết vào một đề xuất. Lịch độc lập vẫn có thể được Giáo vụ quản lý trực tiếp theo quyền Ngày 12; đề xuất của giáo viên không được dùng đường đó để bỏ qua phê duyệt.
- Không gửi email hàng loạt; Dashboard dùng số liệu API thay cho module thông báo chưa triển khai. Giới hạn danh sách thời khóa biểu 1000 tiết vẫn được thông báo khi dữ liệu bị cắt.
- Vite build thành công; route đăng ký và thời khóa biểu được tách chunk, nhưng chunk chính còn khoảng **558 kB** và vẫn có cảnh báo trên 500 kB.
- Ngày 14 theo kế hoạch: **giao diện lịch học, lịch dạy và phòng học**; chưa triển khai thêm nội dung Ngày 14 trong phiên này.
