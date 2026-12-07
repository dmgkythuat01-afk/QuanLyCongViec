const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const ctx = vm.createContext({ console, Date, Set, Map });
for (const name of ['Domain.gs', 'Reports.gs', 'Storage.gs']) {
  const file = path.join(__dirname, '../apps-script', name);
  if (fs.existsSync(file)) vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
}
function data() {
  return {
    TaiKhoan: [
      { maTaiKhoan: 'A', vaiTro: 'ADMIN', trangThai: 'ACTIVE', maPhongBan: 'D1' },
      { maTaiKhoan: 'L', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D1' },
      { maTaiKhoan: 'E', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D2' },
      { maTaiKhoan: 'X', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D2' },
      { maTaiKhoan: 'V', vaiTro: 'VIEWER', trangThai: 'ACTIVE', maPhongBan: 'D2' },
      { maTaiKhoan: 'H', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D2' },
      { maTaiKhoan: 'M', vaiTro: 'MANAGER', trangThai: 'ACTIVE', maPhongBan: 'D1' },
    ],
    PhongBan: [
      { maPhongBan: 'D1', trangThai: 'ACTIVE' },
      { maPhongBan: 'D2', trangThai: 'ACTIVE' },
    ],
    DuAn: [
      { maDuAn: 'P', maTruongDuAn: 'L', maPhongBanChuTri: 'D1', trangThai: 'DANG_THUC_HIEN' },
      { maDuAn: 'Q', maTruongDuAn: 'X', maPhongBanChuTri: 'D2', trangThai: 'DANG_THUC_HIEN' },
    ],
    ThanhVienDuAn: ['L', 'E', 'V'].map((id) => ({
      maDuAn: 'P',
      maTaiKhoan: id,
      vaiTroDuAn: 'MEMBER',
      trangThai: 'ACTIVE',
    })),
    ThanhVienPhongBan: [{ maTaiKhoan: 'H', maPhongBan: 'D2', vaiTroPhongBan: 'HEAD', trangThai: 'ACTIVE' }],
    PhongBanDuAn: [{ maDuAn: 'P', maPhongBan: 'D2' }],
    QuyenXem: [],
    NguoiPhoiHop: [],
    HangMuc: [],
    PhuThuocCongViec: [],
    CongViec: [],
    BaoCaoTienDo: [],
    NhatKyThaoTac: [],
  };
}
function task(overrides = {}) {
  return {
    maCongViec: 'T',
    maDuAn: 'P',
    maPhongBanChuTri: 'D1',
    maNguoiPhuTrach: 'L',
    maNguoiDuyet: 'L',
    tenCongViec: 'Lap dat',
    ngayBatDau: '2026-12-01',
    hanHoanThanh: '2026-12-08',
    tienDo: 0,
    trongSo: 1,
    trangThai: 'DANG_THUC_HIEN',
    phienBan: 1,
    ...overrides,
  };
}
function actor(d, id) {
  return d.TaiKhoan.find((a) => a.maTaiKhoan === id);
}

test('employee sees entire assigned project but not an unrelated project', () => {
  const d = data();
  assert.ok(ctx.canSeeTask_(actor(d, 'E'), task(), d));
  assert.equal(ctx.canSeeProject_(actor(d, 'E'), d.DuAn[1], d), false);
});
test('system MANAGER has no implicit access and a department grant does not leak other departments', () => {
  const d = data();
  const a = actor(d, 'M');
  assert.equal(ctx.canSeeTask_(a, task(), d), false);
  d.QuyenXem.push({ maTaiKhoan: 'M', loaiPhamVi: 'PHONG_BAN', maPhamVi: 'D2', trangThai: 'ACTIVE' });
  assert.equal(ctx.canSeeTask_(a, task(), d), false);
  assert.ok(ctx.canSeeTask_(a, task({ maPhongBanChuTri: 'D2' }), d));
});
test('project lead can reassign another department but department head cannot edit another department', () => {
  const d = data();
  assert.ok(ctx.canEditTask_(actor(d, 'L'), task({ maPhongBanChuTri: 'D2' }), d));
  assert.equal(ctx.canEditTask_(actor(d, 'H'), task(), d), false);
  assert.ok(ctx.canEditTask_(actor(d, 'H'), task({ maPhongBanChuTri: 'D2' }), d));
});
test('VIEWER and inactive members cannot submit reports even when forged as collaborators', () => {
  const d = data();
  const t = task({ maNguoiPhuTrach: 'V' });
  assert.equal(ctx.canReport_(actor(d, 'V'), t, d), false);
  const e = actor(d, 'E');
  e.trangThai = 'INACTIVE';
  assert.equal(ctx.canSeeTask_(e, task(), d), false);
});
test('inactive membership revokes report access immediately', () => {
  const d = data();
  const e = actor(d, 'E');
  const t = task({ maNguoiPhuTrach: 'E' });
  assert.ok(ctx.canReport_(e, t, d));
  d.ThanhVienDuAn.find((m) => m.maTaiKhoan === 'E').trangThai = 'INACTIVE';
  assert.equal(ctx.canReport_(e, t, d), false);
});
test('only the designated approver or admin can approve; headship alone is insufficient', () => {
  const d = data();
  assert.equal(ctx.canApprove_(actor(d, 'H'), task({ maPhongBanChuTri: 'D2' }), d), false);
  assert.ok(ctx.canApprove_(actor(d, 'L'), task(), d));
});
test('task validation rejects foreign package, nonmember owner and invalid approver', () => {
  const d = data();
  d.HangMuc.push({ maHangMuc: 'W', maDuAn: 'Q' });
  assert.throws(() => ctx.validateTask_(task({ maHangMuc: 'W' }), d), /Hạng mục/);
  assert.throws(() => ctx.validateTask_(task({ maNguoiPhuTrach: 'X' }), d), /thành viên/);
  assert.throws(() => ctx.validateTask_(task({ maNguoiDuyet: 'E' }), d), /duyệt/);
});
test('invalid dates, progress and zero weight are rejected', () => {
  const d = data();
  for (const change of [
    { ngayBatDau: '2026-02-30' },
    { tienDo: 101 },
    { trongSo: 0 },
    { hanHoanThanh: '2026-11-01' },
  ])
    assert.throws(() => ctx.validateTask_(task(change), d));
});
test('optimistic concurrency rejects a stale version', () => {
  assert.throws(() => ctx.requireVersion_(task({ phienBan: 2 }), 1), /cập nhật/);
});
test('weighted progress ignores cancelled tasks and distinguishes awaiting approval', () => {
  const r = ctx.projectProgress_([
    task({ tienDo: 50, trongSo: 3 }),
    task({ tienDo: 100, trongSo: 1, trangThai: 'CHO_XAC_NHAN' }),
    task({ tienDo: 0, trongSo: 99, trangThai: 'HUY' }),
  ]);
  assert.equal(r.tienDo, 62.5);
  assert.equal(r.choXacNhan, 1);
  assert.equal(r.hoanThanh, 0);
});
test('week boundaries are Monday to Sunday and month covers leap day', () => {
  assert.equal(
    JSON.stringify(ctx.periodRange_('TUAN', '2026-12-06')),
    JSON.stringify({ tuNgay: '2026-11-30', denNgay: '2026-12-06' }),
  );
  assert.equal(ctx.periodRange_('THANG', '2028-02-10').denNgay, '2028-02-29');
});
test('historical tasks use the last event by cutoff, never current progress', () => {
  const d = data();
  d.CongViec = [task({ tienDo: 100, trangThai: 'HOAN_THANH', ngayTao: '2026-12-01T00:00:00Z' })];
  d.NhatKyThaoTac = [
    {
      loaiDoiTuong: 'CongViec',
      maDoiTuong: 'T',
      ngayTao: '2026-12-02T00:00:00Z',
      duLieuSau: JSON.stringify(task({ tienDo: 20 })),
    },
    {
      loaiDoiTuong: 'CongViec',
      maDoiTuong: 'T',
      ngayTao: '2026-12-10T00:00:00Z',
      duLieuSau: JSON.stringify(d.CongViec[0]),
    },
  ];
  assert.equal(ctx.historicalTasks_(d, '2026-12-06')[0].tienDo, 20);
});
test('spreadsheet formula strings are escaped while ordinary text is preserved', () => {
  assert.equal(ctx.safeCell_('=IMPORTXML("x")'), '\'=IMPORTXML("x")');
  assert.equal(ctx.safeCell_('Công việc'), 'Công việc');
});
