# Ngày 22/30 — Báo cáo, thống kê và biểu đồ cho Ban Giám hiệu

**17/12/2026 · Asia/Ho_Chi_Minh.** Báo cáo là dữ liệu tổng hợp, không cung cấp tên học sinh, nội dung trao đổi hay lý do kỷ luật cá nhân.

## Phạm vi và nguồn

Đã đọc bàn giao Ngày 21, tài liệu và mã điểm danh, tổng kết/công bố, cổng kết quả, sổ chủ nhiệm và dashboard. Tệp kế hoạch 30 ngày chưa có trong working tree; đã đọc `git show f335bcb:docs/ke-hoach-30-ngay.md` ở chế độ chỉ đọc: **Ngày 22: Báo cáo, thống kê và biểu đồ dành cho Ban Giám hiệu**; **Ngày 23: Tài liệu hành chính, nội quy và biểu mẫu điện tử**. Không khôi phục tệp kế hoạch.

Màn **Báo cáo và thống kê** nối từ dashboard và sidebar BGH, lọc năm học, học kỳ, khối, lớp và ngày đối chiếu sĩ số. Biểu đồ cột mức học tập có bảng số liệu kèm theo; các số đếm theo lớp, tiến độ, điểm danh và quyết định hiển thị rõ đơn vị. Thay năm/khối đặt lại lớp không hợp lệ; dữ liệu của yêu cầu cũ không được hiển thị dưới bộ lọc mới. Hỗ trợ VI/EN, trạng thái tải/lỗi và mobile.

[API báo cáo](../api/management-reports.md) và backend kiểm tra vai trò `MANAGEMENT` cùng các quyền tương ứng. Sĩ số dùng ghi danh có hiệu lực theo ngày, khử trùng toàn năm trước lọc; kết quả chỉ đọc con trỏ snapshot đã công bố có sự kiện và hash hợp lệ, không lấy điểm nháp. Nếu học sinh chuyển lớp, ưu tiên snapshot lớp tại ngày đối chiếu, nếu chưa có dùng snapshot đã công bố gần nhất cùng năm/kỳ; mỗi học sinh chỉ tính một lần vào lớp tại ngày đối chiếu. Lớp chưa tạo workflow tách khỏi lớp đang nháp. Điểm danh theo quy tắc Ngày 15, loại tiết hủy/thay thế, tách chưa ghi nhận. Khen thưởng/kỷ luật đếm bản ghi `decision` một lần theo ngày quyết định; ghi chú/đề xuất không tính.

Ngày đối chiếu áp dụng cho sĩ số và nhóm học sinh theo lớp; snapshot, workflow, điểm danh và quyết định phản ánh dữ liệu hiện tại trong học kỳ, không phải chức năng tua toàn bộ dữ liệu về quá khứ. Không có migration hay seed mới; dùng dữ liệu demo có sẵn, không cần bổ sung dữ liệu. Seed các ngày trước không bị chạy lại hay ghi đè.

## Đối chiếu bằng tay và dữ liệu demo

1. **11A1 · 2026–2027 · Học kỳ I:** từ dữ liệu điểm danh thực tế, 18 lượt có mặt, 3 đi muộn, 5 vắng có phép, 4 vắng không phép; tổng đã ghi nhận **30 lượt học sinh–tiết**, chưa ghi nhận **18 lượt**. Phép tính tay `(18 + 3) / 30 × 100 = 70%`; API trả `numerator=21`, `denominator=30`, `rate=70`, giao diện hiển thị **21 / 30 · 70%** và 18 lượt chưa ghi nhận. Tỷ lệ tính trên lượt **đã ghi nhận**, không bao gồm 18 lượt thiếu; muộn được cộng vào tử số.
2. **D20-FAMILY · 2025–2026 · Học kỳ I · ngày đối chiếu 15/01/2026:** snapshot đã công bố có 2 học sinh mức `pass` (Đạt); sĩ số 2. API và bảng/biểu đồ đều cho **2 đã công bố, 2 Đạt, 0 chưa có kết quả**. Điểm các môn không được dùng để tự suy diễn mức học tập.
3. **D19-READY · 2026–2027 · Học kỳ I:** workflow thực tế `draft/version 1`; tiến độ hiện **1 lớp/kỳ chưa gửi duyệt**, không cộng điểm nháp vào kết quả đã công bố. Lớp chưa có workflow hiện riêng **Chưa tạo hồ sơ**.
4. **11A1 / dữ liệu Ngày 21:** một ghi chú nội bộ, một đề xuất khen thưởng và một quyết định kỷ luật hư cấu; báo cáo tính **0 quyết định khen thưởng, 1 quyết định kỷ luật**. Đính chính lịch sử không làm tăng số bản ghi quyết định.
5. **10A1 · 2026–2027 · Học kỳ I:** API/UI cho **0 công bố, 3 học sinh chưa có kết quả, 0 Chưa đạt**; không biến dữ liệu thiếu thành mức Chưa đạt.

Các con số trên được kiểm tra tại thời điểm nghiệm thu và có thể thay đổi khi dữ liệu nghiệp vụ hoặc thời điểm các tiết bắt đầu thay đổi. Không dùng thông tin cá nhân trong ảnh hoặc tài liệu ngoài dữ liệu demo.

## Kiểm thử

| Nhóm | Kết quả thực tế |
|---|---|
| API Ngày 22 | **PASS 20/20** trên schema tạm: số kỳ vọng tính tay, snapshot, không công bố, pending vẫn giữ snapshot cũ, chuyển lớp, tránh trùng, thiếu workflow, 0% so với mẫu số 0, tiết hủy, quyết định/đề xuất, sai bộ lọc, quyền và JSON không lộ thông tin cá nhân. |
| Hồi quy nguồn | **PASS 38/38 điểm danh**, **30/30 workflow công bố**, **23/23 cổng kết quả**, **26/26 sổ chủ nhiệm**, trên schema tạm. |
| Đối chiếu UI/API demo | **PASS** hai Đạt từ snapshot D20, D19 ở nháp và không cộng điểm nháp, 11A1 21/30 = 70%, 18 chưa ghi nhận và một quyết định kỷ luật; ảnh chụp chỉ đọc dữ liệu demo. |
| UI tự động / build / lint / health | **PASS 13/13** kiểm thử UI cô lập: đổi năm/khối đặt lại lớp, phản hồi về ngược thứ tự, mẫu số 0 và 0% hợp lệ, phạm vi rỗng, bảng/biểu đồ, liên kết chờ duyệt, bàn phím, mobile, English. **PASS** lint 101 tệp PHP, `npm.cmd run build`, API và DB HTTP 200 trực tiếp cổng 8000 và qua Vite cổng 5173. Build còn cảnh báo chunk chính trên 500 kB. |
| Cleanup | Các lượt test thành công tự dọn schema tạm; giữ `thpt_management`, `thpt_day12_seed_test`, `thpt_day13_seed_test`, cấu hình và bộ test hồi quy. Hai fixture cũ **CHƯA KIỂM TRA** khả năng phục hồi nguyên trạng nên không xóa. |

Tổng cộng **150 ca PASS, 0 ca FAIL ở lượt chạy cuối** (20 API + 13 UI Ngày 22 và 117 ca hồi quy nguồn). Các bước đối chiếu demo read-only được ghi riêng ở trên; kiểm thử hoặc chức năng chưa chạy không được tính PASS.

## Hướng dẫn tự thử

1. Đăng nhập `demo.management` → **Báo cáo và thống kê**. Chọn **2026–2027 · Học kỳ I · 11A1**: mục Điểm danh có **21 / 30 = 70%**, **18 lượt chưa ghi nhận**; mục khen thưởng/kỷ luật có **0 / 1 quyết định**.
2. Đổi sang **2025–2026 · Học kỳ I · D20-FAMILY**, ngày **15/01/2026**: bảng và cột mức **Đạt = 2**, đã công bố **2**, chưa có kết quả **0**. Đổi sang **2026–2027 · Học kỳ I · D19-READY** để xem một lớp/kỳ chưa gửi duyệt, không có kết quả đã công bố.

Mật khẩu chỉ có trong [tệp tài khoản local](../../backend/storage/private/dev-users.local.json), không ghi vào báo cáo hay ảnh.

## Ảnh và bàn giao

Ảnh chụp sau khi dữ liệu demo tải xong: [tổng quan BGH](day-22/giao-dien/01-tong-quan-bgh.png), [kết quả lớp/kỳ](day-22/giao-dien/02-ket-qua-lop-ky.png), [tiến độ công bố](day-22/giao-dien/03-tien-do-cong-bo.png), [mobile](day-22/giao-dien/04-mobile.png), [kết quả mobile](day-22/giao-dien/04b-mobile-ket-qua.png), [English](day-22/giao-dien/05-english.png).

Ngày 23 theo kế hoạch gốc: **Tài liệu hành chính, nội quy và biểu mẫu điện tử**.
