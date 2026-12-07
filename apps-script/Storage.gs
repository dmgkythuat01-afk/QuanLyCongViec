function now_() {
  return new Date().toISOString();
}
function today_() {
  return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}
function uid_() {
  return Utilities.getUuid();
}
function sheetId_() {
  return (
    PropertiesService.getScriptProperties().getProperty('DATA_SHEET_ID') ||
    '1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0'
  );
}
var DMG_BOOK_CACHE_;
function book_() {
  const id = sheetId_();
  if (!DMG_BOOK_CACHE_ || DMG_BOOK_CACHE_.id !== id)
    DMG_BOOK_CACHE_ = { id: id, book: SpreadsheetApp.openById(id) };
  return DMG_BOOK_CACHE_.book;
}
function safeCell_(v) {
  return typeof v === 'string' && /^\s*[=+@-]/.test(v) ? "'" + v : v == null ? '' : v;
}
function readTable_(name) {
  const sheet = book_().getSheetByName(name);
  must_(!!sheet, 'Thiếu bảng ' + name + '. Quản trị viên cần chạy thiết lập.');
  const rows = sheet.getDataRange().getValues();
  const header = rows.shift();
  return rows
    .filter((row) => row[0] !== '')
    .map((row) =>
      Object.fromEntries(header.map((h, i) => [h, row[i] instanceof Date ? row[i].toISOString() : row[i]])),
    );
}
function database_() {
  const db = {};
  Object.keys(schemaDMG_()).forEach((n) => (db[n] = readTable_(n)));
  return db;
}
function putRow_(name, value, targetBook) {
  if (name === 'TaiKhoan' && Object.prototype.hasOwnProperty.call(value, 'matKhau'))
    ensureAccountPasswordColumn_(targetBook);
  const sheet = (targetBook || book_()).getSheetByName(name);
  const headers =
    name === 'TaiKhoan'
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
      : schemaDMG_()[name].split(',');
  const id = value[headers[0]];
  must_(!!id, 'Thiếu mã định danh.');
  const values = sheet.getDataRange().getValues();
  const index = values.findIndex((r, i) => i > 0 && String(r[0]) === String(id));
  sheet
    .getRange(index < 0 ? Math.max(sheet.getLastRow() + 1, 2) : index + 1, 1, 1, headers.length)
    .setValues([
      headers.map((h, i) =>
        safeCell_(
          name === 'TaiKhoan' &&
            h === 'matKhau' &&
            !Object.prototype.hasOwnProperty.call(value, h) &&
            index >= 0
            ? values[index][i]
            : value[h],
        ),
      ),
    ]);
}
function rowOp_(table, row) {
  return { table: table, row: row };
}
function auditOp_(actor, action, table, before, after, requestId, timestamp) {
  const safeBefore = table === 'TaiKhoan' && before ? publicAccount_(before) : before;
  const safeAfter = table === 'TaiKhoan' ? publicAccount_(after) : after;
  return rowOp_('NhatKyThaoTac', {
    maNhatKy: uid_(),
    maNguoiThucHien: actor.maTaiKhoan,
    hanhDong: action,
    loaiDoiTuong: table,
    maDoiTuong: after[schemaDMG_()[table].split(',')[0]],
    duLieuTruoc: JSON.stringify(safeBefore || null),
    duLieuSau: JSON.stringify(safeAfter),
    ngayTao: timestamp || now_(),
    maYeuCau: requestId,
  });
}
function applyPlan_(entry) {
  const plan = JSON.parse(entry.duLieuDuKien);
  try {
    plan.ops.forEach((op) => {
      if (op.activateWorkbook) {
        const restored = SpreadsheetApp.openById(op.activateWorkbook);
        plan.ops.filter((o) => !o.activateWorkbook).forEach((o) => putRow_(o.table, o.row, restored));
        putRow_('YeuCauGhi', entry, restored);
        PropertiesService.getScriptProperties().setProperties({
          DATA_SHEET_ID: op.activateWorkbook,
          SESSION_EPOCH: op.epoch,
        });
      } else putRow_(op.table, op.row);
    });
    SpreadsheetApp.flush();
    entry.trangThai = 'DA_XONG';
    entry.loi = '';
    entry.ngayCapNhat = now_();
    putRow_('YeuCauGhi', entry);
    SpreadsheetApp.flush();
    return plan.result;
  } catch (e) {
    entry.trangThai = 'CAN_PHUC_HOI';
    entry.loi = String(e.message).slice(0, 1000);
    putRow_('YeuCauGhi', entry);
    throw e;
  }
}
function recoverPlans_() {
  const pending = readTable_('YeuCauGhi').filter((r) => r.trangThai !== 'DA_XONG');
  must_(pending.length <= 20, 'Có nhiều yêu cầu cần phục hồi. Liên hệ quản trị viên.');
  pending.forEach(applyPlan_);
}
function requestFingerprint_(action, payload) {
  return DmgCrypto.digest(JSON.stringify({ action: action, payload: payload }));
}
function replay_(actor, action, id, payload) {
  must_(typeof id === 'string' && /^[A-Za-z0-9_-]{16,100}$/.test(id), 'Mã yêu cầu không hợp lệ.');
  const old = readTable_('YeuCauGhi').find((r) => r.maYeuCau === id);
  if (!old) return null;
  must_(old.maNguoiThucHien === actor.maTaiKhoan && old.hanhDong === action, 'Mã yêu cầu đã được dùng.');
  const plan = JSON.parse(old.duLieuDuKien);
  must_(plan.fingerprint === requestFingerprint_(action, payload), 'Yêu cầu gửi lại có dữ liệu khác.');
  return { value: old.trangThai === 'DA_XONG' ? plan.result : applyPlan_(old) };
}
function commit_(actor, action, id, payload, ops, result) {
  const previous = replay_(actor, action, id, payload);
  if (previous) return previous.value;
  const unique = new Map();
  ops.forEach((op, i) =>
    unique.set(op.table ? op.table + ':' + op.row[schemaDMG_()[op.table].split(',')[0]] : 'SPECIAL:' + i, op),
  );
  ops = Array.from(unique.values());
  const relations = [
    'ThanhVienPhongBan',
    'ThanhVienDuAn',
    'PhongBanDuAn',
    'NguoiPhoiHop',
    'PhuThuocCongViec',
  ];
  const oldTables = {};
  const audits = [];
  ops
    .filter((op) => relations.includes(op.table))
    .forEach((op) => {
      const key = schemaDMG_()[op.table].split(',')[0];
      if (!oldTables[op.table]) oldTables[op.table] = readTable_(op.table);
      const old = oldTables[op.table].find((r) => r[key] === op.row[key]);
      if (JSON.stringify(old || null) !== JSON.stringify(op.row))
        audits.push(auditOp_(actor, 'RELATION', op.table, old, op.row, id));
    });
  const activation = ops.filter((op) => op.activateWorkbook);
  ops = ops.filter((op) => !op.activateWorkbook).concat(audits, activation);
  const plan = {
    fingerprint: requestFingerprint_(action, payload),
    ops: ops,
    result: result || { ok: true },
  };
  const serialized = JSON.stringify(plan);
  must_(serialized.length < 45000, 'Yêu cầu quá lớn. Hãy chia thành các lần lưu nhỏ hơn.');
  const entry = {
    maYeuCau: id,
    maNguoiThucHien: actor.maTaiKhoan,
    hanhDong: action,
    trangThai: 'DANG_GHI',
    duLieuDuKien: serialized,
    ketQua: '',
    loi: '',
    ngayTao: now_(),
    ngayCapNhat: now_(),
  };
  putRow_('YeuCauGhi', entry);
  SpreadsheetApp.flush();
  return applyPlan_(entry);
}
