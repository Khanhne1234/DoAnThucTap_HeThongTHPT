# Ngày 07/30 — Dashboard, Sidebar và Header V1

**Cập nhật Ngày 8:** Hai mục bảo mật thật còn chờ tại thời điểm kết thúc Ngày 7 đã được nghiệm thu: Google + OTP và gửi lại OTP Gmail. Xem [báo cáo Ngày 6](day-06.md). Các mô tả “còn chờ” dưới đây phản ánh trạng thái lịch sử khi kết thúc Ngày 7.

**Ngày thực hiện: 15/12/2026. Trạng thái: hoàn thành phạm vi giao diện và kiểm thử độc lập Ngày 7; nghiệm thu bảo mật thực tế còn hai mục Ngày 6 chưa xác minh.** Người dùng đã yêu cầu tiếp tục Ngày 7 trong khi hai mục đó còn chờ; không đánh dấu chúng PASS.

## Kết quả

| Hạng mục | Kết quả thực tế | Trạng thái |
|---|---|---|
| Thiết kế V1 | Đọc hướng dẫn và đối chiếu trực quan cả sáu SVG đã duyệt với bản chạy desktop/mobile. Bố cục, palette, logo, banner, thẻ, bảng, thông báo và truy cập nhanh tương ứng. Không tuyên bố pixel-perfect. | PASS |
| Dữ liệu | Không dùng số liệu, lớp, lịch hay tên minh họa từ SVG. Các mục, bộ lọc và lối tắt chưa có API được vô hiệu hóa và ghi Đang phát triển. | PASS |
| Tài khoản và role | 55 kiểm tra UI V1 dùng bảy tài khoản demo thật; menu theo role, giáo viên kiêm nhiệm, đổi góc nhìn, refresh và đăng xuất. | PASS |
| Quyền và trạng thái | Chưa đăng nhập bị chuyển tới login; học sinh mở góc nhìn MANAGEMENT thấy 403; probe Backend trả HTTP 403; route không tồn tại hiện 404. Route guard UI không thay cho Backend. | PASS |
| Tiếng Việt/English, responsive | Đổi và giữ ngôn ngữ, kiểm tra bố cục không tràn ở 390, 768, 1024, 1366, 1440, 1920 với cả VI/EN; mobile offcanvas, bottom bar và thu gọn sidebar. | PASS |
| Bảo mật và OTP | SecurityPanel/GoogleAccountPanel thật được giữ tại /account/security; UI OTP/khôi phục 26 kiểm tra mô phỏng, OTP Backend 43 kiểm tra hộp thư giả. Phiên chờ chưa có quyền /me. | PASS mô phỏng |
| Google | Backend 45 và UI 18 kiểm tra mô phỏng. Google thật trước đó đăng nhập demo.student, /me trả STUDENT; Google kết hợp OTP thật còn chờ. | PASS mô phỏng và Google không OTP; CHƯA KIỂM TRA Google + OTP thật |
| SMTP/OTP thật | Người dùng nhận thư kiểm tra, tài khoản thử xác minh email, đăng nhập bằng mật khẩu mới và OTP, /me 200/STUDENT, mật khẩu cũ 401. Người dùng báo đã bấm gửi lại nhưng dữ liệu thử chưa ghi nhận resend_count > 0. | PASS các bước đã xác minh; CHƯA XÁC MINH gửi lại thật |
| Kỹ thuật/hồi quy | PHP lint 27 tệp; Auth 173 assertion; Vite build 2284 modules; health trực tiếp/qua proxy. UI i18n và Google hồi quy đạt. | PASS |

## Tệp và chức năng

- `frontend/src/layouts/AppLayout.jsx`, `frontend/src/components/navigation/{Sidebar,Header,Breadcrumb,UserMenu,RoleSwitcher,MobileSidebar,MobileBottomNav}.jsx`, `frontend/src/config/navigation.js`, `frontend/src/styles/dashboard.css`: bố cục tái sử dụng, điều hướng dựa trên role do /me trả về, menu mobile, bottom navigation và sở thích thu gọn trong localStorage.
- `frontend/src/features/dashboard/{DashboardHome,SecurityPage,ForbiddenPage,NotFoundPage}.jsx`, `dashboard-pages.css`: các vùng Dashboard V1, bảo mật thật, thông báo 403/404. Bỏ DashboardPage cũ không còn được sử dụng để tránh cấu trúc lặp.
- `frontend/src/app/App.jsx`, `frontend/src/features/auth/{OtpPage,EmailOtpForm}.jsx`: bảo vệ route và đưa người dùng về trang bảo mật sau OTP; giữ route cũ /dashboard/security/verify và chuyển kết quả liên kết Google về trang bảo mật.
- `frontend/src/i18n/locales/{vi,en}.json`: bản dịch hai ngôn ngữ; `frontend/tests/day-07-ui.cjs` và các test frontend hồi quy được điều chỉnh theo layout.
- [Design system](../design/design-system.md), [Dashboard](../design/dashboard.md), README, DAILY-REVIEW và kế hoạch được cập nhật.

Giao diện chỉ có góc nhìn role; Backend chưa cung cấp danh sách permission code cho frontend. Các API nghiệp vụ chưa tồn tại nên không tuyên bố permission guard chi tiết đã hoàn thành. Không thêm API giả hoặc đăng ký công khai. Backend vẫn thực thi middleware và phạm vi dữ liệu cho những endpoint hiện có.

## Lỗi đã xử lý và giới hạn

- Sửa sidebar đổi liên tiếp vai trò giáo viên: layout dùng route match của role con thay vì đọc sai tham số từ route cha. Kiểm thử cả hai vai trò và tổng hợp đã đạt.
- Sửa selector kiểm thử cũ nhầm bộ chọn role với bộ chọn ngôn ngữ; kiểm thử i18n đã chạy lại đạt.
- Đã xem ảnh thực tế từng role và mobile so với bản SVG tương ứng. Các vùng mẫu trong SVG cố ý để trống/đang phát triển. Năm học/học kỳ, số liệu, lịch, điểm, thông báo và quyền dữ liệu theo con em chưa có API ở Ngày 7; không hiển thị như chức năng thật.
- Các chứng cứ thật của Ngày 6 chưa đủ để xác minh **gửi lại OTP Gmail** và **Google kết hợp OTP thật**. Cần người dùng chọn tài khoản/nhập mã trên trình duyệt. Giữ nguyên SMTP, OAuth, otp_key và rate limit.

## Minh chứng và chạy

[Ảnh 9 màn hình yêu cầu và các role bổ sung](day-07/giao-dien/) · [55 kiểm tra UI](day-07/ui-tests-v1.txt) · [responsive VI/EN](day-07/responsive-v1.txt) · [Auth](day-07/regression-auth.txt) · [Google giả lập](day-07/regression-google.txt) · [OTP giả lập](day-07/regression-otp.txt) · [frontend OTP](day-07/frontend-otp-ui.txt) · [frontend i18n](day-07/frontend-i18n.txt) · [build](day-07/build-v1.txt). Ảnh chụp dùng tài khoản demo, che trường mật khẩu và email liên kết.

Chạy MySQL XAMPP, PHP server tại 127.0.0.1:8000 và Vite tại 127.0.0.1:5173 theo [README](../../README.md). Từ /dashboard chọn menu tài khoản để mở /account/security; /health giữ trang kiểm tra kỹ thuật.

## Điều kiện bắt đầu Ngày 8

Hoàn tất nghiệm thu thật gửi lại OTP và Google + OTP còn tồn đọng, giữ hồi quy xanh và xác nhận giao diện V1. Sau đó Ngày 8 xây dựng quản lý **năm học, học kỳ, môn học và phòng học** theo kế hoạch; các phạm vi dữ liệu và API phải được Backend kiểm tra độc lập.
