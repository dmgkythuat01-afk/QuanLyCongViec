# Vận hành DMG

Chạy `thietLapQuanTriDMG` bằng chủ dự án để nâng cấp bảng, tạo phòng ban/admin, cài lịch và nhập bản sao Windows đã chuẩn bị. Mật khẩu tạm chỉ hiện trong nhật ký thực thi, phải đổi khi đăng nhập. Chạy lại không đặt lại mật khẩu.

ADMIN quản trị toàn hệ thống. MANAGER/VIEWER cần được cấp phạm vi dự án/phòng tại Quản trị → Phân quyền. Nhân viên xem dự án tham gia và báo cáo việc phụ trách/phối hợp. Trưởng phòng điều phối phòng mình; trưởng dự án điều phối liên phòng ban; đầu mối chỉ điều phối phòng tương ứng trong dự án hiện tại.

Trọng số thực tế = trọng số việc × trọng số hạng mục, mặc định 1. Tiến độ dự án là trung bình có trọng số, bỏ việc HUY. 100% không tự đóng việc: cần người duyệt cuối chỉ định hoặc ADMIN xác nhận. Việc tiên quyết phải được xác nhận xong trước khi gửi/duyệt việc sau.

Tuần từ thứ Hai–Chủ nhật, tháng dương lịch, múi giờ Asia/Ho_Chi_Minh. Báo cáo hằng ngày gồm cuối tuần. “Chưa báo cáo” đối chiếu người phụ trách và ngày báo cáo; LEGACY không được tính là báo cáo đã xác thực của nhân viên. Lưu riêng ngày báo cáo/thời gian gửi. Thiếu ảnh chụp công việc kỳ cũ được nêu rõ, không dùng tiến độ hiện tại thay thế. Xuất Excel/PDF tối đa 2000 hàng/lần.

Đăng nhập đọc trực tiếp `tenDangNhap` và `matKhau` trong tab `TaiKhoan`, theo yêu cầu cập nhật của người dùng. Có thể sửa mật khẩu ngay trong cột `matKhau`. Phiên 8 giờ, tài khoản INACTIVE không được đăng nhập. Mật khẩu không được trả về trong danh sách nhân sự hay nhật ký của Web App.

Lịch nhắc kiểm tra 15 phút/lần, giờ mặc định 09:00/14:00 trong cửa sổ một giờ. Google có thể chạy trễ. Thông báo phân công/duyệt được gửi ở lần trigger gần nhất. Kiểm tra lại quyền người nhận trước khi gửi. Trạng thái UNCERTAIN không tự gửi lại để tránh trùng; quản trị xác minh hộp thư trước khi xử lý gửi lại. Không tự bật trình duyệt nhân viên.

Sao lưu Sheets hằng ngày khoảng 02:00 vào thư mục Drive riêng tư, gồm TaiKhoan và lịch sử. Tệp đính kèm giữ riêng bằng ID, không sao chép trong mỗi bản sao Sheets; phải giữ thư mục tệp. Khôi phục cần nhập KHOI PHUC, kiểm tra cấu trúc, tạo bản an toàn và file làm việc mới, giữ file gốc. ADMIN đang khôi phục giữ tài khoản/mật khẩu hiện tại, mọi phiên cũ bị vô hiệu. Link file hiện hành ở Quản trị → Dữ liệu. Thử sao lưu/khôi phục bằng dữ liệu thử trước vận hành chính thức.

Bộ nhập hỗ trợ JSON Windows `State.Version=1`, `Projects`, `Tasks`, `Reviews`, gồm DateContract `/Date(...)/`, ưu tiên, tiến độ, ghi chú và đánh giá. ID cũ được ánh xạ, tên chưa khớp đánh dấu CAN_DOI_CHIEU. Tạo tài khoản/thành viên dự án rồi gán lại phụ trách, không tự gán tác giả lịch sử cũ. Việc cũ 100% chỉ chuyển Chờ xác nhận, không tự tạo nghiệm thu.

`python scripts/prepare-legacy.py <work.db>` mở SQLite chỉ đọc và tạo bản sao nhất quán bằng backup API, sinh `apps-script/DuLieuCu.secret.gs`. File được đẩy riêng vào Apps Script và bị Git bỏ qua. `npm run test:legacy` đối soát trên mô phỏng, không ghi Google. Bản sao riêng tư không nằm trong repo.

Nhập chuẩn hóa gồm `duAn`, `congViec`, `baoCao`, `danhGia`; trường tại Legacy.gs. Giới hạn 20 dự án/100 việc/100 báo cáo/100 đánh giá và kế hoạch ghi dưới 45000 ký tự. Owner bootstrap nhập từng bản ghi, có thể chạy `nhapDuLieuWindowsDMG` để tiếp tục mà không nhân đôi.
