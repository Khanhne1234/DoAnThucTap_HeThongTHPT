# API báo cáo Ban Giám hiệu — Ngày 22

API chỉ đọc, dùng phiên đăng nhập và định dạng lỗi/envelope chung. Mỗi yêu cầu kiểm tra vai trò `MANAGEMENT` cùng ba quyền `STUDENTS_READ`, `GRADES_SUMMARY`, `ATTENDANCE_REPORT`; không trả danh sách học sinh, điểm cá nhân, nội dung sổ chủ nhiệm hoặc lý do kỷ luật.

| Phương thức | Đường dẫn | Kết quả |
|---|---|---|
| GET | `/api/management-report/options` | Năm học, học kỳ, lớp và khối phục vụ bộ lọc |
| GET | `/api/management-report?year_id=…&semester_id=…&as_of=…&grade=…&class_id=…` | Tổng hợp theo cùng phạm vi; năm/học kỳ bắt buộc, ngày/khối/lớp tùy chọn |

`as_of` là ngày đối chiếu **sĩ số**, thuộc năm học; mặc định là ngày hiện tại hoặc ngày kết thúc học kỳ nếu đã qua. Khối/lớp phải hợp lệ trong năm đã chọn, kỳ phải thuộc năm. Bộ lọc sai trả 422; chưa đăng nhập 401, không đủ vai trò/quyền 403. Tên lớp và mã trạng thái là thông tin tổng hợp được phép trả; danh sách lớp chờ duyệt gồm mã lớp, học kỳ và phiên bản workflow, không chứa học sinh.

## Nguồn và công thức

- `enrollment`: học sinh có ghi danh không bị hủy và có hiệu lực tại `as_of`. Nếu dữ liệu ghi danh chồng lấn, chọn ghi danh có ngày bắt đầu mới nhất, nếu bằng nhau chọn ID mới nhất **trên toàn năm trước khi lọc lớp/khối**, để một học sinh chỉ tính một lần. `by_class` là số lượng theo lớp tại ngày đối chiếu.
- `learning`: chỉ đọc snapshot có `published_snapshot_id` thuộc workflow, có sự kiện `publish` và hash/khóa phạm vi khớp. Không dùng sổ nháp hay suy diễn kết quả từ điểm môn; một bản mới chờ duyệt không làm mất bản đã công bố. Roster theo `as_of`, tính mỗi học sinh một lần. Nếu chuyển lớp, ưu tiên snapshot công bố của lớp tại `as_of`; nếu chưa có, chọn snapshot công bố mới nhất của học sinh cùng năm/kỳ theo thời điểm công bố, rồi ID snapshot khi đồng thời. Kết quả được nhóm về lớp tại `as_of`; các nguồn khác kỳ không được dùng. `published` và `missing` phân biệt kết quả chưa công bố với mức `fail` (Chưa đạt). `levels` dùng `excellent`, `good`, `pass`, `fail` theo dự án. `rate` là tỷ lệ học sinh có kết quả công bố / sĩ số đối chiếu, có `numerator`, `denominator`, là `null` khi mẫu số bằng 0.
- `workflow`: đếm **lớp/học kỳ** theo trạng thái hiện tại. `not_started` là lớp chưa có hồ sơ workflow, tách biệt `draft`; còn lại `pending`, `returned`, `approved`, `published`. `pending_classes` dùng để mở danh sách chờ duyệt.
- `attendance`: dùng tổng hợp Ngày 15 trong học kỳ và phạm vi lớp/khối đã chọn, chỉ tiết công bố đã bắt đầu; tiết hủy/thay thế bị loại. Đơn vị là **lượt học sinh–tiết**. `numerator = present + late`; `denominator` là số lượt đã ghi nhận bốn trạng thái; `rate = numerator / denominator × 100`, làm tròn một chữ số, hoặc `null` khi mẫu số 0. `unrecorded` tách riêng và không nằm trong mẫu số này.
- `decisions`: số **bản ghi quyết định** `status=decision`, theo `decision_date` thuộc học kỳ và lớp phát sinh, chia `reward`/`discipline`. Mỗi bản ghi hiện hành tính một lần, không đếm các dòng audit đính chính, ghi chú hoặc đề xuất.

Số liệu workflow, snapshot công bố, điểm danh và quyết định phản ánh trạng thái dữ liệu hiện tại; `as_of` không phải thời điểm khôi phục lịch sử toàn hệ thống. Mọi tỷ lệ trả cả tử và mẫu; `0` là kết quả hợp lệ khác với `null` khi không có mẫu số.
