# Ngày 21/30 — Khen thưởng, kỷ luật và theo dõi học sinh chủ nhiệm

**17/12/2026 · Asia/Ho_Chi_Minh.** Dữ liệu minh họa đều hư cấu, không thay đổi điểm, kết quả học tập hoặc xếp hạng.

## Phạm vi và quyết định nghiệp vụ

Đã đọc bàn giao Ngày 20, API tra cứu kết quả, hồ sơ học sinh, phân công chủ nhiệm, ghi danh và ma trận quyền. Tệp kế hoạch chưa có trong working tree; dùng `git show f335bcb:docs/ke-hoach-30-ngay.md` chỉ đọc: **Ngày 21: Khen thưởng, kỷ luật và theo dõi học sinh chủ nhiệm**; **Ngày 22: Báo cáo, thống kê và biểu đồ dành cho Ban Giám hiệu**. Không khôi phục tệp kế hoạch.

GVCN đi từ dashboard hoặc **Lớp chủ nhiệm**, chọn năm/lớp/học sinh để xem dòng thời gian; có liên kết hồ sơ học sinh và từ hồ sơ quay về sổ theo dõi. Bản ghi có loại, ngày, lớp phát sinh và trạng thái **nội bộ**, **đề xuất** hoặc **ghi nhận quyết định đã ban hành**. Ghi chú hỗ trợ lưu ngày hẹn và cập nhật kết quả trên cùng bản ghi. Khen thưởng lưu thành tích/hình thức; kỷ luật lưu sự việc/lý do/hình thức xử lý và căn cứ. Không tự đặt danh mục hay tự tạo quyết định pháp lý từ ghi chú.

Ma trận hiện có định hướng Giáo vụ quản lý, GVCN đề xuất/theo dõi, BGH duyệt và gia đình chỉ xem nội dung được công bố. Tuy nhiên dự án chưa xác nhận quy trình duyệt, công bố quyết định, danh mục hình thức hoặc thẩm quyền ký. Vì vậy Ngày 21 **chỉ ghi nhận văn bản đã ban hành** bởi Giáo vụ có `STUDENTS_WRITE`, không tạo chức năng ký/duyệt hay tự công bố. BGH có `STUDENTS_READ` tra cứu nội bộ nhưng chưa có thao tác duyệt. Học sinh/phụ huynh chưa có API xem hồ sơ này; cần nhà trường xác nhận quy trình, phạm vi công bố và thẩm quyền trước khi mở. Không liên kết vào dữ liệu sổ điểm.

## API, bảo mật và dữ liệu

Migration [022_homeroom_tracking.sql](../../backend/database/migrations/022_homeroom_tracking.sql) thêm bảng bản ghi và lịch sử, không sửa dữ liệu cũ. [API sổ chủ nhiệm](../api/homeroom-tracking.md) kiểm tra từng yêu cầu, vai trò GVCN, phân công hiện hiệu lực và ngày phát sinh thuộc cả phân công lẫn ghi danh. Giáo viên kiêm nhiệm chỉ có phạm vi chủ nhiệm thực sự; học sinh chuyển lớp vẫn có lịch sử thuộc lớp cũ, theo quyền truy cập hiện tại. Bản ghi nội bộ không được trả qua API gia đình.

Mỗi bản ghi có version, lịch sử trước/sau, người thực hiện và thời gian; sửa đồng thời bị 409. Tạo với `request_key` ổn định ngăn bấm lưu hai lần tạo hai bản ghi; lưu và audit trong transaction. BGH được đọc nhưng không ghi; GVCN được thêm/sửa ghi chú và đề xuất theo phân công nhưng không sửa quyết định; Giáo vụ có `STUDENTS_WRITE` được ghi nhận văn bản đã ban hành. Các trường quyết định yêu cầu ngày, căn cứ và chi tiết phù hợp.

Đã sao lưu `thpt_management` trước migration. Seeder [demo-homeroom-tracking-day21.php](../../backend/database/seeds/demo-homeroom-tracking-day21.php) dùng tài khoản demo có quyền và API nghiệp vụ ở tầng service, tạo ba bản ghi hư cấu của **Nguyễn Minh Anh · HS001 · 11A1 · 2026–2027**: một ghi chú có ngày hẹn, một thành tích đề xuất, một quyết định kỷ luật hư cấu có căn cứ. Chạy lần hai tạo **0** bản ghi và không ghi đè thay đổi người dùng. Kiểm thử trên schema tạm còn sửa bản ghi rồi chạy lại để xác nhận nội dung sửa được giữ.

Sau seed: **11 tài khoản demo**, 3 bản ghi và 3 sự kiện tạo; **D19-READY draft/version 1**, **D20-FAMILY published/version 4** được giữ. Giáo viên kiêm nhiệm `demo.teacher` phụ trách **12A1**; Trần Gia Linh (D9-HS004) là học sinh ngoài phạm vi `demo.homeroom`. Các trường hợp 10A1 thiếu dữ liệu và hai con ở D20-FAMILY được giữ.

## Kiểm thử

| Nhóm | Kết quả |
|---|---|
| API Ngày 21 | **PASS 26/26** trên schema tạm: tạo, cập nhật cùng bản ghi, lịch sử trước/sau, trùng lệnh, hai yêu cầu đồng thời, version cũ, quyền Giáo vụ/BGH/GVCN/GV kiêm nhiệm, ngày hiệu lực, chuyển lớp, danh sách/chi tiết ngoài phạm vi, HS/PH bị chặn và các trường quyết định. |
| Seed/migration | **PASS** migration 022 và seed trên schema tạm; seed hai lần trên dev tạo 3 rồi 0 bản ghi. Kiểm thử seed trên schema tạm xác nhận không ghi đè chỉnh sửa, không nhân đôi lịch sử và giữ số lượng dữ liệu Ngày 20. |
| Hồi quy Ngày 20 | **PASS 23/23 API**, và **PASS 6/6 UI** read-only trên demo: phụ huynh đổi hai con có Toán 0,0/7,0 và kỳ chưa công bố. Runner UI cũ ban đầu lỗi do không chờ React cập nhật; đã sửa đồng bộ và chạy lại đạt. |
| Health / PHP lint | **PASS** 98 tệp PHP lint; API và DB HTTP 200 trực tiếp cổng 8000 và qua Vite 5173. |
| UI Ngày 21 / build | **PASS 10/10 UI cô lập**; **PASS 2/2 UI/API thật trên schema tạm**: tạo ghi chú và ngày hẹn, cập nhật kết quả rồi tải lại và xem lịch sử. Ảnh read-only trên dữ liệu demo kiểm tra lớp, dòng thời gian, quyết định, mobile và English. `npm.cmd run build` **PASS**, còn cảnh báo chunk lớn hơn 500 kB. |
| Dọn dữ liệu kiểm thử | Schema tạm các lượt đạt tự dọn. Hai lượt migration lỗi ban đầu được preview, xác nhận `CONNECTIONS=0`, dọn đúng ID; giữ log chẩn đoán private. Hai fixture `thpt_day12_seed_test`, `thpt_day13_seed_test` và `thpt_management` được giữ. |

Quy trình duyệt/ký/công bố khen thưởng và kỷ luật, danh mục hình thức và quyền gia đình: **CHƯA TRIỂN KHAI / cần nhà trường xác nhận**. Không khẳng định đã kiểm thử dịch vụ gửi thông báo hay gửi email thật.

Tổng cộng **67 ca PASS, 0 ca FAIL ở lượt chạy cuối** (26 API Ngày 21, 10 UI cô lập, 2 luồng UI/API thật, 23 API và 6 UI hồi quy Ngày 20). Các lượt thử migration và đồng bộ UI lỗi trong quá trình làm đã được sửa và chạy lại; mô tả cleanup và kết quả phân biệt ở trên. Những nội dung chưa triển khai không được tính là PASS.

## Tự thử trong vài phút

1. Đăng nhập `demo.homeroom` → **Lớp chủ nhiệm** → năm **2026–2027** → **11A1** → **Nguyễn Minh Anh · HS001**. Xem dòng thời gian, chọn **Xem chi tiết** ở từng loại để xem ngày, trạng thái, căn cứ và lịch sử.
2. Bấm **Thêm bản ghi** → chọn ghi chú, nhập ngày, nội dung, việc cần theo dõi và ngày hẹn → **Lưu**. Mở bản ghi mới → **Chỉnh sửa**, cập nhật kết quả theo dõi → **Lưu**, tải lại trang và xem lịch sử. Thao tác này ghi dữ liệu thật trong môi trường demo local.
3. Đăng nhập `demo.academic` → **Lớp chủ nhiệm** → chọn 11A1/HS001 để xem hoặc ghi nhận thông tin một quyết định hư cấu đã ban hành. `demo.management` chỉ xem; `demo.teacher` chủ nhiệm 12A1 không được xem ghi chú 11A1. Mật khẩu chỉ có trong [tệp tài khoản local](../../backend/storage/private/dev-users.local.json).

## Ảnh nghiệm thu

[Lớp chủ nhiệm](day-21/giao-dien/01-lop-chu-nhiem.png) · [Dòng thời gian](day-21/giao-dien/02-dong-thoi-gian.png) · [Chi tiết quyết định](day-21/giao-dien/03-chi-tiet-quyet-dinh.png) · [Mobile](day-21/giao-dien/04-mobile.png) · [English](day-21/giao-dien/05-english.png). Ảnh chụp sau khi dữ liệu demo tải xong, không chứa mật khẩu.

## Bàn giao Ngày 22

Theo kế hoạch gốc: **Báo cáo, thống kê và biểu đồ dành cho Ban Giám hiệu**. Cần tiếp tục tuân thủ phân quyền và không đưa ghi chú nội bộ hoặc thông tin nhạy cảm vào báo cáo ngoài phạm vi được cấp.
