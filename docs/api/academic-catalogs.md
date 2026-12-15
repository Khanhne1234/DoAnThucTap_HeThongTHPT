# API danh mục học vụ

API dùng JSON UTF-8 và envelope `{status,message}`; response thành công có thêm `data`. Frontend phát triển gọi đường dẫn tương đối `/api` qua proxy Vite; dữ liệu danh mục không bao gồm hồ sơ hay lịch học của một học sinh.

## Xác thực và phân quyền

Mọi endpoint yêu cầu phiên hợp lệ và tài khoản còn hoạt động; phiên chờ OTP chưa được coi là đã đăng nhập. Lấy `GET /api/auth/csrf` trước mỗi POST hoặc PATCH, gửi `X-CSRF-Token` và cookie cùng origin. Backend đọc lại role và permission trong DB, không tin role, dữ liệu hoặc quyền do frontend gửi. `GET /api/catalog/capabilities` trả `data.permissions`.

Permission mặc định khi cài migration: `CATALOG_READ` cho sáu role, `CATALOG_WRITE` cho Giáo vụ. Ban Giám hiệu và Giáo vụ đọc đầy đủ; giáo viên, học sinh, phụ huynh đọc danh mục đang hoạt động. Các API này không trả danh sách học sinh hay liên kết phụ huynh. Không mặc nhiên cấp khả năng sửa cho Ban Giám hiệu hoặc mọi người dùng.

## Tài nguyên

| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| GET | `/api/catalog/capabilities` | Quyền danh mục của phiên |
| GET | `/api/catalog/current` | Năm học và học kỳ hiện hành |
| GET, POST | `/api/academic-years` | Danh sách hoặc tạo năm học |
| GET, PATCH | `/api/academic-years/{id}` | Chi tiết hoặc cập nhật năm học |
| POST | `/api/academic-years/{id}/activate` | Chọn năm học hiện hành |
| GET, POST | `/api/semesters` | Danh sách hoặc tạo học kỳ |
| GET, PATCH | `/api/semesters/{id}` | Chi tiết hoặc cập nhật học kỳ |
| POST | `/api/semesters/{id}/activate` | Chọn học kỳ hiện hành |
| GET, POST | `/api/subjects` | Danh sách hoặc tạo môn học |
| GET, PATCH | `/api/subjects/{id}` | Chi tiết hoặc cập nhật môn học |
| GET, POST | `/api/rooms` | Danh sách hoặc tạo phòng |
| GET, PATCH | `/api/rooms/{id}` | Chi tiết hoặc cập nhật phòng |

Thao tác tạo trả 201; đọc, cập nhật và activate trả 200. Danh sách trả `data.items`, `data.pagination` gồm `page`, `per_page`, `total`, `total_pages`, cùng `data.summary` gồm `total`, `active`, `inactive` theo bộ lọc. Chi tiết/tạo/sửa trả `data.item`. Giá trị `is_current` do server tính từ bản ghi hiện hành, không được frontend tự ghi.

`/api/catalog/current` trả `data.year` và `data.semester` là đối tượng tương ứng hoặc `null`; không suy luận mục hiện hành từ trang danh sách đầu tiên.

Tham số danh sách: `search`, `status`, `page`, `per_page`, `sort`, `direction` (`asc` hoặc `desc`); `academic_year_id` chỉ cho semesters, `room_type` chỉ cho rooms. Trang mặc định 1; số phần tử mặc định 20, tối đa 100. Sort chỉ nhận cột được cấu hình cho tài nguyên, không ghép trực tiếp tham số client vào SQL.

Các giá trị `sort` được phép:

- Năm học: `id`, `code`, `name`, `starts_on`, `ends_on`, `status`.
- Học kỳ: `id`, `number`, `name`, `starts_on`, `ends_on`, `status`.
- Môn học: `id`, `code`, `name`, `is_active`.
- Phòng học: `id`, `code`, `name`, `room_type`, `status`, `capacity`.

## Trường dữ liệu

| Tài nguyên | Trường ghi |
|---|---|
| academic-years | `code`, `name`, `starts_on`, `ends_on`, `status` |
| semesters | `academic_year_id`, `number`, `name`, `starts_on`, `ends_on`, `status` |
| subjects | `code`, `name`, `name_en`, `description`, `is_active` |
| rooms | `code`, `name`, `description`, `building`, `floor`, `capacity`, `room_type`, `status`, `is_active` |

Ngày dùng định dạng `YYYY-MM-DD`, bắt đầu phải trước kết thúc. Số học kỳ là 1 hoặc 2 và nằm trong năm học. Các khoảng năm không chồng lấn; các kỳ cùng năm không chồng lấn. Cập nhật năm không được làm kỳ hiện hữu nằm ngoài năm. Không đổi năm của kỳ đã có. Tạo phòng cần sức chứa nguyên dương. Mã được chuẩn hóa chữ hoa, trim và unique; tên bắt buộc với môn và phòng.

Trạng thái năm/kỳ: `active`, `ended`, `archived`. Phòng: `active`, `maintenance`, `inactive`; loại: `general`, `computer`, `laboratory`, `specialized`, `multipurpose`. Môn dùng `is_active`. Lưu trữ/ngừng dùng bằng PATCH trạng thái; không có DELETE cứng. Chỉ chọn hiện hành mục active; chọn năm khác xóa lựa chọn học kỳ cũ, chọn kỳ đòi hỏi kỳ thuộc năm hiện hành.

Ví dụ tạo năm học:

```http
POST /api/academic-years
Content-Type: application/json
X-CSRF-Token: <token trong phiên>

{"code":"2026-2027","name":"2026–2027","starts_on":"2026-09-01","ends_on":"2027-05-31","status":"active"}
```

Ví dụ chỉ minh họa, không tự động chọn năm học hiện hành. Lỗi gồm 400 request/lọc sai, 401 chưa xác thực, 403 thiếu quyền/CSRF, 404 không thấy hoặc không được thấy đối tượng, 405 phương thức, 409 mã trùng/xung đột, 422 validation, 503 lỗi dữ liệu. Một số lỗi nghiệp vụ có `data.code` và `message` cùng là `INVALID_FILTER`, `VALIDATION_ERROR`, `DATE_RANGE`, `DATE_OVERLAP`, `DUPLICATE_CODE`, `RELATED_DATA`, `CURRENT_CONFLICT`, `NOT_FOUND` hoặc `FORBIDDEN`; các lỗi bảo mật/CSRF hoặc hệ thống không nhất thiết có `data.code`. Không trả DSN, mật khẩu hoặc stack trace.

Xem [schema và rollback](../database/academic-catalogs.md), [giao diện](../design/academic-catalogs.md), [API xác thực](auth.md).
