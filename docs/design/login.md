# Thiết kế đăng nhập THPT Tự Do — v2

Thiết kế hiện hành: [khung Figma 8:46](https://www.figma.com/design/V8U4LO5HeAL5932s9u2DAW?node-id=8-46) và [desktop 8:50](https://www.figma.com/design/V8U4LO5HeAL5932s9u2DAW?node-id=8-50). Figma MCP không có quyền đọc tệp. Đã đối chiếu [ảnh mẫu 1440 × 900 trong ZIP](login-v2-reference.png) và [ảnh chụp bản chạy](../progress/day-05/giao-dien-v2/01-dang-nhap-tieng-viet-desktop.png), không tuyên bố đã đọc thông số layer trực tiếp.

Sân trường phủ nền (cover/center); lớp phủ xanh tối chiếm 41% desktop. Thay họa tiết và vị trí logo giả bằng ảnh của trường. Card trắng tối đa 480px, bo góc 24px, Inter, màu chủ đạo #195F50, văn bản #17342F/#526762, viền input #C9DAD2. Logo giữ tỷ lệ trong khung 180 × 120px; nút cao 52px. Ở màn hình hẹp card nằm giữa, nền tối nhẹ toàn màn; điện thoại dùng logo 144 × 96px, cuộn dọc tự nhiên.

Tài khoản trường và Google ở cùng card; không có đăng ký công khai. Từ Ngày 6, Quên mật khẩu mở luồng khôi phục mật khẩu qua email đã xác minh; tài khoản không có email được hướng dẫn liên hệ trường. OTP dùng cùng bố cục, có màn hình chờ và trạng thái do API cung cấp. [Ảnh Ngày 5](../progress/day-05/giao-dien-v2/); trạng thái Ngày 6 xem [báo cáo](../progress/day-06.md).

## Lịch sử: giao diện Ngày 4, đã được thay bằng v2

## Nguồn thiết kế

[Figma chính thức, node 2:2](https://www.figma.com/design/V8U4LO5HeAL5932s9u2DAW?node-id=2-2).

Đã thử Figma MCP create_session; công cụ trả “Figma could not access the requested file”. Không sửa hoặc tạo nội dung trong Figma. Sau đó mở được **bản xem công khai trên trình duyệt**, xem tổng thể ba màn hình, mobile và phóng to màn tài khoản. [Ảnh tham chiếu canvas công khai](figma-reference.png) được lưu để đối chiếu. Không tuyên bố đã đọc metadata/layer chính xác qua MCP hoặc kiểm tra pixel-perfect; kích thước/màu bắt buộc được lấy từ prompt của chủ dự án, bố cục/họa tiết được đối chiếu bằng mắt trên canvas.

## Token chung

Định nghĩa tại frontend/src/styles/global.css để các ngày sau tái sử dụng:

| Token | Giá trị |
|---|---|
| --school-font | Inter, sans-serif |
| --school-primary | #195F50 |
| --school-background | #F2F7F4 |
| --school-card | #FFFFFF |
| --school-text | #17342F |
| --school-text-secondary | #526762 |
| --school-radius-card | 24px |
| --school-auth-width | 478px |
| --school-control-height | 52px |
| --school-radius-control | 8px |
| --school-space | 4px |

Inter 400/500/600 được đóng gói qua @fontsource/inter, gồm bộ ký tự tiếng Việt, không phụ thuộc Google Fonts/CDN khi chạy LAN. Icon chức năng dùng lucide-react, stroke 1.5; Google G và cờ ngôn ngữ giữ màu nhận diện riêng. Không dùng ảnh nền AI hoặc logo trường giả.

## Cấu trúc và luồng

- AuthLayout: nền sáng, họa tiết góc trên trái/dưới phải, ngôn ngữ góc phải, card giữa, footer.
- SchoolLogo: tải /branding/school-logo.png; onError chuyển vị trí giữ chỗ với nhãn Logo trường. Khi người dùng thêm tệp thật, tải lại trang để thấy logo. Tệp nên là PNG nền trong suốt, không nhúng ảnh giả vào repo.
- AuthMethodSelector tại /login: Google + tài khoản. Google chỉ báo chưa cấu hình; không tạo session hoặc điều hướng URL OAuth giả.
- LoginForm tại /login/account: kết nối API thật Ngày 3 qua AuthProvider/API client cũ. Hiện/ẩn mật khẩu, disabled/loading, lỗi server, quay lại chọn phương thức.
- LoginPage: cổng cho các route auth, redirect người đã đăng nhập về /dashboard.
- EmailOtpForm tại /login/otp: chưa có challenge/API OTP nên các ô và nút xác minh bị khóa; có hướng dẫn quay lại đăng nhập. Không bắt người dùng đang đăng nhập mật khẩu thực phải qua bước OTP giả.
- AuthFooter: năm hiện tại và tên hệ thống.
- AuthProvider, ProtectedRoute, client, middleware/backend giữ nguyên Ngày 3. /dashboard vẫn chỉ là trang xác nhận người dùng/vai trò, /health không yêu cầu đăng nhập.

## Hợp đồng component OTP cho Ngày 6

EmailOtpForm nhận email, expiresAt (epoch milliseconds), resendAvailableAt, onVerify(code), onResend(), note và unavailable.

- Sáu ô text inputMode=numeric; tự chuyển focus, chọn nội dung khi focus, phím trái/phải và Backspace, dán tối đa sáu chữ số.
- Không đủ sáu số, đang xử lý, unavailable hoặc hết hạn thì không xác minh.
- Email được che bằng maskEmail, không đặt email thật trong fixture.
- Đồng hồ dựa trên mốc thời gian, không chỉ giảm bộ đếm; interval được dọn khi unmount.
- Callback lỗi hiển thị thông báo; resend thành công phải cập nhật hai mốc qua props ở component cha.
- Ngày 6 phải lấy challenge/email/thời hạn từ server, dùng API với CSRF, kiểm tra OTP/rate limit ở Backend và chuyển trạng thái xác thực thật. UI countdown không phải cơ chế bảo mật.

## Môi trường thử nghiệm OTP riêng

Vite development phục vụ:

- /tests/otp-preview.html?scenario=ready
- /tests/otp-preview.html?scenario=expired
- /tests/otp-preview.html?scenario=send-error
- /tests/otp-preview.html?scenario=cooldown

Đây là harness UI riêng, không nằm trong router ứng dụng hoặc build entry production. Chỉ mount khi import.meta.env.DEV. Banner ghi rõ không gửi email/không tạo session. Mã 123456 chỉ có trong **fixture UI**, không tồn tại trong Backend; thử mã thành công vẫn nhận 401 từ /api/auth/me. Scenario không phải query backdoor của /login/otp.

Các trạng thái đã thử: đủ/thiếu số, dán mã, Backspace, mã sai, thành công UI, hết hạn, gửi lại thành công/countdown, lỗi gửi email, mở khóa gửi lại khi hết countdown. Điều hướng quay về tài khoản được thử tại route ứng dụng thật.

## Responsive / tiếp cận

Card max-width 478px, width 100%; padding giảm ở 540px/359px. OTP dùng minmax(0,1fr), không cố định tổng chiều rộng sáu ô. Đã kiểm tra không tràn ngang ở 320, 390, 768, 1280, 1920px cho phương thức, tài khoản, OTP thật chưa có challenge và fixture OTP.

Label rõ ràng, autocomplete username/current-password/one-time-code, aria-busy, role alert/status và focus ring. Điều khiển có vùng bấm đủ lớn; không animation lặp, chỉ transition màu 150ms và tắt theo prefers-reduced-motion.

## Rà soát bằng unslop

Áp dụng hướng dẫn của Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0. Không sao chép mẫu hoặc tạo video ngoài yêu cầu.

Audit trước: giao diện Ngày 3 không có gradient/glow/emoji/claim quảng cáo, nhưng chưa đúng card giữa, font, palette, ngôn ngữ/footer và ba màn hình chính thức. Chế độ làm việc là triển khai lại theo Figma được người dùng yêu cầu, không thay đổi thương hiệu hoặc nghiệp vụ.

Hướng 5 dòng: sản phẩm là cổng học vụ cho nhà trường và gia đình; tính cách điềm tĩnh/rõ ràng; thế giới là trường học và hồ sơ học vụ; điểm nhấn là logo và nút đăng nhập xanh; dấu nhận diện là họa tiết đường cong mảnh tại hai góc.

Chín lượt: spacing bước 4px theo thiết kế; đúng token màu; lucide thống nhất; copy tiếng Việt theo Figma; Inter 400–600; card giữa và responsive; radius/focus/loading/error; giữ họa tiết nhẹ, không ảnh thừa; không motion lặp. Giá trị người dùng chỉ định 478px/card 24px/button 52px được ưu tiên hơn ví dụ token trong skill.

## Minh chứng

[Ảnh thực tế](../progress/day-04/giao-dien/): desktop 1280×800 và mobile 390×844, cả lỗi/loading. Tên có “backend” là kết quả API thật; OTP tên “minh-hoa” hoặc “ui-khong-dang-nhap” là fixture, không phải SMTP thật. Ảnh mật khẩu chỉ bị che khi ô có nội dung, để ảnh biểu mẫu trống vẫn so sánh được với Figma.

Google OAuth thật chờ Ngày 5; Email OTP/SMTP thật chờ Ngày 6; không đánh dấu hai tích hợp đó đã hoàn thành.
