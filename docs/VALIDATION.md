# Kiểm chứng bản 0.1

Ngày: 07/12/2026.

Cập nhật đăng nhập: theo yêu cầu mới, ứng dụng đọc trực tiếp `TaiKhoan.tenDangNhap` và `TaiKhoan.matKhau`. Không dùng bảng mật khẩu băm để đăng nhập. Đã kiểm thử mật khẩu ngắn, ô mật khẩu dạng số, tài khoản ngừng hoạt động, đổi mật khẩu và không lộ mật khẩu trong bootstrap/audit. Những mô tả PBKDF2 phía dưới là kiểm chứng của phiên bản trước.

- `npm run build`: đóng gói PBKDF2, kiểm tra cú pháp server/client. Đích bundle ES2019 để tương thích Apps Script.
- `npm test`: 43 kiểm thử đạt. Bao gồm ACL liên phòng ban, VIEWER/INACTIVE, phiên, PBKDF2 Unicode không cần TextEncoder, version conflicts, ghi dở/phục hồi, idempotency, đúng người duyệt, phụ thuộc, trọng số, kỳ báo cáo và nhập LEGACY.
- `npm run test:ui`: đạt trên Edge ẩn ở 1440px/390px; điều hướng, hộp thoại, báo cáo, nội dung dài, không tràn ngang điện thoại và không thực thi HTML từ dữ liệu.
- `npm run test:legacy`: đối soát bản sao thật, đủ 6 dự án/19 việc/36 báo cáo tiến độ/5 đánh giá; nhập lại không tăng số bản ghi; giữ trống tác giả cũ chưa xác thực; giữ ngày, tiến độ và ưu tiên.
- Rà soát độc lập đã thực hiện. Đã sửa liên kết chéo dự án khi đánh giá, quyền đầu mối cũ, catalog/nhật ký khôi phục, giới hạn đăng nhập, audit quan hệ và giữ lịch sử LEGACY trong kỳ trước nhập.
- Apps Script đã nhận 14 file và tạo deployment phiên bản 1. Truy cập Web App không đăng nhập trả HTTP 200 với tiêu đề DMG; không có lỗi yêu cầu cấp quyền ở trang đăng nhập.
- `node scripts/live-smoke.cjs`: Edge đã mở deployment thật, thấy nút đăng nhập và xác nhận phần ứng dụng bị ẩn khi không có phiên.

Các kiểm thử logic dùng mô phỏng Google Services. Chủ tài khoản cần chạy thiết lập và kiểm tra trực tiếp đăng nhập, gửi báo cáo, xuất Excel/PDF, email và sao lưu/khôi phục trên Google trước sử dụng chính thức. Chưa có kết quả nghiệm thu trực tiếp cho các phần Google này.

Bản sao SQLite/JSON và ảnh kiểm thử nằm trong `artifacts/`, không đưa lên Git. Snapshot nhập tự động được lưu riêng tại `apps-script/DuLieuCu.secret.gs`, không nằm trong repo.
