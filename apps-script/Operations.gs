function config_(db, key, fallback) {
  const r = db.CauHinh.find((x) => x.khoa === key);
  return r ? String(r.giaTri) : fallback;
}
function privateFolder_(key, name) {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty(key);
  if (!id) {
    id = DriveApp.createFolder(name).getId();
    props.setProperty(key, id);
  }
  return DriveApp.getFolderById(id);
}
function markRead_(a, p, id, db) {
  const n = find_(db, 'ThongBao', p.maThongBao);
  must_(n && n.maNguoiNhan === a.maTaiKhoan);
  const next = Object.assign({}, n, { ngayDoc: n.ngayDoc || now_() });
  return commit_(a, 'markRead', id, p, [rowOp_('ThongBao', next)], { ok: true });
}
function saveSettings_(a, p, id, db) {
  admin_(a);
  const allowed = ['gioNhac', 'batNhacEmail'];
  const ops = [];
  Object.keys(p.giaTri || {}).forEach((k) => {
    must_(allowed.includes(k), 'Không được sửa cấu hình này.');
    const old = db.CauHinh.find((r) => r.khoa === k);
    must_(
      String(p.giaTriTruoc && p.giaTriTruoc[k]) === String(old ? old.giaTri : ''),
      'Cấu hình đã thay đổi. Hãy tải lại.',
    );
    const value = String(p.giaTri[k]);
    if (k === 'gioNhac')
      must_(
        /^([01]\d|2[0-3]):[0-5]\d,([01]\d|2[0-3]):[0-5]\d$/.test(value),
        'Nhập hai giờ dạng 09:00,14:00.',
      );
    else must_(['true', 'false'].includes(value), 'Cấu hình không hợp lệ.');
    const n = { khoa: k, giaTri: value, nguoiCapNhat: a.maTaiKhoan, ngayCapNhat: now_() };
    ops.push(rowOp_('CauHinh', n), auditOp_(a, 'CONFIG', 'CauHinh', old, n, id));
  });
  return commit_(a, 'saveSettings', id, p, ops, { ok: true });
}
function uploadAttachment_(a, p, id, db) {
  const t = find_(db, 'CongViec', p.maCongViec);
  must_(canReport_(a, t, db) || canEditTask_(a, t, db));
  must_(
    typeof p.base64 === 'string' && p.base64.length < 7000000 && /^[A-Za-z0-9+/]*={0,2}$/.test(p.base64),
    'Tệp không hợp lệ hoặc quá 5 MB.',
  );
  const bytes = Utilities.base64Decode(p.base64);
  must_(bytes.length > 0 && bytes.length <= 5 * 1024 * 1024, 'Tệp phải từ 1 byte đến 5 MB.');
  if (p.maBaoCao)
    must_(
      db.BaoCaoTienDo.some((r) => r.maBaoCao === p.maBaoCao && r.maCongViec === t.maCongViec),
      'Báo cáo không thuộc công việc.',
    );
  const name = text_(p.tenTep, 180, true).replace(/[\\/\x00-\x1f]/g, '_');
  const folder = privateFolder_('ATTACHMENTS_FOLDER', 'DMG_TepDinhKem');
  const uniqueName = id + '_' + name;
  const existing = folder.getFilesByName(uniqueName);
  const file = existing.hasNext()
    ? existing.next()
    : folder.createFile(Utilities.newBlob(bytes, 'application/octet-stream', uniqueName));
  const row = {
    maTepDinhKem: uid_(),
    maDuAn: t.maDuAn,
    maCongViec: t.maCongViec,
    maBaoCao: p.maBaoCao || '',
    maTepDrive: file.getId(),
    tenTep: name,
    nguoiTaiLen: a.maTaiKhoan,
    ngayTao: now_(),
  };
  // Khong luu noi dung base64 trong yeu cau ghi; fingerprint duoc bam tu payload.
  return commit_(
    a,
    'uploadAttachment',
    id,
    p,
    [rowOp_('TepDinhKem', row), auditOp_(a, 'UPLOAD', 'TepDinhKem', null, row, id)],
    { ok: true },
  );
}
function downloadAttachment_(a, p, id, db) {
  const attachment = find_(db, 'TepDinhKem', p.maTepDinhKem);
  must_(attachment && canSeeTask_(a, find_(db, 'CongViec', attachment.maCongViec), db));
  const blob = DriveApp.getFileById(attachment.maTepDrive).getBlob();
  must_(blob.getBytes().length <= 5 * 1024 * 1024, 'Tệp quá lớn.');
  return {
    tenTep: attachment.tenTep,
    mimeType: 'application/octet-stream',
    base64: Utilities.base64Encode(blob.getBytes()),
  };
}
function notificationAllowed_(recipient, n, db) {
  return (
    active_(recipient) &&
    (n.maCongViec
      ? canSeeTask_(
          recipient,
          (db.CongViec || []).find((t) => t.maCongViec === n.maCongViec),
          db,
        )
      : n.maDuAn
        ? canSeeProject_(recipient, project_(db, n.maDuAn), db)
        : recipient.vaiTro === 'ADMIN')
  );
}
function caiDatLichDMG() {
  requireOwner_();
  const handlers = ['jobThongBaoDMG_', 'jobSaoLuuDMG_'];
  ScriptApp.getProjectTriggers()
    .filter((t) => handlers.includes(t.getHandlerFunction()))
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('jobThongBaoDMG_').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('jobSaoLuuDMG_')
    .timeBased()
    .atHour(2)
    .everyDays(1)
    .inTimezone('Asia/Ho_Chi_Minh')
    .create();
  console.log('Đã cài nhắc email và sao lưu. Giờ nhắc thực tế có thể lệch theo trigger Google.');
}
function jobThongBaoDMG_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    recoverPlans_();
    let db = database_();
    if (config_(db, 'batNhacEmail', 'true') !== 'true') return;
    const clock = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'HH:mm');
    const minute = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
    const slots = config_(db, 'gioNhac', '09:00,14:00')
      .split(',')
      .filter((s) => {
        const m = Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
        return minute >= m && minute < m + 60;
      });
    const date = today_();
    db.CongViec.filter((t) => !['HOAN_THANH', 'HUY'].includes(t.trangThai) && t.ngayBatDau <= date).forEach(
      (t) => {
        const recipient = t.trangThai === 'CHO_XAC_NHAN' ? t.maNguoiDuyet : t.maNguoiPhuTrach;
        slots.forEach((slot) => {
          const key = 'REMINDER:' + date + ':' + slot + ':' + t.maCongViec + ':' + recipient;
          if (db.ThongBao.some((n) => n.khoaChongTrung === key)) return;
          const op = notificationOp_(
            recipient,
            'NHAC_HANG_NGAY',
            t,
            (overdue_(t, date) ? 'Quá hạn — ' : 'Nhắc cập nhật — ') +
              t.tenCongViec +
              '; hạn ' +
              t.hanHoanThanh,
            key,
          );
          putRow_(op.table, op.row);
          db.ThongBao.push(op.row);
        });
      },
    );
    db.ThongBao.filter(
      (n) =>
        !n.ngayGuiEmail &&
        !['SENT', 'UNCERTAIN', 'SUPPRESSED'].includes(n.trangThaiEmail) &&
        Number(n.soLanGui || 0) < 3,
    )
      .slice(0, 30)
      .forEach((n) => {
        const recipient = db.TaiKhoan.find((a) => a.maTaiKhoan === n.maNguoiNhan);
        if (!notificationAllowed_(recipient, n, db) || !recipient.email) {
          n.trangThaiEmail = 'SUPPRESSED';
          putRow_('ThongBao', n);
          return;
        }
        if (n.trangThaiEmail === 'SENDING') {
          n.trangThaiEmail = 'UNCERTAIN';
          putRow_('ThongBao', n);
          return;
        }
        if (MailApp.getRemainingDailyQuota() < 1) return;
        n.trangThaiEmail = 'SENDING';
        n.soLanGui = Number(n.soLanGui || 0) + 1;
        n.lanThuCuoi = now_();
        putRow_('ThongBao', n);
        SpreadsheetApp.flush();
        try {
          MailApp.sendEmail({
            to: recipient.email,
            subject: 'DMG · Thông báo công việc',
            body: n.noiDung + '\n\nMở ứng dụng DMG để cập nhật tiến độ và xem chi tiết.',
          });
          n.ngayGuiEmail = now_();
          n.trangThaiEmail = 'SENT';
          putRow_('ThongBao', n);
        } catch (e) {
          n.trangThaiEmail = 'UNCERTAIN';
          putRow_('ThongBao', n);
        }
      });
  } finally {
    lock.releaseLock();
  }
}
function makeBackup_(a, key) {
  const folder = privateFolder_('BACKUP_FOLDER', 'DMG_SaoLuu');
  const name = 'DMG_' + key;
  const files = folder.getFilesByName(name);
  const file = files.hasNext() ? files.next() : DriveApp.getFileById(sheetId_()).makeCopy(name, folder);
  return {
    maBanSao: key,
    maTepDrive: file.getId(),
    tenBanSao: name,
    nguoiTao: a.maTaiKhoan,
    ngayTao: now_(),
  };
}
function backupAction_(a, p, id, db) {
  admin_(a);
  const backup = makeBackup_(a, id);
  return commit_(
    a,
    'backup',
    id,
    p,
    [rowOp_('BanSaoLuu', backup), auditOp_(a, 'BACKUP', 'BanSaoLuu', null, backup, id)],
    { ok: true, id: backup.maBanSao },
  );
}
function listBackups_(a, p, id, db) {
  admin_(a);
  return db.BanSaoLuu;
}
function jobSaoLuuDMG_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    recoverPlans_();
    const db = database_();
    const a = db.TaiKhoan.find((a) => a.vaiTro === 'ADMIN' && active_(a));
    if (!a) return;
    const id = 'backup_daily_' + today_();
    if (db.BanSaoLuu.some((b) => b.maBanSao === id)) return;
    const b = makeBackup_(a, id);
    putRow_('BanSaoLuu', b);
  } finally {
    lock.releaseLock();
  }
}
function restoreBackup_(a, p, id, db) {
  admin_(a);
  must_(p.xacNhan === 'KHOI PHUC', 'Cần nhập KHOI PHUC để xác nhận.');
  const backup = find_(db, 'BanSaoLuu', p.maBanSao);
  must_(!!backup, 'Bản sao không tồn tại trong danh sách.');
  const folder = privateFolder_('BACKUP_FOLDER', 'DMG_SaoLuu');
  const source = DriveApp.getFileById(backup.maTepDrive);
  const parents = source.getParents();
  let inFolder = false;
  while (parents.hasNext()) if (parents.next().getId() === folder.getId()) inFolder = true;
  must_(inFolder, 'Bản sao không thuộc thư mục sao lưu DMG.');
  const original = makeBackup_(a, 'before_restore_' + id);
  const name = 'DMG_Restored_' + id;
  const existing = folder.getFilesByName(name);
  const copy = existing.hasNext() ? existing.next() : source.makeCopy(name, folder);
  const restored = SpreadsheetApp.openById(copy.getId());
  Object.keys(schemaDMG_()).forEach((table) => {
    const sheet = restored.getSheetByName(table);
    must_(!!sheet, 'Bản sao thiếu bảng ' + table);
    const expected = schemaDMG_()[table].split(',');
    const headers = sheet.getRange(1, 1, 1, expected.length).getValues()[0];
    must_(
      expected.every((h, i) => headers[i] === h),
      'Bản sao không tương thích cấu trúc ' + table,
    );
  });
  putRow_('TaiKhoan', find_(db, 'TaiKhoan', a.maTaiKhoan), restored);
  putRow_('ThongTinDangNhap', find_(db, 'ThongTinDangNhap', a.maTaiKhoan), restored);
  return commit_(
    a,
    'restoreBackup',
    id,
    p,
    [
      rowOp_('BanSaoLuu', backup),
      rowOp_('BanSaoLuu', original),
      auditOp_(a, 'RESTORE', 'BanSaoLuu', backup, original, id),
      { activateWorkbook: copy.getId(), epoch: uid_() },
    ],
    { ok: true, dangNhapLai: true },
  );
}
