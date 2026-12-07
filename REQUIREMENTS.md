# Quan ly cong viec DMG

Nguon yeu cau: nguoi dung, ngay 07/12/2026.
Repository dich: https://github.com/dmgkythuat01-afk/QuanLyCongViec
Google Sheets dich: https://docs.google.com/spreadsheets/d/1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0/edit
Nguoi dung da cho phep tu tao cac tab trong file nay, ten tieng Viet khong dau.

## Nen tang

- Google Apps Script Web App, Google Sheets, Google Drive.
- Giao dien tieng Viet, responsive tren dien thoai va may tinh; noi dung dai tu xuong dong.
- Ten bang va cot Google Sheets dung tieng Viet khong dau.
- Mui gio Asia/Ho_Chi_Minh; tuan tu thu Hai den Chu nhat.

## Pham vi

- Phong ban ban dau: Tu dong hoa, Co khi, IT; nhieu phong cung tham gia du an.
- Quan ly tai khoan, phong ban, thanh vien, du an, hang muc, cong viec, moc ban giao.
- Moi du an co mot truong du an chinh, phong chu tri, phong phoi hop va dau moi tung phong.
- Moi cong viec co mot nguoi chiu trach nhiem, nhieu nguoi phoi hop, mot nguoi duyet cu the.
- Bao cao tien do nhieu lan/ngay, luu rieng ngay bao cao va thoi diem gui; khong ghi de lich su.
- Cap nhat tien do duoc ghi nhan ngay; dong cong viec can gui hoan thanh va duoc duyet.
- Tong quan, cong viec hom nay, viec cua toi, bo loc theo quyen truy cap.
- Timeline, phu thuoc cong viec, trong so tien do, loai tru cong viec huy.
- Bao cao tuan/thang, xuat Excel/PDF, lich su tai thoi diem chot ky.
- Thong bao trong ung dung, nhac email luc 09:00 va 14:00 theo lich lam viec cau hinh.
- Nhap du lieu Windows, sao luu va khoi phuc.

## Quyet dinh nguoi dung da neu

- Truong phong va truong du an duoc them thanh vien trong pham vi quyen.
- Nhan vien duoc xem toan bo du an ma minh duoc cap quyen tham gia.
- Nguoi duyet cuoi thuoc truong phong hoac truong du an; luu mot nguoi duyet tren tung cong viec.
- Truong du an duoc dieu chinh nhan su phong khac trong du an minh quan ly.
- Bao cao tien do bat buoc hang ngay, bao gom thu Bay va Chu nhat (nguoi dung da chot).
- Nhac ngoai ung dung qua email; tien do dung trong so; xuat Excel va PDF.
- Theo yeu cau moi: dang nhap bang tenDangNhap va matKhau luu truc tiep trong tab TaiKhoan.

## Bao mat va tinh toan ven

- Vai tro he thong ADMIN, MANAGER, EMPLOYEE, VIEWER; vai tro phong va du an luu rieng.
- Kiem tra quyen doc/ghi tren may chu cho moi thao tac; MANAGER/VIEWER chi trong pham vi duoc cap.
- Tai khoan INACTIVE khong duoc truy cap, lich su duoc giu nguyen.
- Mat khau doc truc tiep tu cot matKhau; phien dang nhap co han va co the thu hoi. Khong tra mat khau trong danh sach nhan su/nhat ky.
- ID on dinh, bang quan he rieng; khong dung so dong lam ID.
- LockService, phien ban ban ghi, ma yeu cau chong trung, nhat ky phuc hoi ghi do nhieu bang.
- Audit cho thay doi quyen, phan cong, deadline, tien do va phe duyet; xoa mem khi co lich su.
- Google Sheets du lieu chi chia se cho quan tri; nguoi dung truy cap bang Web App.
- Gio trigger Apps Script can kiem chung, khong cam ket dung phut; khong tu mo cua so trinh duyet.
- Chua bao cao phai tinh theo lich lam viec va chu ky da cau hinh.

## Bang du lieu du kien

TaiKhoan, PhongBan, ThanhVienPhongBan, DuAn, PhongBanDuAn, ThanhVienDuAn,
HangMuc, CongViec, NguoiPhoiHop, PhuThuocCongViec, BaoCaoTienDo, DanhGia,
TepDinhKem, ThongBao, NhatKyThaoTac, CauHinh.

Da bo sung bang yeu cau giao dich/phuc hoi, credentials da bam, phien dang nhap,
su kien trang thai, snapshot ky bao cao, anh xa du lieu cu, pham vi xem va sao luu.

## Nhap du lieu Windows

- Giu ma cu hoac bang anh xa ID; nhap lai khong tao trung.
- Du an cu thuoc Tu dong hoa.
- Ten nguoi phu trach chua khop tai khoan phai danh dau cho doi chieu.
- Lich su cu gan nguon LEGACY, khong tu gan tac gia xac thuc.
- Doi soat so du an, cong viec va ban ghi lich su sau nhap.

## Trang thai thuc hien

Da nhan Google Sheets va Apps Script do nguoi dung tao/cap quyen.
Da truy cap ma Apps Script bang clasp va co ban sao truoc chinh sua.
Nguoi dung xac nhan da chay khoi tao ban dau. Ma moi nang cap len 24 tab.
Da co ma Web App va 43 kiem thu logic dat, kiem thu Edge desktop/mobile dat.
Da doi soat ban sao Windows chi doc: 6 du an, 19 viec, 36 lich su tien do, 5 danh gia.
Mo phong nhap lai khong trung, khong gan tac gia xac thuc cho LEGACY.
Can chu du an chay thietLapQuanTriDMG sau khi day ma de tao admin, cap scope moi,
cai trigger va nhap ban sao Windows rieng tu. clasp run van tra ve NOT_FOUND.
Xuat tep/trigger/Drive restore can kiem chung thuc te sau buoc cap quyen Google.
Sandbox va trinh duyet van loi khoi tao; lenh ngoai sandbox hoat dong.
