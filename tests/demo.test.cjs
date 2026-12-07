const { test } = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./server-fixture.cjs');
const passwords = {
  lead: 'UnitDemoLeadPassword!2026',
  employee: 'UnitDemoEmployeePass!2026',
  viewer: 'UnitDemoViewerPassword!2026',
};

test('demo seed adds scoped test accounts and four tasks to the original file without touching existing rows', () => {
  const f = fixture();
  f.seed('PhongBan', [{ maPhongBan: 'REAL_DEPT', tenPhongBan: 'Phong that', trangThai: 'ACTIVE' }]);
  f.seed('TaiKhoan', [
    {
      maTaiKhoan: 'REAL_ACCOUNT',
      tenDangNhap: 'real.user',
      hoTen: 'Nguoi that',
      trangThai: 'ACTIVE',
      vaiTro: 'ADMIN',
    },
  ]);
  const result = f.ctx.seedDemoDMG_(passwords);
  assert.equal(result.projectId, 'DMG_DEMO_PROJECT_V1');
  assert.equal(f.ctx.readTable_('TaiKhoan').length, 4);
  assert.equal(f.ctx.readTable_('CongViec').length, 4);
  assert.equal(f.ctx.readTable_('TaiKhoan').find((a) => a.maTaiKhoan === 'REAL_ACCOUNT').hoTen, 'Nguoi that');
  const db = f.ctx.database_();
  for (const account of db.TaiKhoan.filter((a) => a.maTaiKhoan.startsWith('DMG_DEMO_'))) {
    assert.notEqual(account.vaiTro, 'ADMIN');
    assert.equal(account.email, '');
  }
  assert.equal(db.TaiKhoan.find((a) => a.maTaiKhoan === 'DMG_DEMO_ACCOUNT_LEAD').matKhau, passwords.lead);
  assert.equal(db.ThongTinDangNhap.length, 0);
  const audit = JSON.stringify(db.NhatKyThaoTac);
  for (const password of Object.values(passwords)) assert.ok(!audit.includes(password));
  const lead = db.TaiKhoan.find((a) => a.tenDangNhap === 'test.truongduan');
  const employee = db.TaiKhoan.find((a) => a.tenDangNhap === 'test.nhanvien');
  const viewer = db.TaiKhoan.find((a) => a.tenDangNhap === 'test.xem');
  const task = db.CongViec.find((t) => t.maCongViec === 'DMG_DEMO_TASK_ACTIVE');
  assert.ok(f.ctx.canEditTask_(lead, task, db));
  assert.ok(f.ctx.canReport_(employee, task, db));
  assert.equal(f.ctx.canReport_(viewer, task, db), false);
  assert.ok(db.CongViec.some((t) => f.ctx.overdue_(t, f.ctx.today_())));
  assert.ok(db.CongViec.some((t) => t.trangThai === 'CHO_XAC_NHAN'));
});

test('rerunning demo seed preserves passwords and task changes instead of resetting demo data', () => {
  const f = fixture();
  f.ctx.seedDemoDMG_(passwords);
  const before = f.ctx.readTable_('TaiKhoan').find((c) => c.maTaiKhoan === 'DMG_DEMO_ACCOUNT_LEAD').matKhau;
  const task = f.ctx.readTable_('CongViec').find((t) => t.maCongViec === 'DMG_DEMO_TASK_ACTIVE');
  f.ctx.putRow_('CongViec', { ...task, tienDo: 70, phienBan: 2 });
  f.ctx.seedDemoDMG_({
    lead: 'OtherPassword!12345',
    employee: 'OtherPassword!12345',
    viewer: 'OtherPassword!12345',
  });
  assert.equal(f.ctx.readTable_('CongViec').length, 4);
  assert.equal(f.ctx.readTable_('CongViec').find((t) => t.maCongViec === task.maCongViec).tienDo, 70);
  assert.equal(
    f.ctx.readTable_('TaiKhoan').find((c) => c.maTaiKhoan === 'DMG_DEMO_ACCOUNT_LEAD').matKhau,
    before,
  );
});

test('demo seed aborts on a username conflict or if the active database is not the original sheet', () => {
  const f = fixture();
  f.seed('TaiKhoan', [{ maTaiKhoan: 'REAL', tenDangNhap: 'test.nhanvien', trangThai: 'ACTIVE' }]);
  assert.throws(() => f.ctx.seedDemoDMG_(passwords), /đã tồn tại/);
  assert.equal(f.ctx.readTable_('DuAn').length, 0);
  f.props.set('DATA_SHEET_ID', 'OTHER_FILE');
  assert.throws(() => f.ctx.seedDemoDMG_(passwords), /file Sheets gốc/);
});
