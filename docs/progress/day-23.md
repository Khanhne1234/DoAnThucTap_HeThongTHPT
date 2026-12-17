# Ngày 23/30 — Tài liệu hành chính, nội quy và biểu mẫu điện tử

**17/12/2026 · Asia/Ho_Chi_Minh.** Nội dung demo và các đơn trong ảnh kiểm thử đều hư cấu. Chức năng tiếp nhận đơn không phê duyệt nghỉ học và không thay đổi điểm danh.

## Phạm vi và quyền

Đã đọc bàn giao Ngày 22, ma trận quyền, quan hệ phụ huynh–học sinh và dashboard. Tệp kế hoạch 30 ngày chưa có trong working tree; đọc `git show f335bcb:docs/ke-hoach-30-ngay.md` ở chế độ chỉ đọc: **Ngày 23: Tài liệu hành chính, nội quy và biểu mẫu điện tử**; **Ngày 24: AI phân tích xu hướng học tập và chuyên cần**. Không khôi phục tệp kế hoạch.

Ma trận hiện có giao **Giáo vụ quản lý quy chế/biểu mẫu**, các vai trò đọc nội dung đã phát hành phù hợp đối tượng, học sinh/phụ huynh gửi cho mình/con. Kế hoạch không quy định bước BGH duyệt riêng. Theo phạm vi đó, Giáo vụ soạn/phát hành/lưu trữ và tiếp nhận đơn; học sinh chỉ lập/xem đơn do chính mình gửi, phụ huynh chọn con có liên kết hiệu lực và chỉ xem đơn do tài khoản mình gửi. BGH không tự được truy cập hồ sơ đơn cá nhân. Người ngoài phạm vi bị từ chối ở API, kể cả khi đổi ID trên URL.

## Chức năng và dữ liệu

- **Tài liệu & biểu mẫu:** tìm tiêu đề, lọc loại, xem đối tượng, phiên bản, thời điểm phát hành và ngày hiệu lực. Giáo vụ soạn/xem trước, sửa nháp, phát hành, tạo phiên bản tiếp theo và lưu trữ; lịch sử phiên bản giữ tác giả, người cập nhật/phát hành và thời điểm. Nội dung là văn bản thuần, không có upload hoặc URL tải tệp. Trạng thái lưu trữ hiện chỉ là cờ, chưa có sự kiện riêng ghi ai/lúc nào lưu trữ.
- **Phiên bản:** bản mới còn nháp hoặc chưa bắt đầu hiệu lực không che bản trước còn hiệu lực. Bản mới đã bắt đầu rồi hết hạn hoặc đã đổi đối tượng không khiến bản cũ tự hiện lại. Người đọc chỉ thấy bản đang áp dụng và đúng đối tượng; Giáo vụ xem lịch sử quản lý.
- **Đơn xin nghỉ:** chọn đúng học sinh, nhập ngày/lý do, xem lại trước khi gửi; kết quả có mã `LN-…`, thời điểm và trạng thái. Lưu `request_key` chống gửi lặp, kể cả retry sau khi mẫu đổi; lưu snapshot mẫu tại thời điểm nộp. Nếu mẫu đổi trước lần gửi, cảnh báo và giữ nội dung để tải mẫu mới. Giáo vụ tìm theo mã và đánh dấu **Đã tiếp nhận**, không đồng nghĩa phê duyệt. Đơn cũ vẫn hiện phiên bản/nội dung mẫu đã nộp.

Migration [023_documents.sql](../../backend/database/migrations/023_documents.sql) và [024_leave_requests.sql](../../backend/database/migrations/024_leave_requests.sql) đã kiểm thử trên schema tạm, áp vào dev sau backup. Seeder [demo-documents-day23.php](../../backend/database/seeds/demo-documents-day23.php) tạo **2 tài liệu**, gồm nội quy gia đình **phiên bản 1 đã phát hành + phiên bản 2 nháp**, tài liệu nhân sự đã phát hành và **1 mẫu đơn**; tất cả gắn nhãn **Mẫu minh họa**. Không seed đơn để bạn tự thử. Seed chạy lần hai không nhân đôi hoặc ghi đè tài liệu/mẫu đã sửa; đã thử thêm trường hợp sửa trong schema tạm. Giữ **11 tài khoản demo**, quan hệ hai con, D20-FAMILY, D19-READY và dữ liệu điểm danh.

Chi tiết hợp đồng, phạm vi và lỗi xem [API tài liệu và đơn](../api/documents-and-leave.md).

## Kiểm thử thực tế

| Nhóm | Kết quả |
|---|---|
| API tài liệu | **PASS 19/19** trên schema tạm: danh sách/URL trực tiếp theo vai trò, tìm, v1 khi v2 nháp/tương lai, version đã phát hành bất biến, đổi đối tượng, hết hạn, xung đột và lưu trữ. |
| API đơn | **PASS 25/25** trên schema tạm: học sinh/2 con, đổi ID, thu hồi liên kết, lỗi theo trường, gửi đồng thời/nhắc lại, retry sau đổi mẫu, snapshot mẫu, tiếp nhận lặp, quyền và không đổi điểm danh. |
| UI | **PASS 14/14** giao diện cô lập: nội quy, validation, hai con, xem lại, đổi mẫu giữ dữ liệu, khóa đổi con khi gửi, mã đơn, mẫu tại lúc nộp, Giáo vụ tiếp nhận/quản lý, mobile và English. **PASS 4 bước UI/API thật trên schema tạm**: gửi cho con thứ hai, chuyển con không thấy đơn sai phạm vi, Giáo vụ tìm mã và tiếp nhận, phụ huynh tải lại thấy trạng thái; số và checksum điểm danh không đổi. |
| Seed | **PASS** migration và seed trên schema tạm; chạy hai lần trên dev tạo 2 tài liệu/3 phiên bản/1 mẫu rồi 0 bản mới. Seed chạy lại không sửa dữ liệu người dùng; không tạo đơn trên dev. |
| Hồi quy Ngày 22 | **PASS 20/20 API**; `demo.management` mở D20-FAMILY và đối chiếu bảng/biểu đồ **2 học sinh Đạt**, đồng thời 11A1 21/30 = 70%, chưa ghi nhận 18 lượt. |
| Hồi quy điểm danh / xác thực | **PASS 38/38** điểm danh và **173 assertion xác thực**, **46 Google giả lập**, **43 OTP test mailbox**. Google OAuth/SMTP thật **CHƯA KIỂM TRA** trong lượt này. |
| Lint / build / health | **PASS** lint 108 PHP, `npm.cmd run build`, health API/DB HTTP 200 trực tiếp cổng 8000 và qua Vite 5173. Build còn cảnh báo chunk chính trên 500 kB. |
| Kiểm tra whitespace Git | **FAIL** `git diff --check`: [auth.php](../../backend/config/auth.php) có dòng trống cuối tệp. Đây là thay đổi local ngoài phần triển khai Ngày 23; không tự sửa cấu hình của người dùng. |
| Cleanup | Schema tạm đạt tự dọn. Một lượt UI ban đầu lỗi selector sau đổi nhãn, đã xác minh 0 kết nối, dọn đúng schema và chạy lại đạt; log private giữ theo runner. `thpt_management` và hai fixture cũ được giữ; khả năng khôi phục nguyên trạng hai fixture **CHƯA KIỂM TRA**. |

Trên dev trước/sau seed: `attendance_results` vẫn **65 dòng, checksum 133473016935**, `attendance_events` vẫn **65 dòng**. Kiểm thử gửi/tiếp nhận thật trên schema tạm cũng so sánh nội dung điểm danh trước/sau. Các lượt thử selector ban đầu và đồng bộ test đã được sửa, không tính là PASS; kết quả PASS ở bảng là lượt cuối.

Tổng cộng **120 ca nghiệp vụ PASS, 0 ca nghiệp vụ FAIL ở lượt chạy cuối** (19 API tài liệu, 25 API đơn, 14 UI cô lập, 4 bước UI/API thật, 20 API báo cáo, 38 điểm danh); ngoài ra có **262 assertion/kiểm tra xác thực PASS**. Kiểm tra whitespace toàn working tree **FAIL** do tệp cấu hình local nêu trên. **CHƯA KIỂM TRA** Google OAuth, SMTP thật và khả năng phục hồi nguyên trạng hai fixture cũ; không tính các mục này vào PASS.

## Tự thử

1. Đăng nhập `demo.student` hoặc `demo.guardian` → **Tài liệu & biểu mẫu** → **Đọc nội quy**. Nội quy **Mẫu minh họa** đang hiện **Phiên bản 1**; `demo.academic` vào **Quản lý tài liệu** có thể thấy **Phiên bản 2 · Bản nháp**. Tài liệu nhân sự không xuất hiện với tài khoản gia đình.
2. Đăng nhập `demo.guardian` → **Đơn xin nghỉ học** → chọn **Phạm Thu Hà · D9-HS002** (hoặc Nguyễn Minh Anh) → nhập ngày và lý do → **Xem lại** → kiểm tra tên/ngày → **Gửi đơn**. Ghi mã `LN-…` trên màn hình. Đây là thao tác tạo đơn thật trong môi trường demo local; chuyển con và vào **Xem đơn đã gửi** để kiểm tra phạm vi.
3. Đăng nhập `demo.academic` → **Đơn xin nghỉ học → Tiếp nhận đơn** → tìm chính mã `LN-…` vừa nhận → **Xem đơn → Đã tiếp nhận đơn**. Đăng nhập lại `demo.guardian`, chọn đúng con và mở **Xem đơn đã gửi** để thấy trạng thái. Tiếp nhận không phê duyệt và không cập nhật điểm danh. Có thể mở **Mẫu đơn** để tạo phiên bản mẫu mới; đơn cũ vẫn giữ snapshot của mẫu khi nộp.

Mật khẩu chỉ nằm trong [tệp tài khoản local](../../backend/storage/private/dev-users.local.json), không ghi trong báo cáo hay ảnh. Ảnh đơn dùng schema tạm với tài khoản/học sinh giả lập, mã trong ảnh không phải mã đã có sẵn trên dev.

## Ảnh và bàn giao

[Kho tài liệu](day-23/giao-dien/01-kho-tai-lieu.png) · [Nội quy hiệu lực](day-23/giao-dien/02-noi-quy-hieu-luc.png) · [Biểu mẫu mobile](day-23/giao-dien/03-bieu-mau-mobile.png) · [Đơn đã gửi](day-23/giao-dien/04-don-da-gui.png) · [Giáo vụ tiếp nhận](day-23/giao-dien/05-giao-vu-tiep-nhan.png). Ảnh chụp sau khi tải dữ liệu; không chụp mật khẩu.

Ngày 24 theo kế hoạch gốc: **AI phân tích xu hướng học tập và chuyên cần**. Cần xác định phạm vi dữ liệu và quyền trước khi xây dựng; Ngày 23 không triển khai AI hoặc phê duyệt nghỉ học.
