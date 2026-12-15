# API hồ sơ giáo viên

API JSON dùng cookie phiên cùng origin, không lưu token ở frontend. Mọi endpoint yêu cầu phiên đã xác thực, bao gồm hoàn tất OTP nếu bật. Lấy `/api/auth/csrf` và gửi `X-CSRF-Token` khi POST/PATCH; backend đọc role và permission từ database cho từng yêu cầu.

| Phương thức | Đường dẫn | Quyền và chức năng |
|---|---|---|
| GET | `/api/teachers/capabilities` | Trả `data.permissions` của phiên. |
| GET | `/api/teachers/me` | `TEACHERS_SELF`: hồ sơ liên kết chính tài khoản, 404 nếu chưa có. |
| GET | `/api/teachers/statistics` | `TEACHERS_READ`: `data.total`, `active`, `on_leave`, `inactive`. |
| GET | `/api/teachers` | `TEACHERS_READ`: danh sách, tìm kiếm, lọc, phân trang. |
| POST | `/api/teachers` | `TEACHERS_WRITE`: tạo hồ sơ. |
| GET | `/api/teachers/{id}` | Người có `TEACHERS_READ`, hoặc `TEACHERS_SELF` đối với chính hồ sơ mình. |
| PATCH | `/api/teachers/{id}` | `TEACHERS_WRITE`: sửa hồ sơ. |
| PATCH | `/api/teachers/{id}/status` | `TEACHERS_WRITE`: chỉ gửi `{ "status": "..." }`. |

Mặc định Ban Giám hiệu và Giáo vụ có `TEACHERS_READ`, chỉ Giáo vụ có `TEACHERS_WRITE`; hai vai trò giáo viên có `TEACHERS_SELF`. Học sinh và phụ huynh không được truy cập hồ sơ nhân sự. Không có DELETE. Quyền được cấp/thu hồi trong DB, không dựa vào trạng thái hoặc chức vụ hồ sơ.

Danh sách hỗ trợ `search` theo mã/tên; `status` (`active`, `on_leave`, `inactive`); `subject_id`; `department`; `page`, `per_page` (tối đa 100); `sort` (`id`, `code`, `full_name`, `main_subject_name`, `qualification`, `email`, `status`, `department`); `direction` (`asc`, `desc`). Kết quả có `data.items`, `data.pagination` và `data.summary` (thống kê theo bộ lọc). Danh sách chỉ trả id, mã, tên, avatar URL, môn chính, trình độ, email liên hệ và trạng thái; không trả địa chỉ, ngày sinh, ghi chú chuyên môn hoặc tài khoản liên kết. Chi tiết theo quyền cung cấp thông tin hồ sơ đầy đủ.

Trường có thể gửi: `code`, `full_name`, `email`, `phone`, `account_username`, `date_of_birth`, `gender`, `avatar_url`, `address`, `main_subject_id`, `department`, `qualification`, `training_school`, `training_major`, `degree`, `certificates`, `started_on`, `experience_years`, `achievements`, `professional_notes`, `position`, `status`. `code` và `full_name` bắt buộc; mã duy nhất. Môn chính phải tồn tại; ngày sinh phải trước hôm nay, ngày bắt đầu không được ở tương lai. `gender`: `male`, `female`, `other`, `undisclosed` hoặc null. Avatar chỉ nhận URL HTTP/HTTPS hoặc null, chưa hỗ trợ upload. Các trường tùy chọn có thể gửi null để xóa.

Để liên kết tài khoản, gửi `account_username` đã tồn tại, đang hoạt động và có vai trò giáo viên bộ môn hoặc chủ nhiệm; một tài khoản không được liên kết nhiều hồ sơ. Gửi null để bỏ liên kết; không thay đổi mật khẩu, role, OAuth hoặc OTP. `data.item.roles` lấy từ các role giáo viên hiện tại của tài khoản, không lấy từ chức vụ. API không trả password hash, mật khẩu, mã OTP hay token Google.

Lỗi HTTP 400 request/lọc sai, 401 chưa xác thực, 403 thiếu quyền/CSRF, 404 hồ sơ không tồn tại hoặc `/me` chưa liên kết, 405 phương thức, 409 mã hoặc liên kết trùng, 422 validation, 503 lỗi dữ liệu. Các mã nghiệp vụ `data.code` gồm `VALIDATION_ERROR`, `INVALID_FILTER`, `DUPLICATE_CODE`, `ACCOUNT_INVALID`, `ACCOUNT_ALREADY_LINKED`, `FORBIDDEN`, `NOT_FOUND`. Không trả trace hoặc thông tin kết nối.
