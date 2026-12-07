function must_(condition, message) {
  if (!condition) throw new Error(message || 'Bạn không có quyền thực hiện thao tác này.');
}
function active_(a) {
  return !!a && a.trangThai === 'ACTIVE';
}
function find_(db, table, id) {
  const key = schemaDMG_()[table].split(',')[0];
  return (db[table] || []).find((r) => r[key] === id);
}
function project_(db, id) {
  return (db.DuAn || []).find((p) => p.maDuAn === id);
}
function isHead_(a, dept, db) {
  return (
    active_(a) &&
    (db.ThanhVienPhongBan || []).some(
      (m) =>
        m.maTaiKhoan === a.maTaiKhoan &&
        m.maPhongBan === dept &&
        m.trangThai === 'ACTIVE' &&
        ['HEAD', 'DEPUTY'].includes(m.vaiTroPhongBan),
    )
  );
}
function isLead_(a, p, db) {
  return active_(a) && !!p && p.maTruongDuAn === a.maTaiKhoan;
}
function membership_(a, id, db) {
  return (db.ThanhVienDuAn || []).find(
    (m) => m.maTaiKhoan === a.maTaiKhoan && m.maDuAn === id && m.trangThai === 'ACTIVE',
  );
}
function member_(a, id, db) {
  return active_(a) && (isLead_(a, project_(db, id), db) || !!membership_(a, id, db));
}
function grant_(a, kind, id, db) {
  return (db.QuyenXem || []).some(
    (q) =>
      q.maTaiKhoan === a.maTaiKhoan && q.loaiPhamVi === kind && q.maPhamVi === id && q.trangThai === 'ACTIVE',
  );
}
function canSeeProject_(a, p, db) {
  if (!active_(a) || !p) return false;
  if (a.vaiTro === 'ADMIN' || member_(a, p.maDuAn, db) || grant_(a, 'DU_AN', p.maDuAn, db)) return true;
  const departments = [p.maPhongBanChuTri].concat(
    (db.PhongBanDuAn || [])
      .filter((r) => r.maDuAn === p.maDuAn && r.trangThai !== 'INACTIVE')
      .map((r) => r.maPhongBan),
    (db.CongViec || []).filter((t) => t.maDuAn === p.maDuAn).map((t) => t.maPhongBanChuTri),
  );
  return departments.some((id) => isHead_(a, id, db) || grant_(a, 'PHONG_BAN', id, db));
}
function canSeeTask_(a, t, db) {
  if (!active_(a) || !t || !project_(db, t.maDuAn)) return false;
  return (
    a.vaiTro === 'ADMIN' ||
    member_(a, t.maDuAn, db) ||
    grant_(a, 'DU_AN', t.maDuAn, db) ||
    isHead_(a, t.maPhongBanChuTri, db) ||
    grant_(a, 'PHONG_BAN', t.maPhongBanChuTri, db)
  );
}
function writable_(a, p, db) {
  const m = p && membership_(a, p.maDuAn, db);
  return active_(a) && (a.vaiTro === 'ADMIN' || (a.vaiTro !== 'VIEWER' && (!m || m.vaiTroDuAn !== 'VIEWER')));
}
function canEditProject_(a, p, db) {
  return !!p && writable_(a, p, db) && (a.vaiTro === 'ADMIN' || isLead_(a, p, db));
}
function isDepartmentLead_(a, t, db) {
  return (
    member_(a, t.maDuAn, db) &&
    a.maPhongBan === t.maPhongBanChuTri &&
    (db.PhongBanDuAn || []).some(
      (d) =>
        d.maDuAn === t.maDuAn &&
        d.maPhongBan === t.maPhongBanChuTri &&
        d.maDauMoi === a.maTaiKhoan &&
        d.trangThai !== 'INACTIVE',
    )
  );
}
function canEditTask_(a, t, db) {
  return (
    canSeeTask_(a, t, db) &&
    writable_(a, project_(db, t.maDuAn), db) &&
    (a.vaiTro === 'ADMIN' ||
      isLead_(a, project_(db, t.maDuAn), db) ||
      isHead_(a, t.maPhongBanChuTri, db) ||
      isDepartmentLead_(a, t, db))
  );
}
function canReport_(a, t, db) {
  return (
    canSeeTask_(a, t, db) &&
    writable_(a, project_(db, t.maDuAn), db) &&
    member_(a, t.maDuAn, db) &&
    (t.maNguoiPhuTrach === a.maTaiKhoan ||
      (db.NguoiPhoiHop || []).some(
        (c) => c.maCongViec === t.maCongViec && c.maTaiKhoan === a.maTaiKhoan && c.trangThai !== 'INACTIVE',
      ))
  );
}
function canApprove_(a, t, db) {
  return (
    canSeeTask_(a, t, db) &&
    writable_(a, project_(db, t.maDuAn), db) &&
    (a.vaiTro === 'ADMIN' ||
      (t.maNguoiDuyet === a.maTaiKhoan &&
        (isLead_(a, project_(db, t.maDuAn), db) || isHead_(a, t.maPhongBanChuTri, db))))
  );
}
function validDate_(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !isNaN(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
function dateRange_(start, end) {
  must_(
    validDate_(start) && validDate_(end) && start <= end,
    'Ngày bắt đầu hoặc hạn hoàn thành không hợp lệ.',
  );
}
function numeric_(v, min, max, label) {
  const n = Number(v);
  must_(v !== '' && Number.isFinite(n) && n >= min && n <= max, label + ' không hợp lệ.');
  return n;
}
function text_(v, max, required) {
  const s = String(v == null ? '' : v).trim();
  must_(s.length <= max && (!required || s.length > 0), 'Nội dung trống hoặc vượt quá ' + max + ' ký tự.');
  return s;
}
function requireVersion_(record, version) {
  must_(
    Number(record.phienBan || 1) === Number(version),
    'Dữ liệu đã được cập nhật bởi người khác. Hãy tải lại trước khi sửa.',
  );
}
function validateTask_(t, db) {
  const p = project_(db, t.maDuAn);
  must_(!!p, 'Dự án không tồn tại.');
  text_(t.tenCongViec, 250, true);
  dateRange_(t.ngayBatDau, t.hanHoanThanh);
  numeric_(t.tienDo, 0, 100, 'Tiến độ');
  numeric_(t.trongSo, 0.01, 10000, 'Trọng số');
  must_(
    ['CHUA_BAT_DAU', 'DANG_THUC_HIEN', 'DANG_CHO', 'TAM_DUNG', 'CHO_XAC_NHAN', 'HOAN_THANH', 'HUY'].includes(
      t.trangThai,
    ),
    'Trạng thái không hợp lệ.',
  );
  if (t.maHangMuc)
    must_(
      (db.HangMuc || []).some((w) => w.maHangMuc === t.maHangMuc && w.maDuAn === t.maDuAn),
      'Hạng mục không thuộc dự án.',
    );
  if (t.trangThai === 'HUY') {
    must_(
      (db.PhongBan || []).some((d) => d.maPhongBan === t.maPhongBanChuTri),
      'Phòng chủ trì không tồn tại.',
    );
    return;
  }
  must_(
    (db.PhongBan || []).some((d) => d.maPhongBan === t.maPhongBanChuTri && active_(d)),
    'Phòng chủ trì không hoạt động.',
  );
  const owner = (db.TaiKhoan || []).find((a) => a.maTaiKhoan === t.maNguoiPhuTrach);
  must_(
    member_(owner, t.maDuAn, db) && owner.vaiTro !== 'VIEWER' && writable_(owner, p, db),
    'Người phụ trách phải là thành viên đang hoạt động của dự án.',
  );
  const approver = (db.TaiKhoan || []).find((a) => a.maTaiKhoan === t.maNguoiDuyet);
  must_(
    active_(approver) &&
      writable_(approver, p, db) &&
      (isLead_(approver, p, db) || isHead_(approver, t.maPhongBanChuTri, db)),
    'Người duyệt phải là trưởng dự án hoặc trưởng phòng chủ trì.',
  );
}
function projectProgress_(tasks, packages) {
  const ts = tasks.filter((t) => t.trangThai !== 'HUY');
  const w = (t) =>
    (Number(t.trongSo) || 1) *
    (Number(((packages || []).find((p) => p.maHangMuc === t.maHangMuc) || {}).trongSo) || 1);
  const weight = ts.reduce((n, t) => n + w(t), 0);
  return {
    tienDo: weight
      ? Math.round((ts.reduce((n, t) => n + Number(t.tienDo) * w(t), 0) / weight) * 100) / 100
      : 0,
    tong: ts.length,
    hoanThanh: ts.filter((t) => t.trangThai === 'HOAN_THANH').length,
    choXacNhan: ts.filter((t) => t.trangThai === 'CHO_XAC_NHAN').length,
  };
}
function overdue_(t, date) {
  return t.hanHoanThanh < date && !['HOAN_THANH', 'HUY'].includes(t.trangThai);
}
function dependenciesValid_(id, deps, db) {
  const graph = {};
  (db.PhuThuocCongViec || [])
    .filter((d) => d.maCongViec !== id && d.trangThai !== 'INACTIVE')
    .forEach((d) => {
      if (!graph[d.maCongViec]) graph[d.maCongViec] = [];
      graph[d.maCongViec].push(d.maCongViecTienQuyet);
    });
  graph[id] = deps;
  const visiting = new Set(),
    visited = new Set();
  function visit(n) {
    must_(!visiting.has(n), 'Quan hệ phụ thuộc tạo vòng lặp.');
    if (visited.has(n)) return;
    visiting.add(n);
    (graph[n] || []).forEach(visit);
    visiting.delete(n);
    visited.add(n);
  }
  visit(id);
}
