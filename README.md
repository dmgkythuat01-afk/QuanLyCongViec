# Quan ly cong viec DMG

Google Apps Script Web App + Google Sheets, giao dien tieng Viet.

## Ket noi

- [Google Sheets du lieu](https://docs.google.com/spreadsheets/d/1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0/edit)
- [Du an Apps Script](https://script.google.com/home/projects/1_da5IHw6cT-EmnIDkN2T4x7wJho-1e15PeOYp74x3Wy6Nf_rVZ_alYX5/edit)
- [Yeu cau](REQUIREMENTS.md)

## Hien trang

Da co script khoi tao 21 tab, giu du lieu cu va cau hinh bao cao bat buoc ca thu Bay/Chu nhat.
Chua co Web App dang nhap, quan ly du an, bao cao, nhac email, nhap du lieu Windows hay sao luu.
Khong coi day la ban ung dung hoan chinh.

## Chay khoi tao

Trong Apps Script, chon ham `khoiTaoBangDuLieuDMG` va bam **Chay**.
Cho phep truy cap bang tai khoan co quyen sua file Sheets.
Xem [huong dan](apps-script/README.md).

## Phat trien

Can Node.js va clasp. Khong commit tep OAuth `.clasprc.json`.

```text
node --test tests/khoi-tao.test.cjs
clasp status
clasp push
```

`clasp push` cap nhat ma nguon; khong tu chay ham khoi tao va khong tu trien khai Web App.
`clasp run` can cau hinh API executable va OAuth/Cloud project phu hop.
Tai thoi diem kiem tra, lenh nay tra ve NOT_FOUND; quyen truy cap ma nguon da hoat dong.
