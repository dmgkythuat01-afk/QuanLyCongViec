/** Chay khoiTaoBangDuLieuDMG trong Google Apps Script. */
function schemaDMG_() {
  return {
    TaiKhoan:
      'maTaiKhoan,tenDangNhap,email,hoTen,maPhongBan,vaiTro,trangThai,ngayTao,ngayCapNhat,phienBan,matKhau',
    PhongBan: 'maPhongBan,tenPhongBan,trangThai,ngayTao,ngayCapNhat,phienBan',
    ThanhVienPhongBan: 'maThanhVienPhongBan,maPhongBan,maTaiKhoan,vaiTroPhongBan,trangThai',
    DuAn: 'maDuAn,kyHieuDuAn,tenDuAn,moTa,mucTieu,ketQuaBanGiao,maPhongBanChuTri,maTruongDuAn,ngayBatDau,hanHoanThanh,uuTien,trangThai,nguoiTao,ngayTao,ngayCapNhat,phienBan',
    PhongBanDuAn: 'maPhongBanDuAn,maDuAn,maPhongBan,maDauMoi,vaiTroPhongBan,trangThai',
    ThanhVienDuAn: 'maThanhVienDuAn,maDuAn,maTaiKhoan,vaiTroDuAn,phamViTrachNhiem,trangThai,phienBan',
    HangMuc:
      'maHangMuc,maDuAn,tenHangMuc,moTa,maNguoiPhuTrach,ngayBatDau,hanHoanThanh,trongSo,trangThai,phienBan',
    CongViec:
      'maCongViec,maDuAn,maHangMuc,tenCongViec,moTa,maPhongBanChuTri,maNguoiPhuTrach,maNguoiDuyet,ngayBatDau,hanHoanThanh,uuTien,tienDo,trangThai,lyDoCho,vuongMac,hoTroCanThiet,huongXuLy,trongSo,ngayXacNhanHoanThanh,nguoiXacNhanHoanThanh,nguoiTao,ngayTao,ngayCapNhat,phienBan',
    NguoiPhoiHop: 'maNguoiPhoiHop,maCongViec,maTaiKhoan,vaiTroPhoiHop,trangThai',
    PhuThuocCongViec: 'maPhuThuoc,maCongViec,maCongViecTienQuyet,dieuKienBanGiao,trangThai',
    BaoCaoTienDo:
      'maBaoCao,maCongViec,maNguoiBaoCao,ngayBaoCao,tienDo,ketQua,vuongMac,keHoachTiepTheo,ngayGui,nguon,maCu',
    DanhGia:
      'maDanhGia,maDuAn,maCongViec,maBaoCao,maNguoiDanhGia,ngayDanhGia,mucDanhGia,nhanXet,quyetDinh,ngayTao,nguon,maCu,tienDoGhiNhan',
    TepDinhKem: 'maTepDinhKem,maDuAn,maCongViec,maBaoCao,maTepDrive,tenTep,nguoiTaiLen,ngayTao',
    ThongBao:
      'maThongBao,maNguoiNhan,loai,maDuAn,maCongViec,noiDung,ngayTao,ngayDoc,ngayGuiEmail,khoaChongTrung,trangThaiEmail,soLanGui,lanThuCuoi',
    NhatKyThaoTac:
      'maNhatKy,maNguoiThucHien,hanhDong,loaiDoiTuong,maDoiTuong,duLieuTruoc,duLieuSau,ngayTao,maYeuCau',
    CauHinh: 'khoa,giaTri,nguoiCapNhat,ngayCapNhat',
    YeuCauGhi: 'maYeuCau,maNguoiThucHien,hanhDong,trangThai,duLieuDuKien,ketQua,loi,ngayTao,ngayCapNhat',
    SuKienTrangThai:
      'maSuKien,maCongViec,trangThaiTruoc,trangThaiSau,tienDo,maNguoiThucHien,ngayTao,maYeuCau',
    ChotKyBaoCao: 'maChotKy,loaiKy,tuNgay,denNgay,maDuAn,maPhongBan,duLieuChot,nguoiChot,ngayChot',
    AnhXaDuLieuCu: 'maAnhXa,nguon,loaiDoiTuong,maCu,maMoi,tenCu,trangThai,ghiChu,ngayNhap',
    QuyenXem: 'maQuyenXem,maTaiKhoan,loaiPhamVi,maPhamVi,trangThai,nguoiCap,ngayCap,phienBan',
    ThongTinDangNhap: 'maTaiKhoan,muoi,bamMatKhau,soVong,batBuocDoiMatKhau,ngayCapNhat',
    PhienDangNhap: 'maPhien,maTaiKhoan,bamToken,hetHan,theHe,trangThai,ngayTao',
    BanSaoLuu: 'maBanSao,maTepDrive,tenBanSao,nguoiTao,ngayTao',
  };
}

function khoiTaoBangDuLieuDMG() {
  requireOwner_();
  return initializeSchema_();
}

function initializeSchema_() {
  const id =
    PropertiesService.getScriptProperties().getProperty('DATA_SHEET_ID') ||
    '1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0';
  const bang = schemaDMG_();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(id);
    // Kiem tra tat ca tieu de truoc khi thay doi de tranh ghi vao bang sai cau truc.
    Object.keys(bang).forEach(function (ten) {
      const sheet = ss.getSheetByName(ten);
      if (!sheet || sheet.getLastRow() === 0) return;
      const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
      const expected = bang[ten].split(',');
      if (
        headers.length > expected.length ||
        headers.some(function (v, i) {
          return v !== expected[i];
        })
      ) {
        throw new Error('Tieu de khong khop tai tab ' + ten + '. Dung khoi tao de bao ve du lieu.');
      }
    });
    ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
    Object.keys(bang).forEach(function (ten) {
      const sheet = ss.getSheetByName(ten) || ss.insertSheet(ten);
      const headers = bang[ten].split(',');
      if (sheet.getMaxColumns() < headers.length) {
        sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
      }
      const existing = sheet.getLastRow() === 0 ? 0 : sheet.getLastColumn();
      if (existing < headers.length) {
        sheet.getRange(1, existing + 1, 1, headers.length - existing).setValues([headers.slice(existing)]);
      }
      sheet.setFrozenRows(1);
      sheet
        .getRange(1, 1, 1, headers.length)
        .setBackground('#153b50')
        .setFontColor('#ffffff')
        .setFontWeight('bold')
        .setWrap(true);
      sheet.setColumnWidths(1, headers.length, 165);
      sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 2), headers.length).setWrap(true);
    });
    const cfg = ss.getSheetByName('CauHinh');
    const keys =
      cfg.getLastRow() > 1
        ? new Set(
            cfg
              .getRange(2, 1, cfg.getLastRow() - 1, 1)
              .getDisplayValues()
              .map(function (r) {
                return r[0];
              }),
          )
        : new Set();
    const defaults = {
      muiGio: 'Asia/Ho_Chi_Minh',
      baoCaoHangNgayBatBuoc: 'true',
      baoCaoCuoiTuanBatBuoc: 'true',
      ngayBaoCaoTrongTuan: '1,2,3,4,5,6,7',
      gioNhac: '09:00,14:00',
      kenhNhac: 'EMAIL',
      tienDoDungTrongSo: 'true',
      loaiTruCongViecHuy: 'true',
      batNhacEmail: 'true',
      gioChotBaoCao: '23:59',
    };
    const rows = Object.keys(defaults)
      .filter(function (k) {
        return !keys.has(k);
      })
      .map(function (k) {
        return [k, defaults[k], 'KHOI_TAO', new Date()];
      });
    if (rows.length) cfg.getRange(cfg.getLastRow() + 1, 1, rows.length, 4).setValues(rows);
    SpreadsheetApp.flush();
    console.log('Da khoi tao/kiem tra ' + Object.keys(bang).length + ' tab: ' + ss.getUrl());
  } finally {
    lock.releaseLock();
  }
}
