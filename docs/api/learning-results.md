# API cổng kết quả học tập — Ngày 20

Các endpoint dùng phiên đăng nhập và envelope JSON, mã lỗi chung của ứng dụng. Đây là API **chỉ đọc**, không trả bản tổng kết nội bộ và không tính lại điểm.

| Phương thức và đường dẫn | Đối tượng | Ý nghĩa |
|---|---|---|
| `GET /api/learning-results/me/periods` | Học sinh | Các kỳ theo hồ sơ học sinh gắn với phiên hiện tại. |
| `GET /api/learning-results/me/snapshots/{snapshotId}` | Học sinh | Phần kết quả đã công bố của chính học sinh đó. |
| `GET /api/learning-results/children` | Phụ huynh | Danh sách con có liên kết hiện đang hiệu lực. |
| `GET /api/learning-results/children/{studentId}/periods` | Phụ huynh | Các kỳ của một con được liên kết. |
| `GET /api/learning-results/children/{studentId}/snapshots/{snapshotId}` | Phụ huynh | Phần kết quả đã công bố của con được liên kết. |

`children` trả `items` gồm mã định danh, mã học sinh và họ tên. `periods` trả `student` và `items`: năm, học kỳ, lớp, `status` (`published` hoặc `unpublished`), thời điểm công bố và `snapshot_id` nếu đã công bố. Kỳ chưa công bố không có snapshot và không lấy điểm đang sửa để lấp chỗ trống. Chi tiết trả `student`, `period`, `learning` (trạng thái/mức học tập) và `subjects` (mã, tên, loại đánh giá, giá trị kết quả). Giá trị số 0 được giữ nguyên; môn nhận xét dùng `pass`/`fail`. Không phát sinh điểm cả năm hoặc thứ hạng từ dữ liệu chưa có trong snapshot.

Backend kiểm tra vai trò mỗi lần gọi. Hồ sơ học sinh lấy từ `user_id` của phiên; mọi yêu cầu phụ huynh kiểm tra lại phụ huynh đang hoạt động và liên kết học sinh còn hiệu lực theo ngày hiện tại. ID không thuộc phạm vi hoặc snapshot không được phép trả `404`; sai vai trò trả `403`, chưa đăng nhập theo quy ước xác thực chung. Lưu URL không bỏ qua kiểm tra.

Nguồn sự thật là `grade_workflows.published_snapshot_id = grade_workflow_snapshots.id`, đồng thời `snapshot.workflow_id = workflow.id`, có sự kiện `publish` hợp lệ cho chính snapshot đó và hash payload khớp. `grade_workflows.version` là phiên bản đồng thời của quy trình, **không** là `grade_workflow_snapshots.revision` chứa kết quả. Cổng vẫn dùng con trỏ đã công bố nếu một bản mới đang chờ; lấy lớp/kỳ tại thời điểm công bố từ snapshot, nên lịch sử chuyển lớp không làm mất kết quả cũ. Thời điểm công bố lấy từ sự kiện công bố tương ứng.

Mã API lọc học sinh trước khi tạo JSON, sau đó chỉ chọn các trường trên; không gửi danh sách lớp, điểm của học sinh khác, thông tin kế hoạch cá nhân, nhận xét tự do, căn cứ nguồn, cảnh báo, lý do trả lại hoặc lịch sử nội bộ. Xem thêm [quy trình công bố](gradebooks.md#quy-trình-chốt-duyệt-và-công-bố--ngày-19).
