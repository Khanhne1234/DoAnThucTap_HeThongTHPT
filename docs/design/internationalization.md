# Đa ngôn ngữ Tiếng Việt / English

Bản v2 hiển thị form trường và Google trên cùng trang. Hướng dẫn quên mật khẩu và các mã lỗi invalid_client, redirect_uri_mismatch, invalid_token đều có bản dịch. Vùng bấm của select phủ cả cờ, nhãn và chevron. Callback quay về cùng origin nên dùng lại thpt.language; đã kiểm tra bằng callback mô phỏng. Nghiệm thu callback bằng Gmail cá nhân được theo dõi riêng trong [báo cáo](../progress/day-05.md).

Ngày 5 dùng i18next và react-i18next. Tài nguyên nằm trong `frontend/src/i18n/locales/vi.json` và `en.json`, được khởi tạo bởi `frontend/src/i18n/index.js`. Mặc định là Tiếng Việt; lựa chọn `vi` hoặc `en` lưu bằng khóa `thpt.language` trong localStorage và cập nhật thuộc tính `lang` của HTML. Nếu storage bị chặn, chuyển ngôn ngữ vẫn hoạt động trong trang hiện tại.

LanguageSwitcher là select native có nhãn truy cập, cờ theo lựa chọn, chevron và dấu chọn; hỗ trợ điều khiển bàn phím và không điều hướng/khởi tạo lại form. Lựa chọn được dùng chung tại đăng nhập, OTP và dashboard; giữ nguyên sau refresh, đăng nhập, đăng xuất. Dropdown không lưu thông tin xác thực.

Bản dịch tập trung cho chọn phương thức, form, trạng thái, OTP minh họa, footer, phiên và sáu role code từ DB. Tên người dùng và email liên kết là dữ liệu, không dịch. Lỗi HTTP phổ biến được ánh xạ bằng status hoặc code ổn định trong client, không phụ thuộc văn bản tiếng Việt do API trả về; API cũ vẫn giữ JSON và message tương thích.

Khi thêm phân hệ: thêm cùng key ở cả hai JSON, dùng `useTranslation()`, lưu state nghiệp vụ bằng giá trị/mã thay vì chuỗi đã dịch, kiểm tra nhãn input/focus/responsive và không in dữ liệu riêng vào ảnh kiểm thử. Các route nghiệp vụ tương lai vẫn cần phân quyền Backend; thay đổi ngôn ngữ không cấp quyền.

OTP hiện là UI minh họa, chưa gửi email/xác minh server. Google OAuth dùng cấu hình local theo [hướng dẫn Google](../api/google-auth.md), không đặt Client Secret trong bản dịch hoặc frontend.
