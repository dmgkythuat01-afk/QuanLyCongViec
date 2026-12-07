const { test } = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./server-fixture.cjs');
const account = {
  maTaiKhoan: 'A',
  tenDangNhap: 'admin',
  hoTen: 'Admin',
  vaiTro: 'ADMIN',
  trangThai: 'ACTIVE',
  matKhau: '123456',
  phienBan: 1,
};

test('migration appends matKhau without changing existing account data and writes work before first login', () => {
  const f = fixture();
  f.seed('TaiKhoan', [account]);
  const sheet = f.sheets.get('TaiKhoan');
  sheet.rows.forEach((r) => r.pop());
  const original = JSON.stringify(sheet.rows);
  f.ctx.ensureAccountPasswordColumn_();
  assert.equal(sheet.rows[0].at(-1), 'matKhau');
  assert.equal(JSON.stringify(sheet.rows.map((r, i) => (i === 0 ? r.slice(0, -1) : r))), original);
  f.ctx.putRow_('TaiKhoan', { ...account, matKhau: '7890' });
  assert.equal(f.ctx.readTable_('TaiKhoan')[0].matKhau, '7890');
});

test('login reads tenDangNhap and matKhau directly from TaiKhoan without credential records', () => {
  const f = fixture();
  f.seed('TaiKhoan', [account]);
  const result = f.ctx.login_({ tenDangNhap: 'admin', matKhau: '123456' });
  assert.ok(result.token);
  assert.equal(result.batBuocDoiMatKhau, false);
  assert.equal(f.ctx.authenticate_(result.token).maTaiKhoan, 'A');
  assert.equal(f.ctx.readTable_('ThongTinDangNhap').length, 0);
});

test('wrong, blank and inactive passwords cannot log in; numeric Sheet passwords work', () => {
  const f = fixture();
  f.seed('TaiKhoan', [{ ...account, matKhau: 123456 }]);
  assert.ok(f.ctx.login_({ tenDangNhap: 'admin', matKhau: '123456' }).token);
  assert.throws(() => f.ctx.login_({ tenDangNhap: 'admin', matKhau: 'wrong' }), /Thông tin đăng nhập/);
  f.ctx.putRow_('TaiKhoan', { ...account, matKhau: '' });
  assert.throws(() => f.ctx.login_({ tenDangNhap: 'admin', matKhau: '' }), /Thông tin đăng nhập/);
  f.ctx.putRow_('TaiKhoan', { ...account, trangThai: 'INACTIVE' });
  assert.throws(() => f.ctx.login_({ tenDangNhap: 'admin', matKhau: '123456' }), /Thông tin đăng nhập/);
});

test('passwords are omitted from account lists and account audit snapshots', () => {
  const f = fixture();
  f.seed('TaiKhoan', [account]);
  const response = f.ctx.bootstrap_(account, {}, '', f.ctx.database_());
  assert.equal(response.taiKhoan[0].matKhau, undefined);
  const op = f.ctx.auditOp_(
    account,
    'SAVE',
    'TaiKhoan',
    account,
    { ...account, matKhau: 'newpass' },
    'test_request',
  );
  assert.ok(!op.row.duLieuTruoc.includes('123456'));
  assert.ok(!op.row.duLieuSau.includes('newpass'));
});

test('change password updates the TaiKhoan cell and keeps credentials table unused', () => {
  const f = fixture();
  f.seed('TaiKhoan', [account]);
  f.ctx.changePassword_(
    { ...account, _sessionId: 'S' },
    { matKhauCu: '123456', matKhauMoi: '654321' },
    'password_change_request',
    f.ctx.database_(),
  );
  assert.equal(f.ctx.readTable_('TaiKhoan')[0].matKhau, '654321');
  assert.equal(f.ctx.readTable_('ThongTinDangNhap').length, 0);
});
