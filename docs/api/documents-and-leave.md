# API tài liệu và đơn xin nghỉ — Ngày 23

Tất cả endpoint dùng phiên đăng nhập; thao tác ghi nhận JSON và CSRF theo quy ước dự án. Ma trận quyền giao Giáo vụ quản lý quy chế/biểu mẫu; kế hoạch gốc không nêu bước BGH duyệt riêng. Tiếp nhận là ghi nhận đã nhận đơn, **không phải phê duyệt nghỉ học** và không sửa điểm danh.

## Tài liệu

| Phương thức | Endpoint | Công dụng |
|---|---|---|
| GET | `/api/documents?search=…&type=…` | Tìm/lọc tài liệu đang có hiệu lực thuộc đối tượng người đọc |
| GET | `/api/documents/{id}` | Đọc nội dung văn bản của tài liệu có hiệu lực, kiểm tra cùng quyền với danh sách |
| GET / POST | `/api/documents/manage` | Giáo vụ xem kho quản lý / tạo tài liệu nháp |
| GET | `/api/documents/manage/{id}` | Giáo vụ xem toàn bộ các phiên bản và metadata tác giả |
| POST | `/api/documents/manage/{id}/versions` | Tạo phiên bản nháp mới |
| PUT | `/api/documents/manage/{id}/versions/{versionId}` | Sửa nháp với `revision` để phát hiện xung đột |
| POST | `/api/documents/manage/{id}/versions/{versionId}/publish` | Phát hành nháp với `revision` hiện tại |
| POST | `/api/documents/manage/{id}/archive` | Lưu trữ tài liệu; body `{}` và CSRF |

Trường soạn gồm `title`, `type` (`rules`, `administrative`, `form`, `other`), `audience` (`all`, `family`, `staff`), `content` văn bản thuần và ngày `effective_from`, `effective_to` tùy chọn. Không triển khai upload/tải tệp: không có đường dẫn tệp trực tiếp để vượt quyền. Nội dung hiển thị như văn bản, không thực thi HTML.

Để đọc, backend chọn phiên bản phát hành mới nhất **đã bắt đầu hiệu lực** trước khi kiểm tra ngày kết thúc và đối tượng. Bản mới còn nháp hoặc chưa đến ngày hiệu lực không che bản cũ còn hiệu lực. Một bản mới đã có hiệu lực rồi hết hạn hoặc thu hồi đối tượng không làm bản cũ tự hiện lại. Bản nháp, tài liệu lưu trữ và nội dung không đúng đối tượng bị từ chối kể cả qua URL trực tiếp. Metadata từng phiên bản gồm tác giả, người cập nhật/phát hành và thời điểm. Trạng thái lưu trữ hiện là cờ trên tài liệu; chưa có sự kiện riêng ghi người/thời điểm lưu trữ.

## Đơn xin nghỉ

| Phương thức | Endpoint | Công dụng |
|---|---|---|
| GET / PUT | `/api/leave-requests/template` | Đọc mẫu hiện tại / Giáo vụ tạo phiên bản mới bằng `version_id` đang thấy |
| GET | `/api/leave-requests/students` | Học sinh của chính phiên hoặc con có liên kết phụ huynh đang hiệu lực |
| GET / POST | `/api/leave-requests` | Danh sách đơn của người gửi theo `student_id`, hoặc Giáo vụ tìm `search` theo mã / gửi đơn |
| GET | `/api/leave-requests/{id}?student_id=…` | Chi tiết thuộc người gửi và học sinh được phép; Giáo vụ không cần `student_id` |
| POST | `/api/leave-requests/{id}/receive` | Giáo vụ ghi nhận đã tiếp nhận; body `{}` và CSRF |

POST gửi `student_id`, `template_version_id`, `starts_on`, `ends_on`, `reason`, `request_key`. Backend xác định người gửi từ phiên, kiểm tra học sinh của chính mình hoặc liên kết phụ huynh còn hiệu lực mỗi lần đọc/ghi. Người gửi chỉ thấy đơn do chính tài khoản đó gửi; Giáo vụ cần quyền `STUDENTS_WRITE`. Kết thúc trước bắt đầu hoặc thiếu trường trả 422 và `data.fields` theo trường.

`request_key` ổn định cho một lượt gửi. Cùng khóa/nội dung được trả cùng mã đơn, kể cả khi mẫu thay đổi sau lần gửi đầu; cùng khóa với nội dung khác trả 409. Backend lưu mẫu và nội dung tại lúc nộp, mã `LN-…`, trạng thái `submitted`, thời điểm và sự kiện trong transaction. Nếu mẫu đã thay đổi **trước lần gửi đầu**, API trả 409 `FORM_VERSION_CONFLICT`; client giữ nội dung và yêu cầu tải/kiểm tra mẫu mới. Giáo vụ nhận đơn chuyển trạng thái `received`, ghi người/thời điểm; yêu cầu tiếp nhận lặp không thêm sự kiện. Không thao tác sổ điểm danh.

Lỗi chung: 401 chưa đăng nhập; 403 sai vai trò/quyền; 404 ID ngoài phạm vi hoặc tài liệu không khả dụng; 409 phiên bản/khóa xung đột; 422 trường hoặc lọc không hợp lệ. Tên, mã học sinh và nội dung đơn chỉ trả theo quyền nêu trên.
