# Ma trận quyền — thiết kế và mức triển khai

**Ngày 3 đã có xác thực Session, CSRF, Authenticate và Authorize.** Probe /api/auth/access đã kiểm tra quyền chức năng MANAGEMENT, hồ sơ tự thân/giám hộ/chủ nhiệm/Giáo vụ và phân công bộ môn qua DB. Các thao tác nghiệp vụ trong ma trận dưới đây vẫn là hợp đồng cho module ngày sau, chưa có API sửa hồ sơ, điểm, lịch hoặc báo cáo. Chi tiết phạm vi hiện thực tại [API auth](../api/auth.md). Ẩn nút frontend không phải kiểm soát quyền. Mặc định từ chối nếu không có dòng quyền hoặc không đạt mọi điều kiện.

| Mã vai trò | Vai trò |
|---|---|
| MANAGEMENT | Ban Giám hiệu |
| ACADEMIC_AFFAIRS | Giáo vụ |
| SUBJECT_TEACHER | Giáo viên bộ môn |
| HOMEROOM_TEACHER | Giáo viên chủ nhiệm |
| STUDENT | Học sinh |
| GUARDIAN | Phụ huynh |

Nhiều vai trò qua user_roles; quyền hợp các hành động hợp lệ, không hợp phạm vi của hai vai trò thành quyền mới. Mỗi thao tác kiểm tra user hoạt động, role, liên kết hồ sơ, lớp/môn/học kỳ và hiệu lực tại thời điểm nghiệp vụ. Quyền đọc dữ liệu nhạy cảm cần mục đích/nhiệm vụ được giao, không chỉ role.

| Nghiệp vụ | Quyền theo vai trò | Điều kiện phạm vi | Từ chối |
|---|---|---|---|
| Danh mục năm/kỳ/lớp/môn/phòng | ACADEMIC_AFFAIRS tạo/sửa; MANAGEMENT đọc; giáo viên đọc phần liên quan | Năm/kỳ hợp lệ; hồ sơ lịch sử giữ nguyên | Học sinh/phụ huynh sửa danh mục; thay năm lớp có dữ liệu mà bỏ kiểm tra |
| Hồ sơ cơ bản và xếp lớp | ACADEMIC_AFFAIRS quản lý; HOMEROOM_TEACHER đọc/sửa trường được giao; STUDENT đọc mình; GUARDIAN đọc con | Chủ nhiệm đúng lớp/ngày; guardian còn liên kết | GV bộ môn sửa hồ sơ; chủ nhiệm lớp khác; guardian hết hạn |
| Danh sách học sinh tiết học | SUBJECT_TEACHER đọc tên/mã tối thiểu | Phân công lớp/môn/kỳ hiệu lực, enrollment tại ngày tiết | Đọc toàn trường hoặc CCCD/sức khỏe qua API danh sách |
| CCCD | ACADEMIC_AFFAIRS đọc/sửa theo nhiệm vụ xác minh; STUDENT đọc bản che của mình | Endpoint riêng, allowlist cột, audit truy cập | MANAGEMENT/GV/GUARDIAN đọc mặc định; API thường trả nguyên CCCD |
| Địa chỉ và liên hệ gia đình | ACADEMIC_AFFAIRS đọc/sửa; HOMEROOM_TEACHER đọc liên hệ cần thiết lớp mình; STUDENT/GUARDIAN đọc trường được phép | Chỉ dữ liệu học sinh mình/liên kết hợp lệ; thay đổi do Giáo vụ xác minh | GV bộ môn xem địa chỉ; phụ huynh đọc gia đình học sinh khác |
| Sức khỏe và hoàn cảnh riêng | ACADEMIC_AFFAIRS được giao nhiệm vụ đọc/sửa; HOMEROOM_TEACHER chỉ cảnh báo hỗ trợ cần thiết; STUDENT/GUARDIAN đọc thông tin được trường cho phép | Quyền trường dữ liệu riêng + mục đích; chưa có cơ chế giao nhiệm vụ thì từ chối | BGH/GV lấy bệnh án đầy đủ theo role chung; xuất thông tin vào AI |
| Hồ sơ giáo viên | ACADEMIC_AFFAIRS quản lý; giáo viên đọc mình; MANAGEMENT xem thông tin công tác | Tách CCCD/địa chỉ khỏi danh bạ; không tự sửa vai trò từ hồ sơ | Học sinh/phụ huynh đọc hồ sơ riêng giáo viên |
| Phân công giáo viên | ACADEMIC_AFFAIRS quản lý; MANAGEMENT/GV đọc phạm vi nhiệm vụ | Cùng năm học, không overlap chủ nhiệm | Chủ nhiệm tự cấp mình quyền môn khác |
| Đăng ký lịch | SUBJECT_TEACHER đăng ký/sửa nháp của phân công; ACADEMIC_AFFAIRS quản lý | Đúng giáo viên/lớp/môn/kỳ; không xung đột phòng/giờ | GV đăng ký môn không dạy; sửa lịch published không duyệt |
| Duyệt/công bố/đổi phòng | ACADEMIC_AFFAIRS thực hiện; MANAGEMENT đọc | Audit lý do thay đổi, kiểm tra trùng | SUBJECT_TEACHER tự duyệt/công bố |
| Xem thời khóa biểu | Giáo viên xem lịch phân công/chủ nhiệm; MANAGEMENT/ACADEMIC_AFFAIRS đọc theo nhiệm vụ; STUDENT/GUARDIAN đọc lịch lớp học sinh | Học sinh chỉ published, enrollment đúng ngày tiết, tuần được chọn; guardian còn liên kết | Truyền class_id khác, xem lịch nháp hoặc guardian hết hạn |
| Điểm danh tiết | SUBJECT_TEACHER ghi/sửa; chủ nhiệm đọc tổng hợp; ACADEMIC_AFFAIRS quản lý theo nhiệm vụ | Đúng phân công và học sinh lớp tại ngày; buổi do chủ nhiệm được giao ghi | Chủ nhiệm ghi tiết môn không dạy; ghi điểm danh lớp khác |
| Nhập/sửa điểm | SUBJECT_TEACHER ghi; chủ nhiệm đọc tổng hợp lớp; MANAGEMENT/ACADEMIC_AFFAIRS đọc theo nhiệm vụ | Đúng phân công và kỳ, grade_book=draft | Chủ nhiệm sửa điểm mọi môn; sửa locked/approved/published |
| Chốt điểm | ACADEMIC_AFFAIRS | Từ draft, kiểm tra đầy đủ hợp lệ; audit | GV tự chốt; BGH bỏ bước chốt |
| Phê duyệt điểm | MANAGEMENT | Từ locked; audit | Giáo vụ/giáo viên tự duyệt |
| Công bố điểm | ACADEMIC_AFFAIRS | Từ approved; audit | Công bố nháp/chưa duyệt |
| Mở khóa điểm | MANAGEMENT cho phép qua hành động riêng | Lý do bắt buộc, thu hồi công bố, về draft, giữ lịch sử | Sửa trực tiếp published; yêu cầu thiếu lý do |
| Tra cứu điểm/kết quả | STUDENT đọc mình; GUARDIAN đọc con; nhân sự theo nhiệm vụ | Chỉ phiên bản published với học sinh/phụ huynh, liên kết còn hiệu lực | Đọc điểm người khác, điểm draft hoặc bản đã thu hồi |
| Khen thưởng/kỷ luật, hỗ trợ, ngoại khóa | ACADEMIC_AFFAIRS quản lý; HOMEROOM_TEACHER đề xuất/theo dõi lớp; MANAGEMENT duyệt; STUDENT/GUARDIAN đọc nội dung được công bố của mình/con | Giới hạn thông tin kỷ luật/gia đình; người phụ trách kế hoạch | GV môn đọc mọi hồ sơ kỷ luật; xuất công khai |
| Báo cáo/AI | MANAGEMENT/ACADEMIC_AFFAIRS theo nhiệm vụ; GV tổng hợp lớp/phân công | Lọc phạm vi trước tổng hợp và trước tải file; giảm dữ liệu nhạy cảm | STUDENT/GUARDIAN xem báo cáo toàn trường; AI tự sửa điểm |
| Quy chế/biểu mẫu | ACADEMIC_AFFAIRS quản lý; các role đọc nội dung published được phép; STUDENT/GUARDIAN gửi biểu mẫu của mình/con | File riêng tải qua backend, kiểm tra người gửi/đối tượng | Dùng URL file để bỏ qua phân quyền; đọc submission người khác |
| Quản trị tài khoản/vai trò | Chưa cấp cho role nghiệp vụ ở Ngày 2 | Ngày 3 cần xác định người được giao quản trị; không có tài khoản mặc định | Tự đăng ký role quyền cao, đổi role từ request hồ sơ |

## Ví dụ bắt buộc: chủ nhiệm 10A1, dạy Toán 10A2

Tài khoản giáo viên có SUBJECT_TEACHER + HOMEROOM_TEACHER. Được xem/quản lý trường hồ sơ được giao của 10A1 trong khoảng chủ nhiệm. Được nhập điểm Toán và điểm danh tiết Toán 10A2 trong học kỳ được phân công khi sổ draft. **Không** được sửa điểm Văn 10A1, điểm Toán 10A1 nếu không có phân công, hoặc điểm Văn 10A2. Không được công bố/duyệt điểm dù có hai vai trò.

Nếu học sinh chuyển 10A1 → 10A2, phạm vi đọc hồ sơ hiện hành của chủ nhiệm thay đổi theo ngày; phạm vi điểm lịch sử phải xét enrollment ở kỳ/ngày đánh giá. Phụ huynh bị thu hồi liên kết mất quyền ngay cả khi biết student_id. Backend phải từ chối cả yêu cầu đổi ID trên URL, query và JSON body.
