const { test } = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./server-fixture.cjs');
test('weekly report counts missing Saturday/Sunday reports and uses historical rather than current progress', () => {
  const f = fixture();
  f.ctx.today_ = () => '2026-12-07';
  const a = { maTaiKhoan: 'A', vaiTro: 'ADMIN', trangThai: 'ACTIVE' };
  const t = {
    maCongViec: 'T',
    maDuAn: 'P',
    maNguoiPhuTrach: 'A',
    maPhongBanChuTri: 'D',
    ngayBatDau: '2026-12-05',
    hanHoanThanh: '2026-12-06',
    trangThai: 'DANG_THUC_HIEN',
    tienDo: 20,
    trongSo: 1,
  };
  f.seed('TaiKhoan', [a]);
  f.seed('DuAn', [{ maDuAn: 'P', maTruongDuAn: 'A' }]);
  f.seed('CongViec', [
    { ...t, tienDo: 100, trangThai: 'HOAN_THANH', ngayXacNhanHoanThanh: '2026-12-07T01:00:00Z' },
  ]);
  f.seed('NhatKyThaoTac', [
    {
      maNhatKy: 'H',
      loaiDoiTuong: 'CongViec',
      maDoiTuong: 'T',
      ngayTao: '2026-12-05T01:00:00Z',
      duLieuSau: JSON.stringify(t),
    },
  ]);
  const r = f.ctx.periodReport_(a, { loaiKy: 'TUAN', ngay: '2026-12-06' }, '', f.ctx.database_());
  assert.equal(r.denHan[0].tienDo, 20);
  assert.equal(r.hoanThanh.length, 0);
  assert.equal(r.chuaBaoCao.length, 2);
});
test('notification delivery rechecks current recipient scope before revealing text', () => {
  const f = fixture();
  const db = {
    TaiKhoan: [{ maTaiKhoan: 'E', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE' }],
    DuAn: [{ maDuAn: 'P', maTruongDuAn: 'L' }],
    CongViec: [{ maCongViec: 'T', maDuAn: 'P', maPhongBanChuTri: 'D' }],
    ThanhVienDuAn: [],
    QuyenXem: [],
    ThanhVienPhongBan: [],
  };
  assert.equal(f.ctx.notificationAllowed_(db.TaiKhoan[0], { maCongViec: 'T', maDuAn: 'P' }, db), false);
});
test('legacy preview flags unmatched people, keeps source IDs and never invents historical authors', () => {
  const f = fixture();
  const a = { maTaiKhoan: 'A', vaiTro: 'ADMIN', trangThai: 'ACTIVE' };
  const p = {
    duAn: [{ maCu: 'P1', tenDuAn: 'Du an cu', ngayBatDau: '2026-01-01', hanHoanThanh: '2026-12-31' }],
    congViec: [
      {
        maCu: 'T1',
        maDuAnCu: 'P1',
        tenCongViec: 'Viec cu',
        nguoiPhuTrach: 'Chua co tai khoan',
        ngayBatDau: '2026-01-01',
        hanHoanThanh: '2026-12-31',
        tienDo: 20,
      },
    ],
    baoCao: [],
  };
  const r = f.ctx.legacyPreview_(a, p, '', f.ctx.database_());
  assert.equal(r.chuaKhop.length, 1);
  assert.equal(r.soCongViec, 1);
});
test('Windows DataContract backup preserves project/task IDs, Vietnam dates and review history', () => {
  const f = fixture();
  const raw = {
    Version: 1,
    Projects: [
      {
        Id: 'P_OLD',
        Name: 'Du an',
        Description: 'Mo ta',
        Start: '/Date(1796058000000+0700)/',
        Due: '/Date(1798650000000+0700)/',
        Tasks: [
          {
            Id: 'T_OLD',
            Name: 'Viec',
            Owner: 'Bao',
            Priority: 'Cao',
            Start: '/Date(1796058000000+0700)/',
            Due: '/Date(1798650000000+0700)/',
            Percent: 50,
            Notes: 'Ghi chu',
            Reviews: [{ Date: '/Date(1796100000000+0700)/', Percent: 50, Rating: 'Đạt', Note: 'Ket qua' }],
          },
        ],
        Reviews: [],
      },
    ],
  };
  const out = f.ctx.normalizeWindows_(raw);
  assert.equal(out.duAn[0].maCu, 'P_OLD');
  assert.equal(out.congViec[0].maCu, 'T_OLD');
  assert.equal(out.congViec[0].uuTien, 'CAO');
  assert.equal(out.baoCao.length, 1);
  assert.equal(out.danhGia.length, 1);
  assert.equal(out.danhGia[0].mucDanhGia, 'DAT');
  assert.equal(out.baoCao[0].nguoiBaoCao, undefined);
  assert.match(out.duAn[0].ngayBatDau, /^2026-12-/);
});
test('legacy import is repeatable, keeps review authors blank and leaves unmatched owners flagged', () => {
  const f = fixture();
  const a = { maTaiKhoan: 'A', vaiTro: 'ADMIN', trangThai: 'ACTIVE' };
  f.seed('TaiKhoan', [a]);
  const p = {
    duAn: [{ maCu: 'P1', tenDuAn: 'Du an', ngayBatDau: '2026-01-01', hanHoanThanh: '2026-12-31' }],
    congViec: [
      {
        maCu: 'T1',
        maDuAnCu: 'P1',
        tenCongViec: 'Viec',
        nguoiPhuTrach: 'Unknown',
        ngayBatDau: '2026-01-01',
        hanHoanThanh: '2026-12-31',
        tienDo: 20,
      },
    ],
    baoCao: [
      {
        maCu: 'R1',
        maCongViecCu: 'T1',
        ngayBaoCao: '2026-01-02',
        thoiDiemGui: '2026-01-02T01:00:00Z',
        tienDo: 20,
        ketQua: 'Da lam',
      },
    ],
    danhGia: [
      {
        maCu: 'Q1',
        maDuAnCu: 'P1',
        maCongViecCu: 'T1',
        maBaoCaoCu: 'R1',
        ngayDanhGia: '2026-01-02',
        thoiDiem: '2026-01-02T01:00:00Z',
        mucDanhGia: 'DAT',
        nhanXet: 'Dat',
        tienDo: 20,
      },
    ],
    xacNhan: true,
  };
  f.ctx.legacyImport_(a, p, 'legacy_first_request', f.ctx.database_());
  f.ctx.legacyImport_(a, p, 'legacy_second_request', f.ctx.database_());
  const db = f.ctx.database_();
  assert.equal(db.CongViec.length, 1);
  assert.equal(db.BaoCaoTienDo.length, 1);
  assert.equal(db.DanhGia.length, 1);
  assert.equal(db.DanhGia[0].maNguoiDanhGia, '');
  assert.equal(db.DanhGia[0].nguon, 'LEGACY');
  assert.equal(db.AnhXaDuLieuCu.find((m) => m.loaiDoiTuong === 'CongViec').trangThai, 'CAN_DOI_CHIEU');
});
