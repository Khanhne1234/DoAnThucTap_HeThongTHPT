# API sổ điểm, nhận xét và tổng kết nội bộ — Ngày 16–18

Yêu cầu phiên học vụ hợp lệ; PUT cần JSON và `X-CSRF-Token`. Không có đường đọc dữ liệu nháp cho học sinh/phụ huynh. Tổng kết Ngày 18 là tạm tính, không có API chốt, duyệt hoặc công bố.

| Phương thức và đường dẫn | Dữ liệu |
|---|---|
| `GET /api/gradebooks[?semester_id=…]` | Danh sách lớp/môn/kỳ theo quyền, số ô đã nhập, số học sinh có điểm và `commented_students` |
| `GET /api/gradebooks/{semesterId}/{classId}/{subjectId}[?as_of=YYYY-MM-DD]` | Sổ và quyền được thao tác. Khi có quyền đọc chi tiết, trả danh sách theo ngày, các ô điểm, `students[].comment` với `text`, `assessed_on`, `editable`, `after_date`, và `roster_count` không tính học sinh đã rời lớp. Không có quyền xem danh sách thì `roster_count=null` |
| `PUT /api/gradebooks/{semesterId}/{classId}/{subjectId}` | Lưu điểm và/hoặc nhận xét trong một giao dịch; trả lại sổ và `saved: {cells, comments}` theo số thay đổi thực tế |
| `PUT /api/gradebooks/{semesterId}/{classId}/{subjectId}/qualitative` | Lưu các mức chính thức của môn nhận xét cùng nhận xét tự do tùy chọn, sử dụng chung version sổ và giao dịch |
| `GET /api/gradebooks/{semesterId}/{classId}/{subjectId}/history[?kind=scores\|comments\|qualitative&before=…]` | Tối đa 100 thay đổi theo quyền audit; mặc định `scores`. Dùng ID nhỏ nhất ở trang hiện tại làm `before` cho cùng loại |
| `GET /api/gradebooks/{semesterId}/{classId}/{subjectId}/summary[?as_of=YYYY-MM-DD]` | Kết quả tạm tính từ dữ liệu đã lưu: hình thức môn, số điểm thường xuyên cần chọn, kết quả học kỳ/cả năm, lý do thiếu, trạng thái xếp hạng và số liệu tổng hợp theo quyền |
| `GET /api/gradebooks/config/{classId}` | Cấu hình môn và danh sách môn cho Giáo vụ có quyền cấu hình; version và trạng thái đã xác nhận chương trình |
| `PUT /api/gradebooks/config/{classId}` | Giáo vụ lưu cấu hình môn, số tiết và trạng thái chương trình; kiểm tra quyền, version, transaction và tính tương thích dữ liệu |
| `GET /api/gradebooks/config/{classId}/history[?before=…]` | Lịch sử thay đổi cấu hình theo quyền audit, có người sửa, thời điểm và cấu hình trước/sau |

Môn nhận xét có bốn ô `regular-1`, `regular-2`, `midterm-1`, `final-1`. PUT định tính nhận `as_of`, `version`, `changes: [{student_id, slot, result}]` với `result` là `pass`, `fail` hoặc `null`, cùng `comments` tùy chọn như PUT điểm. Sửa dùng transaction, kiểm tra phân công và version, ghi lịch sử người sửa/giá trị cũ/mới. Tra cứu theo quyền `GET .../history?kind=qualitative`. Không ghi điểm số vào sổ đã cấu hình môn nhận xét.

Cấu hình môn do tài khoản có cả `GRADES_READ` và `CLASSES_WRITE` thực hiện. PUT gửi `version`, `complete` kiểu boolean và `rules` gồm `subject_id`, `mode` (`numeric` hoặc `qualitative`), `annual_periods` (số nguyên 35–999 cho môn điểm, `null` cho môn nhận xét); có thể gửi `remove_subject_ids` để bỏ các rule cấu hình nhầm chưa có dữ liệu. Không tự xóa môn chưa gửi. Trả 409 khi version cũ, xóa rule đã có dữ liệu hoặc đổi kiểu không tương thích dữ liệu đã nhập. Không thể xác nhận chương trình hoàn chỉnh khi còn phân công đang hoạt động thiếu cấu hình; mỗi lần tính cũng kiểm tra lại điều kiện này. Cần xác nhận môn thực tế và số tiết, không suy chúng chỉ từ phân công.

```json
{
  "version": 0,
  "as_of": "2026-12-16",
  "changes": [
    {"student_id": 12, "slot": "regular-1", "score": "0"},
    {"student_id": 13, "slot": "midterm-1", "score": "8.75"},
    {"student_id": 13, "slot": "regular-2", "score": null}
  ],
  "comments": [
    {"student_id": 12, "text": "Nên trình bày rõ các bước lập luận."},
    {"student_id": 13, "text": null}
  ]
}
```

- Bảng nhập nội bộ có `regular-1` đến `regular-4`, `midterm-1` và `final-1`. Đây là bố cục nhập điểm, **không phải** số cột bắt buộc, trọng số hay quy tắc tính tổng kết. API nhận điểm từ 0 đến 10 với tối đa hai chữ số sau dấu chấm. Frontend cũng nhận dấu phẩy tại ô nhập; API trả điểm thập phân dạng chuỗi. `null` là chưa nhập hoặc xóa điểm; `"0.00"` là điểm 0 đã ghi. Ô không gửi giữ nguyên.
- Một sổ cho tổ hợp kỳ/lớp/môn; năm lấy từ cả lớp và kỳ, hai bên phải khớp. Sổ ảo chưa nhập có `id=null`, `version=0`; chỉ được tạo khi lưu có thay đổi thật. Người thay thế giáo viên dùng cùng sổ, không nhân đôi dữ liệu.
- `as_of` là ngày lấy danh sách xếp lớp, và là ngày đánh giá của **ô mới**. Mặc định dùng ngày trường, giới hạn vào kỳ đang xem. Cả ngày bắt đầu/kết thúc xếp lớp đều được tính. Bản ghi đã kết thúc nhưng bao trùm ngày đang xem vẫn hợp lệ. Không ghi cho ngày tương lai. Điểm đã có giữ nguyên ngày và ID xếp lớp ban đầu; chỉnh hoặc xóa điểm không tự đổi ngày đánh giá.
- Sau chuyển lớp, sổ cũ giữ điểm; học sinh hiện dưới dạng lịch sử, chỉ đọc tại ngày không còn xếp lớp. Chọn lại ngày thuộc lớp cũ để tra cứu đúng ngữ cảnh; sửa vẫn kiểm tra quyền phân công hiện tại, ngày đánh giá cũ và trạng thái sổ. Điểm không tự chép sang lớp mới. Ô nhập sau ngày đang xem bị ẩn điểm và không được sửa qua ngày cũ. Bản ghi xếp lớp bị hiệu chỉnh khiến điểm không còn hợp lệ được giữ để audit nhưng không thể sửa trực tiếp ngoài phạm vi.
- Lưu tối đa 500 ô và 100 nhận xét mỗi lượt. Có thể gửi một hoặc cả hai mảng, nhưng tổng cộng phải có ít nhất một mục. Sổ phải `draft` và phiên bản phải khớp. Khóa nghiệp vụ tuần tự hóa với đổi phân công/xếp lớp và tạo sổ lần đầu. Một mục sai làm cả lô không ghi; HTTP 422 `GRADE_BATCH_INVALID` kèm `data.cells[]` (`index`, `student_id`, `slot`, `code`) và `data.comments[]` (`index`, `student_id`, `code`). API không trả lại giá trị yêu cầu trong lỗi. Sổ khóa hoặc revision cũ trả 409 `GRADEBOOK_CONFLICT`. Một lượt có thay đổi thực tăng version một lần, audit trong cùng giao dịch.
- Nhận xét bộ môn là văn bản tối đa 1.000 ký tự Unicode, một mục mỗi học sinh/sổ; xuống dòng được chuẩn hóa, khoảng trắng đầu/cuối được bỏ. Gửi `null` hoặc chuỗi trắng để xóa nội dung mà không xóa lịch sử; không gửi thì giữ nguyên. Văn bản không được diễn giải như HTML. Quy tắc ngày, chuyển lớp và thay giáo viên giống ô điểm. Nhật ký nhận xét trả `old_comment`, `new_comment`, người sửa, thời gian và ngày đánh giá; không có nhận xét riêng của GVCN.

## Quyền

| Vai trò | Quyền mặc định | Phạm vi |
|---|---|---|
| Giáo viên bộ môn | `GRADES_OWN` | Xem sổ trong phân công học kỳ đang hiệu lực; chỉ ghi điểm và nhận xét nháp đúng ngày được phân công |
| Giáo viên chủ nhiệm | `GRADES_HOMEROOM` | Đọc điểm và nhận xét lớp mình phụ trách; không sửa môn người khác. Giáo viên kiêm nhiệm chỉ ghi dựa trên quyền bộ môn |
| Giáo vụ | `GRADES_READ`, `GRADES_AUDIT` | Đọc nội bộ và audit. Hiệu chỉnh ngoài phân công cần cấp riêng `GRADES_CORRECT`; migration không tự cấp cho role nào |
| Ban Giám hiệu | `GRADES_SUMMARY` | Xem số ô có điểm, số học sinh có điểm hoặc có nhận xét trong phạm vi được cấp; không nhận tên, điểm, nội dung nhận xét hoặc audit của từng em |
| Học sinh và phụ huynh | Chưa cấp API điểm | Đọc trực tiếp URL sổ nội bộ bị từ chối. Luồng chỉ hiển thị bản đã công bố và kiểm tra liên kết đang hiệu lực thuộc Ngày 19–20 |

Bộ đếm tổng hợp của danh sách sổ tính trên cả sổ nội bộ, không phụ thuộc ngày dùng để xem danh sách xếp lớp. Tổng kết là dữ liệu tạm tính, không phải kết quả chính thức hoặc đã công bố.

## Quy tắc tổng kết tạm tính

Đối chiếu [Thông tư 22/2021/TT-BGDĐT, Điều 5–7 và Điều 9](https://congbao.chinhphu.vn/tai-ve-van-ban-so-22-2021-tt-bgddt-36881-40026?format=pdf) và [Thông tư 89/2026/TT-BGDĐT](https://chinhphu.vn/?classid=0&docid=220070&pageid=27160) có hiệu lực 01/12/2026. Thông tư 89 sửa một số quy định liên quan, trong đó có đánh giá học sinh khuyết tật; không sửa công thức và các ngưỡng Điều 9 nêu dưới đây. [Thông tư 10/2025/TT-BGDĐT](https://vanban.chinhphu.vn/?docid=214368&pageid=27160) liên quan phân quyền quản lý. Không suy diễn trường hợp học sinh có kế hoạch giáo dục cá nhân từ dữ liệu lớp thông thường.

- Với môn điểm, số lần thường xuyên được chọn theo thời lượng môn cả năm: 35 tiết → 2; trên 35 đến 70 → 3; trên 70 → 4. Khi không biết thời lượng hoặc số điểm vượt số lần phải chọn, kết quả chưa sẵn sàng. Công thức học kỳ: (tổng thường xuyên + 2 × giữa kỳ + 3 × cuối kỳ) / (số điểm thường xuyên + 5). Cả năm: (TB kỳ I + 2 × TB kỳ II) / 3; mỗi kết quả làm tròn một chữ số thập phân.
- Điểm 0 là dữ liệu hợp lệ; thiếu thành phần bắt buộc trả `incomplete` và mã trong `missing`, ví dụ `final`. Dữ liệu thành phần cũ có hai chữ số thập phân được giữ nguyên và dùng theo giá trị đã lưu để tính tạm; `warnings: ["component_precision"]` nhắc cần kiểm tra theo quy định một chữ số. Không âm thầm sửa dữ liệu cũ.
- Môn nhận xét dùng các mức Đạt/Chưa đạt chính thức theo các lần đánh giá, không suy ra từ văn bản nhận xét tự do. Học kỳ đủ hai thường xuyên, giữa kỳ và cuối kỳ và tất cả Đạt thì môn Đạt; năm theo kết quả kỳ II. Trả chưa đủ dữ liệu nếu các thành phần cần thiết chưa có.
- Mức học tập chỉ tính khi danh sách môn áp dụng cho lớp đã được xác nhận đầy đủ và đủ dữ liệu từng môn. Tốt: mọi môn nhận xét Đạt, điểm các môn từ 6,5 và ít nhất sáu môn từ 8,0; Khá: mọi môn nhận xét Đạt, các môn điểm từ 5,0 và ít nhất sáu môn từ 6,5; Đạt: tối đa một môn nhận xét Chưa đạt, ít nhất sáu môn điểm từ 5,0, không môn điểm dưới 3,5. Còn lại Chưa đạt. Trường hợp chỉ một môn làm hạ từ hai mức trở lên được điều chỉnh lên một mức liền kề, có lý do.
- `grade_subject_rules` cấu hình theo lớp/môn; `grade_curriculum_scope.complete` xác nhận danh sách môn đầy đủ. Thiếu cấu hình không tự suy từ phân công hoặc tên môn. Số liệu demo chỉ là giả lập, không xác nhận chương trình chính thức.
- Điểm lấy theo xếp lớp hợp lệ ở ngày đánh giá, giữ dữ liệu cũ khi chuyển lớp. Giáo viên không có quyền xem lớp cũ không nhận các thành phần ngoài phạm vi; mục đó được đánh dấu thiếu phạm vi. Hai lớp có dữ liệu trùng cùng cột không cộng trùng, mà trả `transfer_conflict`; loại môn hoặc số tiết hai lớp không khớp trả `transfer_rule_conflict` để đối chiếu.
- `ranking.status=unconfigured`: chưa có quy tắc nội bộ đã duyệt về tiêu chí, kỳ, phạm vi và đồng hạng. Không tính thứ hạng từ trung bình các môn.

## Quy trình chốt, duyệt và công bố — Ngày 19

Mỗi hồ sơ tương ứng **một lớp và một học kỳ**; năm học xác định qua quan hệ lớp–học kỳ và được kiểm tra ở backend. Kiểm tra học kỳ I chỉ yêu cầu dữ liệu của học kỳ I. Danh sách môn/xếp lớp phải đủ để kết quả học kỳ tính được; không yêu cầu tiêu chí xếp hạng.

| API | Mục đích |
|---|---|
| `GET /api/grade-workflows[?class_id=…&semester_id=…]` | Danh sách phạm vi theo quyền, kèm trạng thái và version |
| `GET /api/grade-workflows/{semesterId}/{classId}` | Trạng thái, quyền thao tác, lịch sử, phiên bản hiện tại theo phạm vi và vai trò |
| `GET /api/grade-workflows/{semesterId}/{classId}/check` | Giáo vụ kiểm tra lại: sĩ số, số đủ/thiếu, lý do theo học sinh/môn, cảnh báo và căn cứ |
| `PUT /api/grade-workflows/{semesterId}/{classId}/individual-plans` | Giáo vụ ghi nhận thông tin kế hoạch giáo dục cá nhân theo học sinh, có version |
| `POST /api/grade-workflows/{semesterId}/{classId}/{submit\|approve\|return\|publish}` | Chuyển trạng thái, gửi JSON `{"version":n}`; khi trả lại thêm `reason` không rỗng |
| `GET /api/grade-workflows/{semesterId}/{classId}/snapshots/{snapshotId}` | Đọc phiên bản đã gửi theo quyền nội bộ; không phải API cho học sinh/phụ huynh |

`individual-plans` nhận `{"version":n,"students":[{"student_id":1,"plan":"standard"}]}`, plan là `standard`, `individual` hoặc `unknown`. Không tự suy luận từ thông tin hồ sơ còn thiếu: `unknown` là cảnh báo; `individual` là trường hợp cần xử lý riêng và chặn chốt vì hệ thống chưa hỗ trợ đánh giá theo kế hoạch cá nhân. Chỉ Giáo vụ có quyền chốt mới được cập nhật.

Trình tự là `draft/returned → pending → approved → published`; BGH cũng có thể chuyển `pending → returned` với lý do. Giáo vụ chốt/gửi và công bố bằng quyền `GRADES_WORKFLOW_SUBMIT` và `GRADES_WORKFLOW_PUBLISH`; BGH duyệt/trả bằng `GRADES_WORKFLOW_APPROVE`. Kiểm tra quyền, version và dữ liệu lại tại backend, dưới khóa nghiệp vụ và transaction. Thiếu dữ liệu trả 422 `GRADE_WORKFLOW_INCOMPLETE`, không đổi trạng thái; version cũ, trạng thái sai hoặc nguồn thay đổi trả 409 với mã tương ứng. Lặp công bố chỉ giữ một sự kiện công bố. Trạng thái pending/approved/published khóa sửa điểm, mức chính thức và nhận xét của lớp/kỳ; returned cho phép sửa lại theo phân công. Cấu hình lớp không sửa trong lúc pending/approved, nhưng có thể thay sau công bố mà không thay snapshot đã lưu.

Mỗi lần gửi tạo snapshot bất biến chứa phạm vi, ngày áp dụng, học sinh, môn, thành phần, kết quả, lý do/cảnh báo và nguồn; lịch sử giữ các lần gửi và quyết định. Thông tin chi tiết chỉ trả cho Giáo vụ; BGH nhận tổng hợp/cảnh báo. Giáo viên theo phân công hoặc chủ nhiệm xem trạng thái và lý do trả lại trong phạm vi; học sinh/phụ huynh bị từ chối các API nội bộ.

Điểm chuyển lớp có thể là nguồn từ sổ lớp khác: hệ thống kiểm tra lại hash dữ liệu nguồn trước duyệt/công bố và trả `GRADE_WORKFLOW_SOURCE_CHANGED` nếu nguồn đã thay đổi, yêu cầu trả lại và gửi phiên bản mới. Không khóa sổ của lớp nguồn khác; sau công bố luôn đọc snapshot đã công bố, không tính lại từ nguồn hiện tại.

**Cổng Ngày 20:** xác định bản công bố bằng `published_snapshot_id` thuộc đúng workflow và sự kiện `publish` tương ứng, kiểm tra hash snapshot; không yêu cầu trạng thái workflow hiện tại vẫn là `published` vì một phiên bản mới có thể đang chờ. Đối chiếu quyền mỗi lần đọc trước khi trích riêng học sinh từ payload bất biến. Học sinh chỉ được đọc bản thân; phụ huynh phải có quan hệ `student_guardians` đang hiệu lực với đúng học sinh tại thời điểm truy cập. Không mở snapshot nội bộ hoặc tin ID do client gửi, kể cả khi thay ID URL. Chi tiết xem [API cổng kết quả](learning-results.md).
