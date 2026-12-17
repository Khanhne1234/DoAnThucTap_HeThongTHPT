# Tổng kết Ngày 23/30 — Tài liệu, nội quy và biểu mẫu

**17/12/2026 — Đã triển khai kho tài liệu theo đối tượng và đơn xin nghỉ học.** Giáo vụ quản lý phiên bản và tiếp nhận đơn; học sinh/phụ huynh chỉ đọc tài liệu được phát hành và gửi/xem đơn trong phạm vi của mình/con. Tiếp nhận không đồng nghĩa phê duyệt và không thay đổi điểm danh.

- Demo: nội quy **Mẫu minh họa** phiên bản 1 đã phát hành, phiên bản 2 nháp; tài liệu nhân sự và mẫu đơn đã sẵn sàng. `demo.guardian` có thể chọn hai con; `demo.academic` tìm mã và tiếp nhận. Seed chạy lại không ghi đè và không tạo sẵn đơn trên dev.
- **19/19 API tài liệu, 25/25 API đơn, 14/14 UI cô lập và 4 bước UI/API thật PASS**; hồi quy báo cáo 20/20, điểm danh 38/38 và xác thực đạt. PHP lint 108 tệp, build, health đạt. Giữ database chính, hai fixture cũ và mã test; schema tạm đã dọn.
- Ngày 24 theo kế hoạch gốc: **AI phân tích xu hướng học tập và chuyên cần**.

[Báo cáo và ảnh Ngày 23](docs/progress/day-23.md) · [API tài liệu và đơn](docs/api/documents-and-leave.md) · [Kiểm kê cleanup](docs/database/test-cleanup.md#kiểm-tra-ngày-23)

---

# Tổng kết Ngày 22/30 — Báo cáo, thống kê và biểu đồ cho Ban Giám hiệu

**17/12/2026 — Đã triển khai báo cáo BGH theo năm, kỳ, khối, lớp và ngày đối chiếu sĩ số.** Sĩ số khử trùng theo lịch sử ghi danh; kết quả chỉ dùng snapshot đã công bố; tiến độ tách lớp chưa tạo hồ sơ; điểm danh loại tiết hủy và tách lượt chưa ghi nhận; khen thưởng/kỷ luật chỉ đếm quyết định đã ban hành. API không trả thông tin cá nhân.

- Demo `demo.management`: **11A1 · 2026–2027 · kỳ I** có tỷ lệ `(18 + 3) / 30 = 70%`, còn 18 lượt chưa ghi nhận và một quyết định kỷ luật; **D20-FAMILY · 2025–2026 · kỳ I** có hai học sinh mức Đạt; D19-READY vẫn nháp. Không cần migration hoặc seed mới.
- **20/20 API và 13/13 UI Ngày 22 PASS**; hồi quy điểm danh 38, công bố 30, cổng kết quả 23, sổ chủ nhiệm 26 PASS. Lint 101 PHP, build và health đạt; schema tạm đã dọn, giữ database chính và hai fixture cũ.
- Ngày 23 theo kế hoạch gốc: **Tài liệu hành chính, nội quy và biểu mẫu điện tử**.

[Báo cáo và ảnh Ngày 22](docs/progress/day-22.md) · [API báo cáo BGH](docs/api/management-reports.md) · [Kiểm kê cleanup](docs/database/test-cleanup.md#kiểm-tra-ngày-22)

---

# Tổng kết Ngày 21/30 — Khen thưởng, kỷ luật và theo dõi chủ nhiệm

**17/12/2026 — Đã triển khai sổ theo dõi nội bộ của giáo viên chủ nhiệm.** Các bản ghi ghi chú, đề xuất và văn bản quyết định đã ban hành được phân biệt; quyền, ngày phân công/ghi danh, version, chống gửi trùng và lịch sử được kiểm tra ở backend. Ghi nhận quyết định không đồng nghĩa ký, duyệt hay công bố.

- `demo.homeroom` mở **Lớp chủ nhiệm → 11A1 → Nguyễn Minh Anh** để xem ba bản ghi hư cấu và thử ghi chú; Giáo vụ có quyền ghi nhận văn bản, BGH tra cứu, học sinh/phụ huynh chưa được mở sổ nội bộ. Cần nhà trường xác nhận danh mục, thẩm quyền, quy trình duyệt và công bố trước khi bổ sung.
- **26/26 API, 10/10 UI cô lập và 2/2 UI/API thật Ngày 21; 23/23 API và 6/6 UI hồi quy Ngày 20 PASS**; seed không nhân đôi và giữ chỉnh sửa; migration 022, PHP lint, build và health đạt. Các schema tạm đã dọn; giữ database chính và hai fixture cũ.
- Ngày 22 theo kế hoạch gốc: **Báo cáo, thống kê và biểu đồ dành cho Ban Giám hiệu**.

[Báo cáo và ảnh Ngày 21](docs/progress/day-21.md) · [API sổ chủ nhiệm](docs/api/homeroom-tracking.md) · [Kiểm kê cleanup](docs/database/test-cleanup.md#kiểm-tra-ngày-21)

---

# Tổng kết Ngày 20/30 — Cổng kết quả học tập

**17/12/2026 — Đã triển khai và kiểm thử cổng học sinh/phụ huynh.** API chỉ trích phần học sinh được phép xem từ snapshot đã công bố, kiểm tra liên kết phụ huynh mỗi lần đọc, giữ kết quả cũ khi có bản mới đang chờ. Không có migration mới.

- Dữ liệu demo: `demo.student` xem Nguyễn Minh Anh; `demo.guardian` đổi giữa Nguyễn Minh Anh và Phạm Thu Hà ở **D20-FAMILY · 2025–2026 · Học kỳ I**. Toán lần lượt 0,0 và 7,0; lớp 11A1 năm hiện tại có kỳ chưa công bố. Seed chạy lại an toàn; D19-READY vẫn ở nháp và 10A1 vẫn là ca thiếu dữ liệu.
- Kiểm thử: **23/23 API Ngày 20, 12/12 UI giả lập, 30/30 workflow Ngày 19, 38/38 API và 21/21 tính toán Ngày 18 PASS**; xác thực, PHP lint, build, health và đối chiếu snapshot–API–UI PASS. Google OAuth/SMTP thật chưa kiểm tra trong lượt này.
- Giữ nguyên database chính và hai schema fixture cũ; schema tạm kiểm thử thành công đã tự dọn. Ngày 21 theo kế hoạch gốc: **Khen thưởng, kỷ luật và theo dõi học sinh chủ nhiệm**.

[Báo cáo và ảnh Ngày 20](docs/progress/day-20.md) · [API cổng kết quả](docs/api/learning-results.md) · [Kiểm kê cleanup](docs/database/test-cleanup.md#kiểm-tra-ngày-20)

---

# Tổng kết Ngày 19/30 — Chốt, phê duyệt và công bố điểm

**17/12/2026 — Đã triển khai và kiểm thử quy trình lớp–học kỳ.** Đối chiếu kế hoạch gốc tại `f335bcb` bằng Git chỉ đọc; tệp kế hoạch chưa được khôi phục. Cổng học sinh và phụ huynh chưa được mở.

- Giáo vụ kiểm tra, chốt/gửi và công bố; BGH duyệt hoặc trả kèm lý do. Snapshot, lịch sử, transaction, version và phân quyền được kiểm tra ở backend. Sổ lớp/kỳ đang chờ duyệt, đã duyệt hoặc đã công bố bị khóa sửa.
- Snapshot công bố không thay đổi khi nguồn hoặc cấu hình thay đổi. Nguồn điểm từ lớp cũ không khóa chéo; trước duyệt/công bố có kiểm tra thay đổi và yêu cầu gửi lại nếu cần.
- Lớp demo **D19-READY · kỳ I** đủ điều kiện và đang để nháp; **10A1 · kỳ I** có dữ liệu thiếu. Giữ **11 tài khoản demo**. Tình huống kế hoạch giáo dục cá nhân đã biết được đánh dấu và chặn; nghiệp vụ đánh giá riêng chưa triển khai.
- **30 kiểm tra API workflow, 9 kiểm tra UI và 12 kiểm tra luồng/ảnh PASS**. Hồi quy tổng kết, sổ điểm, nhận xét, điểm danh và xác thực, cùng lint, build, health PASS. Schema tạm đã dọn; giữ hai schema fixture cũ.
- **Ngày 20 theo kế hoạch:** cổng tra cứu kết quả cho học sinh và phụ huynh, chỉ đọc snapshot công bố và kiểm tra quan hệ từng học sinh.

[Báo cáo và ảnh Ngày 19](docs/progress/day-19.md) · [API sổ điểm và công bố](docs/api/gradebooks.md#quy-trình-chốt-duyệt-và-công-bố--ngày-19) · [Kiểm kê cleanup](docs/database/test-cleanup.md#kiểm-tra-ngày-19) · [Báo cáo Ngày 18](docs/progress/day-18.md)
