const { test } = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./server-fixture.cjs');

function adminFixture() {
  const f = fixture();
  const a = { maTaiKhoan: 'A', hoTen: 'Admin', vaiTro: 'ADMIN', trangThai: 'ACTIVE', maPhongBan: 'D' };
  f.seed('TaiKhoan', [
    a,
    { maTaiKhoan: 'B', hoTen: 'Member', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D' },
  ]);
  f.seed('PhongBan', [{ maPhongBan: 'D', tenPhongBan: 'IT', trangThai: 'ACTIVE' }]);
  f.seed('DuAn', [{ maDuAn: 'P', maTruongDuAn: 'A', maPhongBanChuTri: 'D', phienBan: 3 }]);
  return { ...f, a };
}

test('pre-import periods keep legacy history and explicitly lack historical task state', () => {
  const f = adminFixture();
  const task = {
    maCongViec: 'T',
    maDuAn: 'P',
    maPhongBanChuTri: 'D',
    maNguoiPhuTrach: '',
    ngayBatDau: '2026-01-01',
    hanHoanThanh: '2026-12-31',
    tienDo: 80,
    trangThai: 'DANG_THUC_HIEN',
    ngayTao: '2026-12-07T01:00:00Z',
  };
  f.seed('CongViec', [task]);
  f.seed('NhatKyThaoTac', [
    {
      maNhatKy: 'IMPORT',
      loaiDoiTuong: 'CongViec',
      maDoiTuong: 'T',
      ngayTao: '2026-12-07T01:00:00Z',
      duLieuSau: JSON.stringify(task),
    },
  ]);
  f.seed('BaoCaoTienDo', [
    {
      maBaoCao: 'R',
      maCongViec: 'T',
      ngayGui: '2026-01-02T01:00:00Z',
      ngayBaoCao: '2026-01-02',
      tienDo: 20,
      nguon: 'LEGACY',
      maNguoiBaoCao: '',
    },
  ]);
  f.seed('DanhGia', [
    { maDanhGia: 'Q', maDuAn: 'P', maCongViec: 'T', ngayTao: '2026-01-02T01:00:00Z', nguon: 'LEGACY' },
  ]);
  const r = f.ctx.periodReport_(f.a, { loaiKy: 'THANG', ngay: '2026-01-10' }, '', f.ctx.database_());
  assert.equal(r.baoCao.length, 1);
  assert.equal(r.danhGia.length, 1);
  assert.equal(r.denHan.length, 0);
  assert.equal(r.khongCoLichSu, 1);
  assert.equal(r.chuaBaoCao.length, 0);
});

test('stale edits cannot overwrite access grants', () => {
  const f = adminFixture();
  f.seed('QuyenXem', [
    {
      maQuyenXem: 'G',
      maTaiKhoan: 'B',
      loaiPhamVi: 'DU_AN',
      maPhamVi: 'P',
      trangThai: 'ACTIVE',
      phienBan: 2,
    },
  ]);
  assert.throws(
    () =>
      f.ctx.saveGrant_(
        f.a,
        {
          maQuyenXem: 'G',
          maTaiKhoan: 'B',
          loaiPhamVi: 'DU_AN',
          maPhamVi: 'P',
          trangThai: 'INACTIVE',
          phienBan: 1,
        },
        'stale_grant_request_123',
        f.ctx.database_(),
      ),
    /cập nhật/,
  );
});

test('department contact changes require current project version', () => {
  const f = adminFixture();
  assert.throws(
    () =>
      f.ctx.saveMember_(
        f.a,
        { maDuAn: 'P', maTaiKhoan: 'B', vaiTroDuAn: 'DEPARTMENT_LEAD', trangThai: 'ACTIVE', phienBanDuAn: 2 },
        'stale_contact_request_123',
        f.ctx.database_(),
      ),
    /cập nhật/,
  );
});

test('public RPC bootstrap authenticates and exposes no credentials', () => {
  const f = adminFixture(),
    token = 'test-session-token'.repeat(5);
  f.seed('ThongTinDangNhap', [{ maTaiKhoan: 'A', batBuocDoiMatKhau: 'false' }]);
  f.seed('PhienDangNhap', [
    {
      maPhien: 'S',
      maTaiKhoan: 'A',
      bamToken: f.ctx.DmgCrypto.digest(token),
      hetHan: '2099-12-31T00:00:00Z',
      theHe: '1',
      trangThai: 'ACTIVE',
    },
  ]);
  const result = f.ctx.apiDMG({ action: 'bootstrap', token, payload: {} });
  assert.equal(result.profile.maTaiKhoan, 'A');
  assert.equal(result.ThongTinDangNhap, undefined);
  assert.equal(result.PhienDangNhap, undefined);
  assert.throws(() => f.ctx.apiDMG({ action: 'bootstrap', token: 'bad', payload: {} }), /Phiên đăng nhập/);
});
