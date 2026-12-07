# Quan ly cong viec DMG

Google Apps Script Web App + Google Sheets, giao dien tieng Viet.

## Ket noi

- [Mo Web App DMG](https://script.google.com/macros/s/AKfycbzObN1SCjLAZ3370EnnwQVTul8oMRzZA-SpCyPbuDIXC8xIlKaZHrEuidCvZfe590lg/exec)
- [Google Sheets du lieu](https://docs.google.com/spreadsheets/d/1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0/edit)
- [Du an Apps Script](https://script.google.com/home/projects/1_da5IHw6cT-EmnIDkN2T4x7wJho-1e15PeOYp74x3Wy6Nf_rVZ_alYX5/edit)
- [Yeu cau](REQUIREMENTS.md)

## Hien trang

Da co ma Web App: dang nhap ID/mat khau, phan quyen may chu, du an lien phong ban,
hang muc, cong viec/phoi hop/phu thuoc, bao cao tien do, duyet hoan thanh,
timeline, bao cao tuan/thang, xuat Excel/PDF, tep dinh kem, thong bao va nhac email.
Co sao luu/khoi phuc qua ban sao lam viec moi va bo nhap JSON Windows phien ban 1.
Schema nang cap len 24 tab, bao cao bat buoc ca thu Bay/Chu nhat.

Dang nhap bang tenDangNhap va matKhau luu truc tiep trong tab TaiKhoan. Phien 8 gio.
Moi thao tac ghi kiem tra quyen/phien ban, co request ID, ke hoach phuc hoi va nhat ky.
Giao dien responsive, noi dung dai tu xuong dong, du lieu nguoi dung khong duoc chen thanh HTML.

## Chay khoi tao

Trong Apps Script, chon ham **thietLapQuanTriDMG** va bam **Chay** bang tai khoan chu du an.
Cap quyen Google; lay mat khau tam cua `admin` trong nhat ky thuc thi, dang nhap va doi mat khau.
Ham cung tao phong ban, cai lich email/sao luu va nhap ban sao Windows rieng tu neu da chuan bi.
Chay lai khong dat lai mat khau admin. Neu nhap du lieu chua xong, chay `nhapDuLieuWindowsDMG`.
Xem [huong dan](apps-script/README.md).

## Phat trien

Can Node.js va clasp. Khong commit tep OAuth `.clasprc.json`.

```text
npm ci
npm run build
npm test
npm run test:ui
clasp status
clasp push --force
```

`clasp push` cap nhat ma nguon; khong tu chay ham khoi tao va khong tu trien khai Web App.
`clasp run` can cau hinh API executable va OAuth/Cloud project phu hop.
Tai thoi diem kiem tra, lenh nay tra ve NOT_FOUND; quyen truy cap ma nguon da hoat dong.

## Van hanh va gioi han kiem chung

Xem [huong dan van hanh](docs/OPERATIONS.md). Kiem thu cuc bo mo phong Google Services;
xuat tep, trigger email va khoi phuc Drive can duoc kiem tra tren tai khoan Google sau cap quyen.
Windows khong co du lich su deadline/phan cong; khong suy doan anh chup cong viec cua ky cu.
Lich su tien do/danh gia cu van duoc giu voi nguon LEGACY va de trong tac gia chua xac thuc.

Khong commit SQLite/JSON nghiep vu, `.clasprc.json`, `*.secret.*`, `node_modules/` hay `artifacts/`.
Du lieu that chi nam trong Sheets/Drive va ban sao rieng tu cua chu du an.
