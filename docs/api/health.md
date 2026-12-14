# API kiểm tra khởi động

Địa chỉ trực tiếp: http://127.0.0.1:8000. Frontend gọi đường dẫn tương đối trên cổng 5173; Vite chuyển tiếp đến PHP. Mọi phản hồi là JSON UTF-8, không lưu cache.

| Phương thức và đường dẫn | Kiểm tra | HTTP và nội dung JSON |
|---|---|---|
| GET /api/health | PHP xử lý được HTTP, không cần CSDL | 200 `{"status":"ok","message":"PHP API đang hoạt động"}` |
| GET /api/health/db | Mở PDO vào thpt_management và chạy SELECT 1 | 200 `{"status":"ok","message":"Đã kết nối cơ sở dữ liệu"}` |
| GET /api/health/db khi lỗi | Không kết nối hoặc truy vấn không thành công | 503 `{"status":"error","message":"Cơ sở dữ liệu không khả dụng"}` |

Đường dẫn không tồn tại trả 404. Sai phương thức trên đường dẫn đã đăng ký trả 405 với header `Allow: GET`. Lỗi luôn dùng `status: "error"` và thông báo chung, không trả thông tin kết nối hoặc stack trace.

```powershell
curl.exe -i http://127.0.0.1:8000/api/health
curl.exe -i http://127.0.0.1:5173/api/health/db
```
