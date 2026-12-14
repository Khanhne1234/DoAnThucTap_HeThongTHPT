# Quy tắc nghiệp vụ và quyết định Ngày 2

## Mức bảo đảm hiện tại

15 bảng nền tảng đã triển khai. PK, FK, UNIQUE, NOT NULL và CHECK trong [từ điển dữ liệu](data-dictionary.md) được MariaDB thực thi. Các quy tắc liên bảng/khoảng thời gian bên dưới **CHƯA được Backend thực thi**; không có API ghi nghiệp vụ ở Ngày 2. Thiết kế không đồng nghĩa đã bảo đảm. Luồng xác thực/session/middleware bắt đầu Ngày 3.

## Năm học, học kỳ, lớp và hồ sơ

- Một lớp thuộc một năm học; mã lớp duy nhất trong năm, có thể dùng lại ở năm khác. Khối 10/11/12 dùng CHECK, không cần bảng khối riêng ở giai đoạn này.
- Năm có học kỳ số 1/2 duy nhất. CHECK đầu/cuối trên mỗi hàng; giới hạn học kỳ trong năm, không chồng nhau và phân công cùng năm cần tầng nghiệp vụ.
- Xếp lớp dùng lịch sử class_enrollments, không gán class_id trực tiếp vào students. Ngày bắt đầu/kết thúc bao gồm cả hai đầu; ends_on NULL là không giới hạn. Chuyển lớp đóng dòng cũ ở ngày trước ngày chuyển rồi tạo dòng mới; không xóa dòng cũ. status=cancelled không có hiệu lực; ended chỉ có hiệu lực trong khoảng lịch sử.
- homeroom_assignments lưu khoảng hiệu lực tương tự, một lớp không có hai chủ nhiệm trùng ngày.
- teaching_assignments duy nhất theo (teacher,class,subject,semester), cho phép nhiều giáo viên cùng dạy một môn nếu trường phân công; không tự suy ra từ chủ nhiệm. is_active=0 ngừng quyền ghi mới nhưng giữ lịch sử.
- student_guardians có một dòng/cặp, loại quan hệ không tự cấp quyền. Phải is_active=1 và ngày truy cập trong khoảng hiệu lực; thu hồi ngay bằng is_active=0/ends_on. Cần nhật ký kiểm toán ở module hồ sơ trước khi hỗ trợ tái liên kết hoặc sửa phạm vi.
- Các hồ sơ có thể chưa có tài khoản (user_id NULL). UNIQUE(user_id) trong từng bảng tránh nhiều hồ sơ cùng loại dùng một tài khoản; nếu về sau cấm cùng user xuất hiện ở nhiều loại hồ sơ, cần quy tắc liên bảng riêng. Ngày 2 không tự tạo user hoặc cấp role.
- CCCD, địa chỉ, gia đình và sức khỏe là các cột/bảng dự kiến, chưa lưu dữ liệu thật. Quyền chi tiết trong [ma trận](../use-cases/access-matrix.md). Danh sách thông thường không SELECT * từ bảng nhạy cảm.

## Giao dịch và khóa khi có API nghiệp vụ

- Mỗi thao tác chuyển lớp: BEGIN; SELECT students theo PK FOR UPDATE; đọc các enrollment không cancelled, kiểm tra giao nhau với khoảng mới; khóa lớp liên quan theo thứ tự ID tăng; kiểm tra năm và ngày; cập nhật lịch sử + ghi audit; COMMIT. Tất cả entry point ghi phải tuân theo cùng quy trình, kể cả import. Khóa bản ghi cha bảo vệ trường hợp chưa có dòng con, không chỉ khóa kết quả truy vấn trống.
- Phân công chủ nhiệm: khóa classes theo PK trước, kiểm tra mọi khoảng của lớp; kiểm tra hiệu lực giáo viên/năm; ghi cùng transaction. Nếu hạn chế giáo viên chỉ có một lớp chủ nhiệm, khóa teachers trước theo thứ tự thống nhất rồi classes; thống nhất thứ tự khóa toàn bộ module để tránh deadlock.
- Phân công bộ môn: khóa academic_years, semester và classes theo thứ tự thống nhất; so sánh academic_year_id của lớp và học kỳ. Khi đổi ngày/năm của bản ghi cha phải kiểm tra lại các con, không chỉ lúc tạo. Không cho đổi năm lớp đã phát sinh học tập nếu không có quy trình chuyển đổi riêng.
- Retry cả transaction khi deadlock, có idempotency key ở thao tác import/ghi có thể gửi lại. UNIQUE chỉ ngăn bản ghi trùng chính xác, không ngăn chồng lấn ngày.
- Đây là cơ chế phải triển khai và kiểm thử ở module tương ứng; kiểm thử ngăn overlap và sai năm được HOÃN, không đánh dấu PASS.

## Thời khóa biểu và điểm danh — thiết kế

- Một timetable_entries là một tiết/buổi có ngày thực tế, giờ bắt đầu/kết thúc, period, phân công và phòng. Lớp/môn/giáo viên suy ra từ teaching_assignment, tránh ba bản sao không nhất quán. Chụp giờ thực tế để thay đổi danh mục tiết không sửa lịch đã công bố.
- draft → submitted (giáo viên được phân công đăng ký) → approved (Giáo vụ duyệt) → published (Giáo vụ công bố). Lịch hủy có trạng thái cancelled và lịch sử, không xóa.
- Kiểm tra trùng lớp, giáo viên, phòng theo giao nhau thời gian (giờ cuối không tính vào khoảng, nên hai tiết liền nhau hợp lệ). Khóa bản ghi cha lớp/giáo viên/phòng theo thứ tự ID trước khi kiểm tra và ghi. Mọi thay đổi/đổi phòng có actor, thời điểm, lý do và old/new trong timetable_events. Sửa lịch công bố phải được Giáo vụ duyệt lại; không lộ bản nháp cho học sinh.
- Tra cứu tuần dùng khoảng [thứ Hai 00:00, thứ Hai tuần sau), Asia/Bangkok. Backend lọc published và lớp có enrollment hợp lệ tại ngày tiết học. Học sinh không được tự truyền class_id để đọc lớp khác. Phụ huynh còn cần liên kết hợp lệ hiện tại.
- attendance_sessions theo buổi hoặc tiết thực tế; attendance_records theo học sinh tại ngày điểm danh. Với tiết, phải thuộc lớp/môn phân công của giáo viên; điểm danh buổi do chủ nhiệm/nhân sự được giao. Lưu present/late/absent_excused/absent_unexcused, người sửa và audit; không biến dữ liệu thiếu thành có mặt.

## Điểm, kết quả và phê duyệt — thiết kế

- grade_books gắn phân công; grade_items gồm regular/midterm/final. score NULL nghĩa chưa nhập, score 0 là đã nhập. Không tự điền 0 cho điểm thiếu.
- draft: SUBJECT_TEACHER nhập/sửa đúng phân công đang hiệu lực; ACADEMIC_AFFAIRS chốt sang locked; MANAGEMENT phê duyệt sang approved; ACADEMIC_AFFAIRS công bố sang published. Học sinh/phụ huynh chỉ đọc phiên bản published và đúng người.
- Mọi chuyển trạng thái ghi grade_state_events; mọi thay đổi điểm/nhận xét ghi old/new, actor, lý do trong grade_value_history trong cùng transaction. Dùng version để phát hiện cập nhật cũ, khóa grade_books trước khi sửa, kiểm tra trạng thái sau khi khóa.
- Chỉ MANAGEMENT được cho phép mở khóa bằng thao tác riêng có lý do; trả về draft, thu hồi công bố hiện hành và phải chạy lại chốt/duyệt/công bố. Không sửa trực tiếp bản published. Giữ snapshot semester_results và lịch sử cũ; không trình bày snapshot đã thu hồi như kết quả hiện hành.
- Tính điểm trung bình, nhận xét, xếp loại và xếp hạng tham chiếu academic_rule_versions đã được trường xác nhận. Ngày 2 không tự quyết hệ số, làm tròn, xử lý đồng hạng hoặc quy định học vụ. Thiếu quy tắc thì chưa tính kết quả chính thức.
- Báo cáo và AI dùng đúng phạm vi, dữ liệu đã được phép xem; AI không tự thay đổi điểm, kỷ luật hoặc xếp loại.

## Phân hệ mở rộng và lưu trữ

student_decisions lưu khen thưởng/kỷ luật; support_plans/support_updates theo dõi hỗ trợ; activities/activity_participants quản lý ngoại khóa. documents phân loại regulation/template/other; form_submissions lưu biểu mẫu và người gửi. reports chứa snapshot theo bộ lọc được phép; insight_runs/recommendations lưu phiên bản mô hình, phạm vi và người duyệt.

File ở storage/private, chỉ tải qua endpoint đã xác thực/phân quyền; không trả private_path cho người dùng. Không gửi CCCD/sức khỏe/gia đình vào dịch vụ AI; cần chính sách đồng ý/lưu trữ khi triển khai. Các FK dự kiến RESTRICT; không cascade hồ sơ/điểm/lịch sử. Chỉ dùng tài khoản is_active, hồ sơ is_active, thời hạn liên kết và trạng thái để vô hiệu hóa. Nhật ký giữ actor ngay khi tài khoản ngừng hoạt động.

Kiểm tra trực tuyến ngoài phạm vi; chưa có bảng bài thi/câu hỏi/bài làm. Các mô hình dự kiến có thể cần migration mới khi module được triển khai, không sửa migration đã áp dụng.
