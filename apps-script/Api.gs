function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('DMG · Quản lý công việc')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function apiDMG(request) {
  must_(
    request && typeof request === 'object' && typeof request.action === 'string',
    'Yêu cầu không hợp lệ.',
  );
  if (request.action === 'login') return login_(request.payload || {});
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    recoverPlans_();
    const actor = authenticate_(request.token);
    const p = request.payload || {};
    if (request.action === 'logout') {
      const s = readTable_('PhienDangNhap').find((r) => r.maPhien === actor._sessionId);
      s.trangThai = 'REVOKED';
      putRow_('PhienDangNhap', s);
      return { ok: true };
    }
    must_(
      !actor._mustChange || ['bootstrap', 'changePassword'].includes(request.action),
      'Bạn cần đổi mật khẩu tạm trước khi sử dụng.',
    );
    const db = database_();
    const handlers = {
      bootstrap: bootstrap_,
      changePassword: changePassword_,
      saveDepartment: saveDepartment_,
      saveAccount: saveAccount_,
      saveProject: saveProject_,
      saveMember: saveMember_,
      savePackage: savePackage_,
      saveTask: saveTask_,
      report: submitReport_,
      review: reviewTask_,
      periodReport: periodReport_,
      exportReport: exportReport_,
      uploadAttachment: uploadAttachment_,
      downloadAttachment: downloadAttachment_,
      legacyPreview: legacyPreview_,
      legacyImport: legacyImport_,
      backup: backupAction_,
      listBackups: listBackups_,
      restoreBackup: restoreBackup_,
      saveSettings: saveSettings_,
      markRead: markRead_,
      saveGrant: saveGrant_,
    };
    must_(Object.prototype.hasOwnProperty.call(handlers, request.action), 'Thao tác không được hỗ trợ.');
    const reads = [
      'bootstrap',
      'periodReport',
      'downloadAttachment',
      'legacyPreview',
      'listBackups',
      'exportReport',
    ];
    if (!reads.includes(request.action)) {
      const previous = replay_(actor, request.action, request.requestId, p);
      if (previous) return previous.value;
    }
    return handlers[request.action](actor, p, request.requestId, db);
  } finally {
    lock.releaseLock();
  }
}
function bootstrap_(actor, payload, requestId, db) {
  const profile = {
    maTaiKhoan: actor.maTaiKhoan,
    hoTen: actor.hoTen,
    vaiTro: actor.vaiTro,
    maPhongBan: actor.maPhongBan,
    batBuocDoiMatKhau: actor._mustChange,
  };
  if (actor._mustChange) return { profile: profile };
  const tasks = db.CongViec.filter((t) => canSeeTask_(actor, t, db));
  const taskIds = new Set(tasks.map((t) => t.maCongViec));
  const projects = db.DuAn.filter((p) => canSeeProject_(actor, p, db)).map((p) =>
    Object.assign({}, p, {
      thongKe: projectProgress_(
        tasks.filter((t) => t.maDuAn === p.maDuAn),
        db.HangMuc,
      ),
      coTheSua: canEditProject_(actor, p, db),
    }),
  );
  const pids = new Set(projects.map((p) => p.maDuAn));
  const globalDirectory = actor.vaiTro === 'ADMIN' || projects.some((p) => isLead_(actor, p, db));
  const people = new Set([actor.maTaiKhoan]);
  db.ThanhVienDuAn.filter((m) => pids.has(m.maDuAn)).forEach((m) => people.add(m.maTaiKhoan));
  tasks.forEach((t) => {
    people.add(t.maNguoiPhuTrach);
    people.add(t.maNguoiDuyet);
  });
  db.TaiKhoan.filter((a) => isHead_(actor, a.maPhongBan, db)).forEach((a) => people.add(a.maTaiKhoan));
  const accounts = db.TaiKhoan.filter((a) => globalDirectory || people.has(a.maTaiKhoan)).map(publicAccount_);
  const accountIds = new Set(accounts.map((a) => a.maTaiKhoan));
  return {
    profile: profile,
    homNay: today_(),
    tepDuLieu:
      actor.vaiTro === 'ADMIN' ? 'https://docs.google.com/spreadsheets/d/' + sheetId_() + '/edit' : '',
    duAn: projects,
    congViec: tasks.map((t) =>
      Object.assign({}, t, {
        coTheSua: canEditTask_(actor, t, db),
        coTheBaoCao: canReport_(actor, t, db),
        coTheDuyet: canApprove_(actor, t, db),
        coTheNhanXet: canEditTask_(actor, t, db) || canApprove_(actor, t, db),
      }),
    ),
    taiKhoan: accounts,
    phongBan: db.PhongBan,
    thanhVienPhongBan: db.ThanhVienPhongBan.filter((m) => accountIds.has(m.maTaiKhoan)),
    thanhVienDuAn: db.ThanhVienDuAn.filter((m) => pids.has(m.maDuAn)),
    phongBanDuAn: db.PhongBanDuAn.filter((m) => pids.has(m.maDuAn)),
    hangMuc: db.HangMuc.filter((w) => pids.has(w.maDuAn)),
    nguoiPhoiHop: db.NguoiPhoiHop.filter((c) => taskIds.has(c.maCongViec) && c.trangThai !== 'INACTIVE'),
    phuThuoc: db.PhuThuocCongViec.filter(
      (d) => taskIds.has(d.maCongViec) && taskIds.has(d.maCongViecTienQuyet) && d.trangThai !== 'INACTIVE',
    ),
    baoCao: db.BaoCaoTienDo.filter((r) => taskIds.has(r.maCongViec)),
    danhGia: db.DanhGia.filter((r) => (r.maCongViec ? taskIds.has(r.maCongViec) : pids.has(r.maDuAn))),
    tep: db.TepDinhKem.filter((r) => taskIds.has(r.maCongViec)),
    thongBao: db.ThongBao.filter(
      (n) => n.maNguoiNhan === actor.maTaiKhoan && (!n.maCongViec || taskIds.has(n.maCongViec)),
    ),
    nhatKy: db.NhatKyThaoTac.filter(
      (n) =>
        actor.vaiTro === 'ADMIN' ||
        (n.loaiDoiTuong === 'CongViec' && taskIds.has(n.maDoiTuong)) ||
        (n.loaiDoiTuong === 'DuAn' && pids.has(n.maDoiTuong)),
    ).slice(-500),
    cauHinh: actor.vaiTro === 'ADMIN' ? db.CauHinh : [],
    quyenXem: actor.vaiTro === 'ADMIN' ? db.QuyenXem : [],
    canDoiChieu:
      actor.vaiTro === 'ADMIN'
        ? db.AnhXaDuLieuCu.filter((m) => m.loaiDoiTuong === 'CongViec' && m.trangThai === 'CAN_DOI_CHIEU')
        : [],
  };
}
