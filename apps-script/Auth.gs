function requireOwner_() {
  must_(
    Session.getActiveUser().getEmail().toLowerCase() === 'dmg.pcnviengiat@gmail.com',
    'Chỉ chủ dự án được chạy thiết lập từ trình soạn thảo Apps Script.',
  );
}
function ensureAccountPasswordColumn_(targetBook) {
  const sheet = (targetBook || book_()).getSheetByName('TaiKhoan');
  must_(sheet, 'Chưa có tab TaiKhoan.');
  const count = sheet.getLastColumn();
  must_(count > 0, 'Tab TaiKhoan chưa có tiêu đề.');
  const headers = sheet.getRange(1, 1, 1, count).getValues()[0];
  let col = headers.indexOf('matKhau') + 1;
  if (!col) {
    col = count + 1;
    if (sheet.getMaxColumns() < col) sheet.insertColumnsAfter(count, 1);
    sheet
      .getRange(1, col, 1, 1)
      .setValues([['matKhau']])
      .setBackground('#153b50')
      .setFontColor('#ffffff')
      .setFontWeight('bold');
  }
  sheet.getRange(1, col, sheet.getMaxRows(), 1).setNumberFormat('@');
}
function ensureLoginSchema_() {
  const props = PropertiesService.getScriptProperties(),
    key = 'PLAIN_LOGIN_SCHEMA_' + sheetId_();
  if (props.getProperty(key) !== '1') {
    const book = book_();
    Object.keys(schemaDMG_()).forEach((name) => {
      const expected = schemaDMG_()[name].split(',');
      let sheet = book.getSheetByName(name);
      if (!sheet) sheet = book.insertSheet(name);
      const width = sheet.getLastColumn();
      if (!width) {
        if (sheet.getMaxColumns() < expected.length)
          sheet.insertColumnsAfter(sheet.getMaxColumns(), expected.length - sheet.getMaxColumns());
        sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
        return;
      }
      const headers = sheet.getRange(1, 1, 1, width).getValues()[0];
      if (name === 'TaiKhoan') return;
      if (headers.length < expected.length && headers.every((h, i) => h === expected[i])) {
        if (sheet.getMaxColumns() < expected.length)
          sheet.insertColumnsAfter(sheet.getMaxColumns(), expected.length - sheet.getMaxColumns());
        sheet.getRange(1, width + 1, 1, expected.length - width).setValues([expected.slice(width)]);
      }
    });
    props.setProperty(key, '1');
  }
  ensureAccountPasswordColumn_();
}
function passwordValue_(value) {
  must_(
    typeof value === 'string' && value.length > 0 && value.length <= 128,
    'Vui lòng nhập mật khẩu (tối đa 128 ký tự).',
  );
  return value;
}
function publicAccount_(account) {
  const out = Object.assign({}, account);
  delete out.matKhau;
  return out;
}
function setCredential_(id, password) {
  ensureAccountPasswordColumn_();
  const account = readTable_('TaiKhoan').find((a) => a.maTaiKhoan === id);
  must_(account, 'Tài khoản không tồn tại.');
  const next = Object.assign({}, account, {
    matKhau: passwordValue_(password),
    ngayCapNhat: now_(),
    phienBan: Number(account.phienBan || 1) + 1,
  });
  putRow_('TaiKhoan', next);
  return next;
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
      account.matKhau = password;
      commit_(
        account,
        'INITIAL_ADMIN',
        uid_(),
        {},
        [
          rowOp_('TaiKhoan', account),
          auditOp_(account, 'INITIAL_ADMIN', 'TaiKhoan', null, account, 'OWNER_SETUP'),
        ],
        { ok: true },
      );
      console.log('Tên đăng nhập: admin');
      console.log('Mật khẩu admin (cột matKhau trong TaiKhoan): ' + password);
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
    typeof payload.matKhau === 'string' && payload.matKhau.length > 0 && payload.matKhau.length <= 128,
    'Thông tin đăng nhập không đúng.',
  );
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const cache = CacheService.getScriptCache(),
      key = 'LOGIN_' + DmgCrypto.digest(username);
    const globalKey = 'LOGIN_GLOBAL_' + Math.floor(Date.now() / 60000),
      globalCount = Number(cache.get(globalKey) || 0);
    must_(globalCount < 20, 'Có nhiều lượt đăng nhập. Vui lòng thử lại sau một phút.');
    const attempts = Number(cache.get(key) || 0);
    must_(attempts < 10, 'Đã thử quá nhiều lần. Vui lòng đợi 15 phút.');
    cache.put(globalKey, String(globalCount + 1), 120);
    cache.put(key, String(attempts + 1), 900);
    ensureLoginSchema_();
    recoverPlans_();
    const account = readTable_('TaiKhoan').find(
      (a) => String(a.tenDangNhap).trim().toLowerCase() === username,
    );
    must_(
      active_(account) &&
        account.matKhau !== '' &&
        account.matKhau != null &&
        DmgCrypto.equal(String(account.matKhau), payload.matKhau),
      'Thông tin đăng nhập không đúng.',
    );
    cache.remove(key);
    const token = uid_() + uid_();
    putRow_('PhienDangNhap', {
      maPhien: uid_(),
      maTaiKhoan: account.maTaiKhoan,
      bamToken: DmgCrypto.digest(token),
      hetHan: new Date(Date.now() + 8 * 3600000).toISOString(),
      theHe: PropertiesService.getScriptProperties().getProperty('SESSION_EPOCH') || '1',
      trangThai: 'ACTIVE',
      ngayTao: now_(),
    });
    return { token: token, hoTen: account.hoTen, batBuocDoiMatKhau: false };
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
  return Object.assign({}, a, { _sessionId: session.maPhien, _mustChange: false });
}
function changePassword_(actor, payload, requestId, db) {
  const account = db.TaiKhoan.find((a) => a.maTaiKhoan === actor.maTaiKhoan);
  must_(account, 'Tài khoản không tồn tại.');
  must_(
    typeof payload.matKhauCu === 'string' && DmgCrypto.equal(String(account.matKhau), payload.matKhauCu),
    'Mật khẩu hiện tại không đúng.',
  );
  const password = passwordValue_(payload.matKhauMoi);
  must_(password !== payload.matKhauCu, 'Mật khẩu mới phải khác mật khẩu hiện tại.');
  const next = Object.assign({}, account, {
    matKhau: password,
    ngayCapNhat: now_(),
    phienBan: Number(account.phienBan || 1) + 1,
  });
  const ops = [
    rowOp_('TaiKhoan', next),
    auditOp_(actor, 'PASSWORD_CHANGE', 'TaiKhoan', account, next, requestId),
  ];
  db.PhienDangNhap.filter(
    (s) => s.maTaiKhoan === actor.maTaiKhoan && s.maPhien !== actor._sessionId && s.trangThai === 'ACTIVE',
  ).forEach((s) => ops.push(rowOp_('PhienDangNhap', Object.assign({}, s, { trangThai: 'REVOKED' }))));
  return commit_(actor, 'changePassword', requestId, payload, ops, { ok: true });
}
