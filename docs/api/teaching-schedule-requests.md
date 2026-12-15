# API đăng ký lịch dạy — Ngày 13

API dùng JSON, PHP Session và CSRF cho POST/PATCH. Quyền từ database: `SCHEDULE_REQUEST_OWN` (giáo viên bộ môn), `SCHEDULE_REQUEST_REVIEW` và `SCHEDULE_REQUEST_PUBLISH` (Giáo vụ), `SCHEDULE_REQUEST_APPROVE` (Ban Giám hiệu). Người dùng nhiều vai trò không thể rà soát, phê duyệt hoặc công bố đề xuất của chính mình; người đã rà soát không được tự duyệt/từ chối cùng đề xuất bằng vai trò kiêm nhiệm. Học sinh/phụ huynh không có quyền đọc đề xuất hoặc lịch sử nội bộ.

| Phương thức | Đường dẫn | Mục đích |
|---|---|---|
| GET | `/api/teaching-schedule-requests/capabilities` | Quyền hiện tại |
| GET, POST | `/api/teaching-schedule-requests` | Danh sách theo quyền / tạo nháp |
| GET | `/api/teaching-schedule-requests/me` | Danh sách của giáo viên |
| GET, PATCH | `/api/teaching-schedule-requests/{id}` | Chi tiết / sửa nháp hoặc đề xuất cần sửa |
| POST | `/api/teaching-schedule-requests/check-conflicts` | Kiểm tra đề xuất chưa lưu, không ghi |
| POST | `/api/teaching-schedule-requests/{id}/submit` | Giáo viên gửi hoặc gửi lại |
| POST | `/api/teaching-schedule-requests/{id}/review` | Giáo vụ chuyển phê duyệt |
| POST | `/api/teaching-schedule-requests/{id}/approve`, `/reject` | Ban Giám hiệu duyệt/từ chối |
| POST | `/api/teaching-schedule-requests/{id}/request-revision` | Yêu cầu chỉnh sửa |
| POST | `/api/teaching-schedule-requests/{id}/withdraw` | Giáo viên rút khi được phép |
| POST | `/api/teaching-schedule-requests/{id}/publish-preview`, `/publish` | Xem trước / Giáo vụ công bố đã duyệt |
| GET | `/api/teaching-schedule-requests/{id}/history` | Lịch sử theo quyền |

Tạo hoặc kiểm tra nhận `type` (`NEW`, `MOVE`, `CANCEL`), `assignment_id`, `lesson_date` (`YYYY-MM-DD`), `period_id`, `room_id`, `original_entry_id` (bắt buộc với MOVE/CANCEL, null với NEW), `reason`. Phân công phải thuộc chính giáo viên; thay/hủy yêu cầu tiết gốc đã công bố thuộc phân công đó. Chuyển trạng thái và PATCH yêu cầu `version` hiện tại; `reject`, `request-revision` bắt buộc `comment`. Preview nhận version tùy chọn và từ chối phiên bản cũ. Lọc `status`, `type`, `teacher_id`, `class_id`, `subject_id`, `academic_year_id`, `semester_id`, `from`, `to`, `search`, `page`, `per_page` (tối đa 100).

Ví dụ tạo nháp:

```json
{"type":"NEW","assignment_id":1,"lesson_date":"2026-12-20","period_id":1,"room_id":1,"original_entry_id":null,"reason":"Đăng ký tiết minh họa"}
```

Kết quả kiểm tra chứa `valid`, `conflicts` cho lịch chính thức và `warnings` (`REQUEST_CONFLICT`) khi có đề xuất khác đang xử lý trùng khoảng giờ; cảnh báo không công bố tự động. Draft được phép lưu để sửa khi trùng, nhưng gửi, rà soát, duyệt và công bố kiểm tra lại. Quyền, version, trạng thái và lịch gốc được xác minh khi ghi; lịch công bố và trạng thái đề xuất cập nhật cùng transaction. Luồng trực tiếp Ngày 12 tiếp tục dùng cho lịch độc lập nhưng từ chối bỏ qua đề xuất đang xử lý có cùng phân công/ngày/tiết hoặc nguồn lịch liên quan.

Lỗi: 400 dữ liệu/kiểu không hỗ trợ; 401 chưa đăng nhập; 403 thiếu quyền/CSRF/phạm vi; 404 không có; 409 sai trạng thái, version cũ, lịch gốc thay đổi hoặc xung đột; 422 dữ liệu/ngày/phân công/lý do không hợp lệ. Không lộ nội dung lịch riêng của người khác trong thông báo xung đột.
