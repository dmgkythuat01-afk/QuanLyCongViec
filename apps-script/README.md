# Khoi tao Google Sheets DMG

Script `KhoiTao.gs` danh rieng cho file Google Sheets da duoc nguoi dung chi dinh.

1. Mo du an Apps Script bang tai khoan chu du an `dmg.pcnviengiat@gmail.com`.
2. Chon ham **thietLapQuanTriDMG**, bam **Chay**, cap cac quyen Google duoc yeu cau.
3. Lay mat khau tam cua `admin` trong nhat ky thuc thi; khong chia se nhat ky nay.
4. Dang nhap Web App va doi mat khau tam. Them tai khoan, thanh vien va doi chieu nguoi phu trach cu.

Script nang cap len 24 tab voi ten/cot tieng Viet khong dau, bao cao bat buoc ca cuoi tuan.
Chay lai khong tao trung tab hay khoa cau hinh. Khong xoa tab cu, khong ghi de du lieu.
Neu tab da co tieu de khac cau truc, script dung truoc khi thay doi.

Thu muc nay da co ma Web App, tao tai khoan va cai trigger email/sao luu.
Dang nhap bang tenDangNhap va cot matKhau trong TaiKhoan. Chay lai thiet lap khong dat lai mat khau admin.
Neu co ban sao Windows da chuan bi, ham nhap theo ma cu; neu gan het thoi gian,
chay `nhapDuLieuWindowsDMG` de tiep tuc, khong tao trung.

`Crypto.gs` duoc sinh boi `npm run build`. `DuLieuCu.secret.gs` la ban sao nghiep vu
rieng tu, duoc day vao du an Apps Script cua chu du an va bi loai khoi Git.
Trang dang nhap co the mo cong khai; moi thao tac du lieu can phien va quyen may chu.
Khong chia se cong khai Sheets hoac thu muc tep. Google Services can kiem chung sau cap quyen.

## Du lieu test dang nhap

Chu du an chay **taoDuLieuMauDMG** trong trinh soan thao de them vao file Sheets goc:

- `test.truongduan`: truong du an mau, duoc giao viec va duyet hoan thanh trong du an DEMO.
- `test.nhanvien`: nhan vien co khi, duoc gui bao cao cho viec duoc giao/phoi hop.
- `test.xem`: chi xem du an DEMO.

Mat khau test ngau nhien dung chung cho ba tai khoan nam trong cot matKhau va nhat ky tao lan dau.
Co 1 du an, 2 hang muc, 4 viec (dang lam, qua han, cho duyet, da xong), bao cao va thong bao mau.
Tat ca du lieu co tien to DEMO. Khong gui email ra ngoai, khong tao ADMIN test.
Chay lai giu nguyen mat khau va tien do, khong tao trung. Ham chi cho phep chu du an chay;
khong co endpoint cong khai de tao tai khoan/demo tu xa.
