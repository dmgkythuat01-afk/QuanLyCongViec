function requireOwner_() {
  must_(
    Session.getActiveUser().getEmail().toLowerCase() === 'dmg.pcnviengiat@gmail.com',
    'Chỉ chủ dự án được chạy thiết lập từ trình soạn thảo Apps Script.',
  );
}
function credential_(accountId, password, temporary) {
  must_(
    typeof password === 'string' && password.length >= 12 && password.length <= 128,
    'Mật khẩu cần từ 12 đến 128 ký tự.',
  );
  const salt = uid_() + uid_();
  return {
    maTaiKhoan: accountId,
    muoi: salt,
    bamMatKhau: DmgCrypto.derive(password, salt, 600000),
    soVong: 600000,
    batBuocDoiMatKhau: temporary ? 'true' : 'false',
    ngayCapNhat: now_(),
  };
}
function setCredential_(id, password, temporary) {
  const c = credential_(id, password, temporary);
  putRow_('ThongTinDangNhap', c);
  return c;
}
function thietLapQuanTriDMG() {
  requireOwner_();
  initializeSchema_();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    recoverPlans_();
    [
      ['PB_TDH', 'Tự động hóa'],
      ['PB_CK', 'Cơ khí'],
      ['PB_IT', 'IT'],
    ].forEach((d) => {
      if (!readTable_('PhongBan').some((r) => r.maPhongBan === d[0]))
        putRow_('PhongBan', {
          maPhongBan: d[0],
          tenPhongBan: d[1],
          trangThai: 'ACTIVE',
          ngayTao: now_(),
          ngayCapNhat: now_(),
        });
    });
    if (readTable_('TaiKhoan').some((a) => a.vaiTro === 'ADMIN')) {
      console.log('Đã có quản trị viên. Không tạo lại hoặc đổi mật khẩu.');
    } else {
      const id = uid_(),
        password = uid_().replace(/-/g, '').slice(0, 24) + '!a9';
      const account = {
        maTaiKhoan: id,
        tenDangNhap: 'admin',
        email: 'dmg.pcnviengiat@gmail.com',
        hoTen: 'Quản trị DMG',
        maPhongBan: 'PB_TDH',
        vaiTro: 'ADMIN',
        trangThai: 'ACTIVE',
        ngayTao: now_(),
        ngayCapNhat: now_(),
      };
      const c = credential_(id, password, true);
      commit_(
        account,
        'INITIAL_ADMIN',
        uid_(),
        {},
        [
          rowOp_('TaiKhoan', account),
          rowOp_('ThongTinDangNhap', c),
          auditOp_(account, 'INITIAL_ADMIN', 'TaiKhoan', null, account, 'OWNER_SETUP'),
        ],
        { ok: true },
      );
      console.log('Tên đăng nhập: admin');
      console.log('Mật khẩu tạm (đổi ngay ở lần đăng nhập đầu): ' + password);
      console.log('Không chia sẻ nhật ký thực thi này.');
    }
  } finally {
    lock.releaseLock();
  }
  caiDatLichDMG();
  importPreparedSnapshot_();
}
function login_(payload) {
  const username = text_(payload.tenDangNhap, 100, true).toLowerCase();
  must_(
    typeof payload.matKhau === 'string' && payload.matKhau.length <= 128,
    'Thông tin đăng nhập không đúng.',
  );
  const cache = CacheService.getScriptCache(),
    key = 'LOGIN_' + DmgCrypto.digest(username);
  const lock = LockService.getScriptLock();
  let a, c;
  lock.waitLock(30000);
  try {
    const globalKey = 'LOGIN_GLOBAL_' + Math.floor(Date.now() / 60000),
      globalCount = Number(cache.get(globalKey) || 0);
    must_(globalCount < 20, 'Có nhiều lượt đăng nhập. Vui lòng thử lại sau một phút.');
    const attempts = Number(cache.get(key) || 0);
    must_(attempts < 10, 'Đã thử quá nhiều lần. Vui lòng đợi 15 phút.');
    cache.put(globalKey, String(globalCount + 1), 120);
    cache.put(key, String(attempts + 1), 900);
    recoverPlans_();
    a = readTable_('TaiKhoan').find((r) => String(r.tenDangNhap).toLowerCase() === username);
    c = a && readTable_('ThongTinDangNhap').find((r) => r.maTaiKhoan === a.maTaiKhoan);
  } finally {
    lock.releaseLock();
  }
  // PBKDF2 runs outside the shared data lock so logins do not block task updates.
  const actual = DmgCrypto.derive(payload.matKhau, c ? c.muoi : 'DMG_INVALID_ACCOUNT_SALT', 600000);
  if (!active_(a) || !c || !DmgCrypto.equal(actual, c.bamMatKhau)) {
    throw new Error('Thông tin đăng nhập không đúng.');
  }
  lock.waitLock(30000);
  try {
    recoverPlans_();
    const current = readTable_('TaiKhoan').find((r) => r.maTaiKhoan === a.maTaiKhoan);
    const latest = readTable_('ThongTinDangNhap').find((r) => r.maTaiKhoan === a.maTaiKhoan);
    must_(
      active_(current) && latest && latest.bamMatKhau === c.bamMatKhau,
      'Thông tin đăng nhập không đúng.',
    );
    cache.remove(key);
    const token = uid_() + uid_();
    const row = {
      maPhien: uid_(),
      maTaiKhoan: a.maTaiKhoan,
      bamToken: DmgCrypto.digest(token),
      hetHan: new Date(Date.now() + 8 * 3600000).toISOString(),
      theHe: PropertiesService.getScriptProperties().getProperty('SESSION_EPOCH') || '1',
      trangThai: 'ACTIVE',
      ngayTao: now_(),
    };
    putRow_('PhienDangNhap', row);
    return { token: token, hoTen: a.hoTen, batBuocDoiMatKhau: c.batBuocDoiMatKhau === 'true' };
  } finally {
    lock.releaseLock();
  }
}
function authenticate_(token) {
  must_(
    typeof token === 'string' && token.length >= 60 && token.length <= 200,
    'Phiên đăng nhập hết hạn. Hãy đăng nhập lại.',
  );
  const hash = DmgCrypto.digest(token);
  const session = readTable_('PhienDangNhap').find(
    (s) => s.bamToken === hash && s.trangThai === 'ACTIVE' && s.hetHan > now_(),
  );
  must_(
    session &&
      String(session.theHe) === (PropertiesService.getScriptProperties().getProperty('SESSION_EPOCH') || '1'),
    'Phiên đăng nhập hết hạn. Hãy đăng nhập lại.',
  );
  const a = readTable_('TaiKhoan').find((r) => r.maTaiKhoan === session.maTaiKhoan);
  must_(active_(a), 'Tài khoản không hoạt động.');
  const c = readTable_('ThongTinDangNhap').find((r) => r.maTaiKhoan === a.maTaiKhoan);
  must_(!!c, 'Tài khoản chưa có thông tin đăng nhập.');
  return Object.assign({}, a, { _sessionId: session.maPhien, _mustChange: c.batBuocDoiMatKhau === 'true' });
}
function changePassword_(actor, payload, requestId, db) {
  const c = db.ThongTinDangNhap.find((r) => r.maTaiKhoan === actor.maTaiKhoan);
  must_(
    typeof payload.matKhauCu === 'string' && payload.matKhauCu.length <= 128,
    'Mật khẩu hiện tại không đúng.',
  );
  must_(
    DmgCrypto.equal(DmgCrypto.derive(payload.matKhauCu, c.muoi, 600000), c.bamMatKhau),
    'Mật khẩu hiện tại không đúng.',
  );
  must_(payload.matKhauMoi !== payload.matKhauCu, 'Mật khẩu mới phải khác mật khẩu hiện tại.');
  const next = credential_(actor.maTaiKhoan, payload.matKhauMoi, false);
  const ops = [rowOp_('ThongTinDangNhap', next)];
  db.PhienDangNhap.filter(
    (s) => s.maTaiKhoan === actor.maTaiKhoan && s.maPhien !== actor._sessionId && s.trangThai === 'ACTIVE',
  ).forEach((s) => ops.push(rowOp_('PhienDangNhap', Object.assign({}, s, { trangThai: 'REVOKED' }))));
  return commit_(actor, 'changePassword', requestId, payload, ops, { ok: true });
}
