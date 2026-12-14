# Hệ thống thiết kế THPT Tự Do — Dashboard V1

Nguồn chính thức là bộ SVG đã duyệt trong [Ngày 7](../progress/day-07/), gồm năm vai trò và bản mobile học sinh. Các con số, tên và lịch trong SVG chỉ để minh họa, không phải dữ liệu của ứng dụng.

| Token | Giá trị |
|---|---|
| Sidebar | `#102B48` |
| Navy | `#123A62` |
| Blue | `#1661A7` |
| Gold | `#E8AC38` |
| Background | `#F3F6FA` |
| Nội dung chính / phụ | `#16324C` / `#687F94` |
| Border / Card | `#DCE5EE` / `#FFFFFF` |
| Success | `#13795D` |

Inter hỗ trợ tiếng Việt; các thành phần bố cục, nhãn, nút và khoảng cách dùng CSS variables. Sidebar tham chiếu 252px, header khoảng 70px, card 10px; responsive dùng kích thước linh hoạt thay vì giữ nguyên canvas SVG. Chỉ ảnh logo trường được dùng như tài nguyên, bản SVG được dùng để đối chiếu, không nhúng nguyên bản thiết kế làm UI.

Màn hình đăng nhập tiếp tục dùng [thiết kế đăng nhập](login.md), không thay palette hoặc bố cục đăng nhập đã duyệt. Trạng thái chức năng chưa có API phải được ghi rõ, không sử dụng các trị số trong bản mẫu.
