# Ngày 11/30 — Lớp học, xếp lớp và phân công

**Ngày thực hiện:** 15/12/2026 (UTC+07). **Trạng thái: HOÀN THÀNH** sau khi bổ sung dữ liệu được người dùng cho phép tại đầu Ngày 12. Các ghi chú “chưa hoàn thành” bên dưới phản ánh thời điểm kết thúc phiên Ngày 11; xem phần cập nhật tiếp theo.

## Công việc đã thực hiện

- Sao lưu database vào vùng private trước khi áp dụng migration; mysqldump kết thúc thành công. Migration 011 và 012 đã thử trên database test riêng và áp dụng vào database phát triển; không xóa database hoặc lịch sử.
- Tạo API khối và lớp, kiểm tra điều kiện ghi; xem trước và xếp lớp nhiều học sinh theo giao dịch, chuyển lớp giữ lịch sử; phân công chủ nhiệm và giảng dạy. Bộ khóa giao dịch và khóa học sinh xử lý xung đột ghi đồng thời.
- Áp dụng quyền đọc/ghi/phạm vi và tự xem ở backend; kiểm tra phân công, thời hạn, quan hệ phụ huynh. Sửa lỗi giáo viên tiếp tục thấy học sinh có bản ghi xếp lớp đã hết hiệu lực và bổ sung kiểm thử chuyển lớp/thu hồi phạm vi.
- Tạo giao diện theo thiết kế V1: quản lý khối/lớp, bộ lọc năm/khối/trạng thái/chủ nhiệm, chi tiết, xếp lớp, chuyển lớp, phân công, lịch sử và lớp giáo viên phụ trách; Việt/English. Học sinh/phụ huynh không được xem danh sách lớp của người khác. Dashboard lấy dữ liệu qua API theo quyền.
- Bổ sung seed development có marker; chạy lại không tạo trùng, không ghi đè chỉnh sửa và không thay đổi tài khoản, mật khẩu, quyền, OAuth hay OTP. Seed từ chối môi trường production. Xem [dữ liệu demo](../database/demo-data.md).
- Sau khi MySQL được bật lại, API health database đã trả 200. Đã trực quan kiểm tra danh sách lớp, modal, sidebar, mobile và English; 15 ảnh minh chứng nằm ở [giao-dien](day-11/giao-dien/). Ảnh là dữ liệu demo hư cấu, không chứa mật khẩu/OTP.

## Tệp chính và API

| Nhóm | Tệp/đường dẫn |
|---|---|
| Migration | `backend/database/migrations/011_classes_operations.sql`, `012_class_events.sql`, runner `backend/database/migrate.php` |
| Backend | `backend/src/Modules/Classes/Classes.php`, `backend/src/Modules/Assignments/Assignments.php`, `backend/routes/classes.php`, `backend/routes/assignments.php`, router và middleware phạm vi |
| Seed | `backend/database/seeds/demo-classes-day11.php` |
| Frontend | `frontend/src/features/classes/`, cấu hình menu/router, Dashboard, bản dịch và CSS sidebar |
| Kiểm thử | `backend/tests/day-11-classes-*`, `backend/tests/day-11-assign*`, `frontend/tests/day-11-demo-ui.cjs`, `frontend/tests/day-11-operations-ui.cjs`; một số test hồi quy UI được điều chỉnh chờ dữ liệu bất đồng bộ |
| Tài liệu | [API lớp](../api/classes.md), [API xếp lớp](../api/enrollments.md), [API phân công](../api/teaching-assignments.md), [database](../database/classes-enrollments.md), [thiết kế](../design/classes-enrollments.md), README, kế hoạch và DAILY-REVIEW |

Các endpoint bao gồm `/api/grade-levels`, `/api/classes`, thống kê/chi tiết/học sinh/giáo viên/lịch sử theo lớp, xếp lớp/preview/chuyển lớp, phân công chủ nhiệm/bộ môn và lớp của giáo viên. Hợp đồng đầy đủ, phương thức và phân quyền xem tại tài liệu API ở trên.

## Dữ liệu demo thực tế

Sau seed: **6 lớp, 17 học sinh, 13 bản ghi xếp lớp, 6 phân công bộ môn, 2 phân công chủ nhiệm**; hai học sinh đủ điều kiện chưa xếp lớp. HS001 vẫn thuộc 11A1 với chủ nhiệm Trần Thị Lan, quan hệ phụ huynh PH001 được giữ nguyên.

GV001 có vai trò bộ môn Toán; GV003 có vai trò bộ môn Tiếng Anh và chủ nhiệm. GV002 chỉ có vai trò chủ nhiệm; GV004–GV006 chưa có tài khoản với vai trò bộ môn. Do đó chưa tạo phân công mẫu các môn Ngữ văn, Vật lý, Hóa học và Sinh học. Cần nhà trường/người quản trị cấp tài khoản, vai trò và chuyên môn đúng thực tế trước khi bổ sung. Seed không giả mạo người dùng làm tác giả sự kiện API.

## Bảng kiểm thử thực tế

| Hạng mục | Kết quả thực tế | Trạng thái |
|---|---|---|
| Backup, migration 011–012 | Backup private thành công trước migration; migration áp dụng DB test và dev | PASS |
| Seed và an toàn dữ liệu | Chạy hai lần không trùng; test giữ chỉnh sửa, trạng thái ngừng và bản ghi đã xóa; từ chối production | PASS |
| API lớp/xếp lớp | 25/25: tạo/sửa, trùng mã, khác năm, preview, chuyển lớp và hai yêu cầu đồng thời | PASS |
| API phân công/phạm vi | 41/41: chủ nhiệm, bộ môn, quyền theo vai trò, hết hiệu lực và thay đổi phạm vi sau chuyển lớp | PASS |
| UI với 7 tài khoản demo | 46/46; kiểm tra quyền, sidebar, modal, mobile, English; chạy chỉ đọc | PASS |
| UI thao tác DB test riêng | 11/11; gồm lọc chủ nhiệm, validation, lỗi trùng mã API, thêm/sửa, preview không ghi, xếp hàng loạt, phân công và chuyển lớp; dọn fixture | PASS |
| Hồi quy backend Auth, Google, OTP | Auth 173; Google 45; OTP 43 kiểm tra | PASS |
| Hồi quy backend danh mục, giáo viên, học sinh/phụ huynh | Lần lượt 49, 38, 56 kiểm tra | PASS |
| Hồi quy UI | Google 18; OTP 26; Dashboard 55; giáo viên demo 46; học sinh/phụ huynh demo 46; quyền danh mục 91; thao tác hồ sơ học sinh/phụ huynh 10; UI danh mục và dọn fixture thành công | PASS |
| PHP lint, build, health | 48 tệp PHP hợp lệ; `npm.cmd run build` thành công; `/api/health` và `/api/health/db` trả 200 | PASS |
| Phân công mẫu 4 môn còn lại | Chưa có tài khoản/vai trò bộ môn hợp lệ cho giáo viên tương ứng; không tự cấp quyền | CHƯA HOÀN THÀNH |
| Google OAuth và OTP qua Gmail thật lần này | Chạy hồi quy tự động; không yêu cầu lại thao tác tài khoản Google hay gửi email thật. Nghiệm thu thực trước đây được ghi ở Ngày 6 | CHƯA KIỂM TRA LẠI THỰC TẾ |

Các fixture ghi dữ liệu chỉ chạy trên database test riêng và được dọn; không chạy test phá hủy trên database demo. Test thao tác hồ sơ có lần đầu kiểm tra quá sớm trước khi dữ liệu bất đồng bộ tải xong; lần chạy tiếp theo đạt 10/10, script được bổ sung chờ phần tử trước khi xác nhận.

## Lưu ý và bước tiếp theo

- Build thành công nhưng Vite cảnh báo chunk JavaScript khoảng 533 kB sau minify; có thể tối ưu code splitting khi phù hợp, không ảnh hưởng build.
- Danh mục khối hiển thị mã, tên, thứ tự, trạng thái; API hỗ trợ sửa tên/thứ tự, giao diện hiện hỗ trợ bật/ngừng trạng thái. Không ngừng khối khi còn lớp hoạt động.
- Cần tài khoản/vai trò hợp lệ để hoàn thành các phân công mẫu còn thiếu. Không có bí mật trong báo cáo; cấu hình và bản sao lưu local được Git bỏ qua.
- Ngày 12 theo kế hoạch là **xây dựng thời khóa biểu và kiểm tra trùng lịch**; chưa triển khai tại Ngày 11.

## Cập nhật đầu Ngày 12 — hoàn tất dữ liệu demo

Theo yêu cầu và quyền bổ sung của người dùng, đã tạo bốn tài khoản phát triển riêng `demo.literature`, `demo.physics`, `demo.chemistry`, `demo.biology`, chỉ có vai trò giáo viên bộ môn. Ngữ văn dùng một hồ sơ hư cấu mới; Vật lý, Hóa học, Sinh học dùng hồ sơ hư cấu phù hợp trước đó chưa có tài khoản. Bổ sung 12 phân công cho 10A1, 11A1, 12A1. Bảy tài khoản cũ, role cũ, Google OAuth và 2FA không thay đổi.

Seed test và development chạy lại không thêm dữ liệu; chạy lại độc lập trong phiên này cũng trả 0 user/hồ sơ/liên kết/phân công mới. Database demo hiện có 7 giáo viên và 18 phân công bộ môn. Mật khẩu phát triển nằm tại `backend/storage/private/dev-day12-users.local.json`, được Git bỏ qua, không được ghi vào tài liệu.

Hai bộ kiểm thử lớp/xếp lớp và phân công đã chạy lại lần lượt 25/25 và 41/41 PASS trên cơ sở dữ liệu test riêng, fixture được dọn. Với dữ liệu thiếu đã bổ sung, **Ngày 11 hoàn thành**.