# Hướng dẫn quản lý bằng web (bản 6 – không cần phần mềm Windows)

Mọi việc làm trên trình duyệt: khai thác viên làm bài, thu âm NAV, xem thuyết trình, tải đề Word; người phụ trách sửa bài, chấm NAV, xem và xuất báo cáo quý. Dữ liệu lưu ở Google Drive/Google Sheet của anh.

## 1. Thành phần
- **Web** (GitHub Pages): các file trong thư mục `web` (index.html, app.js, app2.js, style.css, data.js, config.js, audio/, dethi/).
- **Google Apps Script** (`Code.gs`): nhận kết quả, lưu nội dung bài do quản trị sửa, nhận bản thu NAV, trả báo cáo.
- **Google Drive**: thư mục `TiengAnhHangHai_KetQua` (kết quả, content.json) và `TiengAnhHangHai_NAV` (bản thu). Bảng tính `Tieng Anh Hang Hai - Ket qua` (sheet KetQua).

## 2. Cập nhật Code.gs (làm trước)
1. Mở dự án Apps Script cũ > mở `Code.gs` > xóa hết, dán nội dung `Code.gs` mới.
2. Đặt ba chuỗi ở đầu file:
   - `TOKEN`: giữ giống chuỗi trong `config.js`.
   - `ADMIN_KEY`: mật khẩu quản trị của anh (khó đoán, chỉ người phụ trách biết).
   - `VIEW_KEY`: mã xem báo cáo chung, đưa cho các khai thác viên.
3. Kiểm tra `TEST_MONTHS`, `OPEN_DAY`, `CLOSE_DAY` (mặc định 3, 6, 9, 12 và ngày 8–10).
4. **Triển khai > Quản lý bản triển khai > bút chì > Phiên bản mới > Triển khai.** Giữ URL `/exec` cũ.
5. Lần đầu chạy bản mới, Google có thể hỏi cấp thêm quyền (Drive/Sheet): chọn Cho phép.

## 3. Đưa web lên GitHub
1. Trên trang repo bấm **Add file > Upload files**.
2. Kéo vào **tất cả file và thư mục trong thư mục `web` của gói này** (gói bản 7 không chứa `config.js`, nên file `config.js` của anh trên GitHub được giữ nguyên). Nhớ kéo cả thư mục `vendor` (Bootstrap, biểu tượng, Reveal.js, phông chữ) và `dethi`. Thư mục `audio` giữ nguyên, chỉ upload nếu có file âm thanh mới.
3. Nếu repo chưa có `config.js`, sửa file `config.js` trong gói: thay `DAN-URL-APPS-SCRIPT-VAO-DAY` bằng URL `/exec` và `TOKEN` bằng chuỗi giống Code.gs, rồi upload.
4. **Commit changes**, đợi 1–2 phút, mở web và nhấn Ctrl+F5.

Chỉ cần làm bước này một lần (và khi có bản cập nhật tính năng). Sửa nội dung bài về sau **không cần upload nữa**.

## 4. Quản trị trên web
Trang chủ web > góc dưới phải **🛠 Quản trị** > nhập `ADMIN_KEY`.
- **Bài ôn tập tháng, Đề kiểm tra quý, Bộ thuật ngữ SMCP, Tiếng Anh giao tiếp, Bản tin NAV, Thuyết trình**: chọn mục > sửa > **💾 Lưu**. Bấm Lưu là nội dung lên Google Drive; khai thác viên nhận bản mới khi mở web lần tới.
- Mỗi phần bài của đề/ôn tập ghi một dòng `loại | mã | số câu`: `lesson | rescue_02`, `spelling | so`, `match | bai11 | 5`, `cloze | bai11 | 5`. Web báo lỗi nếu mã không tồn tại.
- **Lịch kiểm tra**: ngày mở/đóng, số lần ôn tối thiểu, điểm đạt NAV. Đổi ngày mở thì sửa luôn `TEST_MONTHS/OPEN_DAY/CLOSE_DAY` trong Code.gs (máy chủ kiểm tra lại) rồi Deploy phiên bản mới.
- **Danh sách khai thác viên**: nhập đủ tên để báo cáo hiện cả người chưa làm bài (tên viết giống lúc họ nhập; không phân biệt hoa/thường).
- **Nghe cấp cứu, Đánh vần, Hội thoại tàu – bờ (nâng cao)**: sửa JSON trực tiếp. Bài nghe/đánh vần mới cần file âm thanh `.mp3` upload vào thư mục `audio` trên GitHub; nếu thiếu file, web đọc bằng giọng trình duyệt.

## 5. Quy trình mỗi quý
1. **Ngày 8–10 tháng 3, 6, 9, 12**: nút Bắt đầu kiểm tra tự mở; mỗi người một lần (web và Code.gs cùng khóa).
2. Khai thác viên thu âm NAV trên web (Thu âm bản tin NAV) trong quý.
3. **Quản trị > Chấm bản thu NAV**: nghe, nhập điểm 0–100, ghi nhận xét, Lưu điểm.
4. **Quản trị > Báo cáo quý** (hoặc thẻ Báo cáo cả đài): chọn năm, quý > **Xuất CSV (mở bằng Excel)** hoặc **In / Lưu PDF**.
Kết luận trong báo cáo: Đạt / Chưa làm kiểm tra / Chưa đạt kiểm tra / Chờ chấm NAV / Chưa thu âm NAV / Chưa đạt NAV.

## 6. Bảo mật và lưu ý
- Báo cáo chung: ai có `VIEW_KEY` xem được điểm cả đài; chỉ đưa cho người trong đài. Đổi `VIEW_KEY` trong Code.gs (và Deploy bản mới) khi cần thu hồi.
- `ADMIN_KEY` không nằm trong web hay GitHub; chỉ nằm trong Code.gs. Ai có `ADMIN_KEY` mới sửa bài, nghe bản thu, chấm điểm.
- URL Apps Script và TOKEN nằm trong `config.js` công khai nên chỉ bảo vệ khỏi gửi nhầm, không phải bí mật. Danh sách điểm cần VIEW_KEY/ADMIN_KEY nên không bị lộ.
- File đáp án Word **không** đưa lên web; anh giữ ở máy.
- Bản thu NAV tối đa 4 phút/lần (khoảng vài trăm KB). Trình duyệt cần cho phép micro; điện thoại iPhone dùng Safari.
- Dữ liệu gốc nằm trong Google Sheet: có thể mở trực tiếp để xem hoặc tải về.
- Phần mềm Windows (bản 5 trở về trước) không còn cần thiết; thư mục `data` của nó là bản sao nội dung ban đầu.

## 7. Giao diện đêm biển + hiệu ứng nền (v9)
- Tàu chạy, sóng biển, tháp radio nằm trong file `fx.js` (mới) + phần cuối `style.css`. Khi cập nhật phải tải lên cả hai file này.
- Cuộn trang → vòng sóng radio lan ra/thu vào theo chiều cuộn; nhấp chuột → gợn sóng.
- Máy yếu hoặc không thích hiệu ứng: bấm "Tắt hiệu ứng nền" ở cuối trang (nhớ theo từng máy). Máy bật chế độ giảm chuyển động sẽ tự tắt.
