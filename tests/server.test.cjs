const { test } = require('node:test');
const assert = require('node:assert/strict');
const fixture = require('./server-fixture.cjs');
const actor = { maTaiKhoan: 'A', vaiTro: 'ADMIN', trangThai: 'ACTIVE' };
const request = 'request_1234567890';

test('a partially applied request recovers once and does not duplicate reports', () => {
  const f = fixture();
  const ops = [
    f.ctx.rowOp_('BaoCaoTienDo', { maBaoCao: 'R', maCongViec: 'T' }),
    f.ctx.rowOp_('CongViec', { maCongViec: 'T', tienDo: 50 }),
  ];
  f.failNext('CongViec');
  assert.throws(() => f.ctx.commit_(actor, 'report', request, { tienDo: 50 }, ops, { ok: true }), /Injected/);
  assert.equal(f.ctx.readTable_('BaoCaoTienDo').length, 1);
  f.ctx.recoverPlans_();
  assert.equal(f.ctx.readTable_('BaoCaoTienDo').length, 1);
  assert.equal(f.ctx.readTable_('CongViec')[0].tienDo, 50);
  assert.ok(f.ctx.replay_(actor, 'report', request, { tienDo: 50 }).value.ok);
  assert.throws(() => f.ctx.replay_(actor, 'report', request, { tienDo: 70 }), /dữ liệu khác/);
  assert.throws(
    () => f.ctx.replay_({ ...actor, maTaiKhoan: 'OTHER' }, 'report', request, { tienDo: 50 }),
    /đã được dùng/,
  );
});

test('password derivation matches the published PBKDF2 SHA256 vector', () => {
  const f = fixture();
  assert.equal(
    f.ctx.DmgCrypto.derive('password', 'salt', 1),
    '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b',
  );
});

test('login stores a hashed token and disabled accounts cannot reuse a session', () => {
  const f = fixture();
  f.seed('TaiKhoan', [{ ...actor, tenDangNhap: 'admin', hoTen: 'Admin' }]);
  f.ctx.setCredential_('A', 'MatKhauRatDai!123', false);
  const login = f.ctx.login_({ tenDangNhap: 'admin', matKhau: 'MatKhauRatDai!123' });
  assert.equal(typeof login.token, 'string');
  assert.ok(!JSON.stringify(f.ctx.readTable_('PhienDangNhap')).includes(login.token));
  assert.equal(f.ctx.authenticate_(login.token).maTaiKhoan, 'A');
  f.ctx.putRow_('TaiKhoan', { ...actor, trangThai: 'INACTIVE' });
  assert.throws(() => f.ctx.authenticate_(login.token), /không hoạt động/);
});

test('unknown usernames and wrong passwords return the same generic error', () => {
  const f = fixture();
  f.seed('TaiKhoan', [{ ...actor, tenDangNhap: 'admin' }]);
  f.ctx.setCredential_('A', 'MatKhauRatDai!123', false);
  assert.throws(
    () => f.ctx.login_({ tenDangNhap: 'admin', matKhau: 'sai' }),
    /Thông tin đăng nhập không đúng/,
  );
  assert.throws(
    () => f.ctx.login_({ tenDangNhap: 'khongco', matKhau: 'sai' }),
    /Thông tin đăng nhập không đúng/,
  );
});

test('dependency cycles are rejected', () => {
  const f = fixture();
  assert.throws(
    () =>
      f.ctx.dependenciesValid_('A', ['B'], {
        PhuThuocCongViec: [{ maCongViec: 'B', maCongViecTienQuyet: 'A' }],
      }),
    /vòng lặp/,
  );
});
test('restoration carries rollback registry, audit and request completion into the active copy', () => {
  const f = fixture();
  f.addBook('RESTORED');
  const backup = { maBanSao: 'ROLLBACK', maTepDrive: 'OLD_COPY', tenBanSao: 'Rollback' };
  const ops = [
    f.ctx.rowOp_('BanSaoLuu', backup),
    f.ctx.rowOp_('NhatKyThaoTac', { maNhatKy: 'RESTORE_AUDIT' }),
    { activateWorkbook: 'RESTORED', epoch: 'NEW_EPOCH' },
  ];
  f.ctx.commit_(actor, 'restoreBackup', 'restore_request_1234', {}, ops, { ok: true });
  assert.equal(f.props.get('DATA_SHEET_ID'), 'RESTORED');
  assert.equal(f.ctx.readTable_('BanSaoLuu')[0].maBanSao, 'ROLLBACK');
  assert.equal(f.ctx.readTable_('NhatKyThaoTac')[0].maNhatKy, 'RESTORE_AUDIT');
  assert.equal(f.ctx.readTable_('YeuCauGhi')[0].trangThai, 'DA_XONG');
});
test('global login admission rejects rotating usernames', () => {
  const f = fixture();
  f.props.set('cache_LOGIN_GLOBAL_' + Math.floor(Date.now() / 60000), '20');
  assert.throws(() => f.ctx.login_({ tenDangNhap: 'rotating_unknown', matKhau: 'anything' }), /nhiều lượt/);
  assert.equal(f.ctx.readTable_('PhienDangNhap').length, 0);
});
