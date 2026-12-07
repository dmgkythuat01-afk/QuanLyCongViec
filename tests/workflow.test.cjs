const { test } = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./server-fixture.cjs');
function setup() {
  const f = fixture();
  f.seed('PhongBan', [
    { maPhongBan: 'D', trangThai: 'ACTIVE' },
    { maPhongBan: 'OTHER', trangThai: 'ACTIVE' },
  ]);
  f.seed('TaiKhoan', [
    { maTaiKhoan: 'A', vaiTro: 'ADMIN', trangThai: 'ACTIVE', maPhongBan: 'D' },
    { maTaiKhoan: 'L', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D' },
    { maTaiKhoan: 'E', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D' },
    { maTaiKhoan: 'X', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'OTHER' },
  ]);
  f.seed('DuAn', [{ maDuAn: 'P', maTruongDuAn: 'L', maPhongBanChuTri: 'D', phienBan: 1 }]);
  f.seed('ThanhVienDuAn', [
    { maThanhVienDuAn: 'ME', maDuAn: 'P', maTaiKhoan: 'E', trangThai: 'ACTIVE', vaiTroDuAn: 'MEMBER' },
  ]);
  const task = {
    maCongViec: 'T',
    maDuAn: 'P',
    maPhongBanChuTri: 'D',
    maNguoiPhuTrach: 'E',
    maNguoiDuyet: 'L',
    tenCongViec: 'Cong viec',
    ngayBatDau: '2026-12-01',
    hanHoanThanh: '2026-12-31',
    trangThai: 'DANG_THUC_HIEN',
    tienDo: 10,
    trongSo: 1,
    phienBan: 1,
    ngayTao: '2026-12-01T00:00:00Z',
  };
  f.seed('CongViec', [task]);
  return { ...f, task, actor: (id) => f.ctx.readTable_('TaiKhoan').find((a) => a.maTaiKhoan === id) };
}
test('outsider cannot forge progress on a task; report author comes from session', () => {
  const f = setup();
  const p = {
    maCongViec: 'T',
    phienBan: 1,
    ngayBaoCao: '2026-12-01',
    tienDo: 50,
    ketQua: 'Da lap dat',
    trangThai: 'DANG_THUC_HIEN',
    maNguoiBaoCao: 'X',
  };
  assert.throws(
    () => f.ctx.submitReport_(f.actor('X'), p, 'outside_request_12345', f.ctx.database_()),
    /quyền/,
  );
  f.ctx.submitReport_(f.actor('E'), p, 'employee_request_12345', f.ctx.database_());
  assert.equal(f.ctx.readTable_('BaoCaoTienDo')[0].maNguoiBaoCao, 'E');
  assert.equal(f.ctx.readTable_('CongViec')[0].tienDo, 50);
});
test('employee cannot mark complete without approval and a report retry is idempotent', () => {
  const f = setup();
  const p = {
    maCongViec: 'T',
    phienBan: 1,
    ngayBaoCao: '2026-12-01',
    tienDo: 100,
    ketQua: 'Hoan tat',
    guiHoanThanh: true,
  };
  f.ctx.submitReport_(f.actor('E'), p, 'finish_request_12345', f.ctx.database_());
  assert.equal(f.ctx.readTable_('CongViec')[0].trangThai, 'CHO_XAC_NHAN');
  assert.throws(
    () =>
      f.ctx.reviewTask_(
        f.actor('E'),
        { maCongViec: 'T', phienBan: 2, quyetDinh: 'DUYET', mucDanhGia: 'DAT' },
        'bad_review_12345678',
        f.ctx.database_(),
      ),
    /quyền/,
  );
  f.ctx.reviewTask_(
    f.actor('L'),
    { maCongViec: 'T', phienBan: 2, quyetDinh: 'DUYET', mucDanhGia: 'DAT', nhanXet: 'Dat yeu cau' },
    'good_review_12345678',
    f.ctx.database_(),
  );
  const t = f.ctx.readTable_('CongViec')[0];
  assert.equal(t.trangThai, 'HOAN_THANH');
  assert.equal(t.nguoiXacNhanHoanThanh, 'L');
  assert.ok(t.ngayXacNhanHoanThanh);
});
test('unfinished dependencies prevent submitting completion', () => {
  const f = setup();
  f.seed('CongViec', [{ ...f.task, maCongViec: 'PRE' }]);
  f.seed('PhuThuocCongViec', [
    { maPhuThuoc: 'DEP', maCongViec: 'T', maCongViecTienQuyet: 'PRE', trangThai: 'ACTIVE' },
  ]);
  assert.throws(
    () =>
      f.ctx.submitReport_(
        f.actor('E'),
        {
          maCongViec: 'T',
          phienBan: 1,
          ngayBaoCao: '2026-12-01',
          tienDo: 100,
          ketQua: 'Done',
          guiHoanThanh: true,
        },
        'blocked_request_123',
        f.ctx.database_(),
      ),
    /phụ thuộc/,
  );
});
test('a stale report is rejected before history is appended', () => {
  const f = setup();
  assert.throws(
    () =>
      f.ctx.submitReport_(
        f.actor('E'),
        { maCongViec: 'T', phienBan: 0, ngayBaoCao: '2026-12-01', tienDo: 50, ketQua: 'x' },
        'stale_request_12345',
        f.ctx.database_(),
      ),
    /cập nhật/,
  );
  assert.equal(f.ctx.readTable_('BaoCaoTienDo').length, 0);
});
test('bootstrap exposes no credential or session data to the client', () => {
  const f = setup();
  const b = f.ctx.bootstrap_(f.actor('E'), {}, '', f.ctx.database_());
  assert.ok(b.congViec.length);
  assert.equal(b.ThongTinDangNhap, undefined);
  assert.equal(b.PhienDangNhap, undefined);
  assert.equal(b.cauHinh.length, 0);
});
test('removing a member from another department requires project lead permission', () => {
  const f = setup();
  f.seed('ThanhVienPhongBan', [
    {
      maThanhVienPhongBan: 'H',
      maTaiKhoan: 'E',
      maPhongBan: 'D',
      vaiTroPhongBan: 'HEAD',
      trangThai: 'ACTIVE',
    },
  ]);
  assert.throws(
    () =>
      f.ctx.saveMember_(
        f.actor('E'),
        { maDuAn: 'P', maTaiKhoan: 'X', vaiTroDuAn: 'MEMBER', trangThai: 'ACTIVE' },
        'member_request_12345',
        f.ctx.database_(),
      ),
    /quyền/,
  );
});
test('a forged project ID cannot attach an authorized task review to another project', () => {
  const f = setup();
  f.seed('DuAn', [{ maDuAn: 'Q', maTruongDuAn: 'X' }]);
  assert.throws(
    () =>
      f.ctx.reviewTask_(
        f.actor('L'),
        { maCongViec: 'T', maDuAn: 'Q', mucDanhGia: 'DAT', nhanXet: 'x' },
        'forged_project_review',
        f.ctx.database_(),
      ),
    /không thuộc/,
  );
  assert.equal(f.ctx.readTable_('DanhGia').length, 0);
});
test('replacing a department contact removes the former contact authority', () => {
  const f = setup();
  f.seed('TaiKhoan', [{ ...f.actor('X'), maPhongBan: 'D' }]);
  f.seed('ThanhVienDuAn', [
    {
      maThanhVienDuAn: 'ME',
      maDuAn: 'P',
      maTaiKhoan: 'E',
      vaiTroDuAn: 'DEPARTMENT_LEAD',
      trangThai: 'ACTIVE',
      phienBan: 1,
    },
  ]);
  f.seed('PhongBanDuAn', [
    { maPhongBanDuAn: 'PD', maDuAn: 'P', maPhongBan: 'D', maDauMoi: 'E', trangThai: 'ACTIVE' },
  ]);
  assert.ok(f.ctx.canEditTask_(f.actor('E'), f.task, f.ctx.database_()));
  f.ctx.saveMember_(
    f.actor('L'),
    { maDuAn: 'P', maTaiKhoan: 'X', vaiTroDuAn: 'DEPARTMENT_LEAD', trangThai: 'ACTIVE', phienBanDuAn: 1 },
    'replace_contact_12345',
    f.ctx.database_(),
  );
  const db = f.ctx.database_();
  assert.equal(db.PhongBanDuAn[0].maDauMoi, 'X');
  assert.equal(f.ctx.canEditTask_(f.actor('E'), f.task, db), false);
  assert.ok(f.ctx.canEditTask_(f.actor('X'), f.task, db));
});
test('department head may request a report supplement without acquiring final approval rights', () => {
  const f = setup();
  f.seed('TaiKhoan', [{ maTaiKhoan: 'H', vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE', maPhongBan: 'D' }]);
  f.seed('ThanhVienPhongBan', [
    {
      maThanhVienPhongBan: 'H',
      maTaiKhoan: 'H',
      maPhongBan: 'D',
      vaiTroPhongBan: 'HEAD',
      trangThai: 'ACTIVE',
    },
  ]);
  f.seed('BaoCaoTienDo', [{ maBaoCao: 'R', maCongViec: 'T', maNguoiBaoCao: 'E' }]);
  f.ctx.reviewTask_(
    f.actor('H'),
    {
      maCongViec: 'T',
      maBaoCao: 'R',
      quyetDinh: 'BO_SUNG',
      mucDanhGia: 'CAN_CHU_Y',
      nhanXet: 'Bo sung ket qua',
    },
    'supplement_report_123',
    f.ctx.database_(),
  );
  assert.equal(f.ctx.readTable_('CongViec')[0].trangThai, 'DANG_THUC_HIEN');
  assert.equal(f.ctx.readTable_('ThongBao')[0].maNguoiNhan, 'E');
  assert.equal(f.ctx.canApprove_(f.actor('H'), f.task, f.ctx.database_()), false);
});
