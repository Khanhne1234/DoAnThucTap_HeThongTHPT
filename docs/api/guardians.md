# API phụ huynh và người giám hộ

Phiên và CSRF như [API học sinh](students.md). Chỉ Giáo vụ mặc định được ghi; BGH có quyền đọc giới hạn; tài khoản phụ huynh chỉ đọc hồ sơ mình và con em có quan hệ hiện hiệu lực.

| Method | Endpoint | Mục đích |
|---|---|---|
| GET/POST | /api/guardians | Danh sách hoặc tạo hồ sơ |
| GET | /api/guardians/me | Hồ sơ của tài khoản đang đăng nhập |
| GET | /api/guardians/me/students | Các con có quan hệ đang hiệu lực |
| GET/PATCH | /api/guardians/{id} | Chi tiết hoặc chỉnh sửa hồ sơ |
| PATCH | /api/guardians/{id}/status | Đổi trạng thái hồ sơ |
| GET | /api/guardians/{id}/students | Danh sách học sinh liên kết, theo quyền |

GUARDIANS_READ mặc định BGH/Giáo vụ, GUARDIANS_WRITE Giáo vụ, GUARDIANS_SELF phụ huynh. BGH không nhận email/điện thoại/địa chỉ, nghề nghiệp hoặc tên tài khoản. Giáo vụ có thể quản lý; email liên hệ hồ sơ không làm thay đổi email xác thực.

Danh sách hỗ trợ search, status, sort (id, code, full_name, status), direction, page, per_page tối đa 100; trả items, pagination và summary.total. Trường ghi: code, full_name, email, phone, address, occupation, workplace, status (active/inactive), account_username. Tài khoản liên kết phải có role GUARDIAN và không liên kết nhiều hồ sơ; API không sửa tài khoản hoặc quyền.

Danh sách con em của phụ huynh đang đăng nhập được lọc theo is_active, ngày hiệu lực và trạng thái hồ sơ phụ huynh. GET theo ID khác bị từ chối, không thể tự tạo quan hệ. Khi cán bộ đọc danh sách quan hệ, các trường gồm relationship, starts_on, ends_on, is_active, is_primary; thay đổi quan hệ sử dụng endpoint học sinh.
