function admin_(a) {
  must_(a.vaiTro === 'ADMIN');
}
function state_(s) {
  must_(['ACTIVE', 'INACTIVE'].includes(s), 'Trạng thái hoạt động không hợp lệ.');
  return s;
}
function versioned_(before, p, fields) {
  if (before) requireVersion_(before, p.phienBan);
  const out = Object.assign({}, before || {});
  fields.forEach((k) => {
    if (Object.prototype.hasOwnProperty.call(p, k)) out[k] = p[k];
  });
  out.phienBan = Number((before && before.phienBan) || 1) + (before ? 1 : 0);
  out.ngayCapNhat = now_();
  return out;
}
function saveDepartment_(a, p, id, db) {
  admin_(a);
  const old = p.maPhongBan ? find_(db, 'PhongBan', p.maPhongBan) : null;
  must_(!p.maPhongBan || old, 'Không tìm thấy phòng ban.');
  const n = versioned_(old, p, ['tenPhongBan', 'trangThai']);
  n.maPhongBan = old ? old.maPhongBan : uid_();
  n.tenPhongBan = text_(n.tenPhongBan, 150, true);
  n.trangThai = state_(n.trangThai || 'ACTIVE');
  n.ngayTao = old ? old.ngayTao : now_();
  return commit_(
    a,
    'saveDepartment',
    id,
    p,
    [rowOp_('PhongBan', n), auditOp_(a, 'SAVE', 'PhongBan', old, n, id)],
    { ok: true, id: n.maPhongBan },
  );
}
function saveAccount_(a, p, id, db) {
  admin_(a);
  const old = p.maTaiKhoan ? find_(db, 'TaiKhoan', p.maTaiKhoan) : null;
  must_(!p.maTaiKhoan || old, 'Không tìm thấy tài khoản.');
  const n = versioned_(old, p, ['tenDangNhap', 'email', 'hoTen', 'maPhongBan', 'vaiTro', 'trangThai']);
  n.maTaiKhoan = old ? old.maTaiKhoan : uid_();
  n.tenDangNhap = text_(n.tenDangNhap, 80, true).toLowerCase();
  must_(
    /^[a-z0-9._-]{3,80}$/.test(n.tenDangNhap),
    'Tên đăng nhập cần 3–80 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.',
  );
  n.email = text_(n.email, 200, false).toLowerCase();
  must_(!n.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n.email), 'Email không hợp lệ.');
  n.hoTen = text_(n.hoTen, 150, true);
  must_(['ADMIN', 'MANAGER', 'EMPLOYEE', 'VIEWER'].includes(n.vaiTro), 'Vai trò không hợp lệ.');
  n.trangThai = state_(n.trangThai || 'ACTIVE');
  must_(active_(find_(db, 'PhongBan', n.maPhongBan)), 'Phòng ban không hoạt động.');
  must_(
    !db.TaiKhoan.some(
      (r) =>
        r.maTaiKhoan !== n.maTaiKhoan &&
        (r.tenDangNhap === n.tenDangNhap || (n.email && r.email === n.email)),
    ),
    'Tên đăng nhập hoặc email đã tồn tại.',
  );
  if (old && old.vaiTro === 'ADMIN' && (n.vaiTro !== 'ADMIN' || n.trangThai !== 'ACTIVE'))
    must_(
      db.TaiKhoan.some((r) => r.maTaiKhoan !== n.maTaiKhoan && r.vaiTro === 'ADMIN' && active_(r)),
      'Phải giữ ít nhất một quản trị viên đang hoạt động.',
    );
  n.ngayTao = old ? old.ngayTao : now_();
  const ops = [rowOp_('TaiKhoan', n), auditOp_(a, 'SAVE', 'TaiKhoan', old, n, id)];
  if (!old || p.matKhauTam) {
    must_(n.maTaiKhoan !== a.maTaiKhoan, 'Đổi mật khẩu của bạn bằng chức năng Đổi mật khẩu.');
    ops.push(rowOp_('ThongTinDangNhap', credential_(n.maTaiKhoan, p.matKhauTam, true)));
  }
  if (p.matKhauTam || n.trangThai === 'INACTIVE')
    db.PhienDangNhap.filter((s) => s.maTaiKhoan === n.maTaiKhoan && s.trangThai === 'ACTIVE').forEach((s) =>
      ops.push(rowOp_('PhienDangNhap', Object.assign({}, s, { trangThai: 'REVOKED' }))),
    );
  const role = p.vaiTroPhongBan || 'MEMBER';
  must_(['HEAD', 'DEPUTY', 'MEMBER'].includes(role), 'Vai trò phòng ban không hợp lệ.');
  db.ThanhVienPhongBan.filter(
    (m) => m.maTaiKhoan === n.maTaiKhoan && m.maPhongBan !== n.maPhongBan && m.trangThai === 'ACTIVE',
  ).forEach((m) => ops.push(rowOp_('ThanhVienPhongBan', Object.assign({}, m, { trangThai: 'INACTIVE' }))));
  const m = db.ThanhVienPhongBan.find((m) => m.maTaiKhoan === n.maTaiKhoan && m.maPhongBan === n.maPhongBan);
  ops.push(
    rowOp_('ThanhVienPhongBan', {
      maThanhVienPhongBan: m ? m.maThanhVienPhongBan : uid_(),
      maTaiKhoan: n.maTaiKhoan,
      maPhongBan: n.maPhongBan,
      vaiTroPhongBan: role,
      trangThai: n.trangThai,
    }),
  );
  return commit_(a, 'saveAccount', id, p, ops, { ok: true, id: n.maTaiKhoan });
}
function saveProject_(a, p, id, db) {
  const old = p.maDuAn ? project_(db, p.maDuAn) : null;
  must_(!p.maDuAn || old, 'Không tìm thấy dự án.');
  must_(
    old
      ? canEditProject_(a, old, db)
      : writable_(a, null, db) && (a.vaiTro === 'ADMIN' || isHead_(a, p.maPhongBanChuTri, db)),
  );
  const n = versioned_(old, p, [
    'kyHieuDuAn',
    'tenDuAn',
    'moTa',
    'mucTieu',
    'ketQuaBanGiao',
    'maPhongBanChuTri',
    'maTruongDuAn',
    'ngayBatDau',
    'hanHoanThanh',
    'uuTien',
    'trangThai',
  ]);
  n.maDuAn = old ? old.maDuAn : uid_();
  n.kyHieuDuAn = text_(n.kyHieuDuAn, 80, true);
  n.tenDuAn = text_(n.tenDuAn, 250, true);
  ['moTa', 'mucTieu', 'ketQuaBanGiao'].forEach((k) => (n[k] = text_(n[k], 5000, false)));
  dateRange_(n.ngayBatDau, n.hanHoanThanh);
  must_(!db.DuAn.some((r) => r.maDuAn !== n.maDuAn && r.kyHieuDuAn === n.kyHieuDuAn), 'Mã dự án đã tồn tại.');
  must_(active_(find_(db, 'PhongBan', n.maPhongBanChuTri)), 'Phòng chủ trì không hoạt động.');
  const lead = find_(db, 'TaiKhoan', n.maTruongDuAn);
  must_(active_(lead) && lead.vaiTro !== 'VIEWER', 'Trưởng dự án không hợp lệ.');
  must_(
    ['CHUA_BAT_DAU', 'DANG_THUC_HIEN', 'TAM_DUNG', 'HOAN_THANH', 'HUY'].includes(n.trangThai),
    'Trạng thái dự án không hợp lệ.',
  );
  if (n.trangThai === 'HOAN_THANH')
    must_(
      !db.CongViec.some((t) => t.maDuAn === n.maDuAn && !['HOAN_THANH', 'HUY'].includes(t.trangThai)),
      'Còn công việc chưa được xác nhận hoàn thành.',
    );
  must_(['THAP', 'BINH_THUONG', 'CAO', 'KHAN'].includes(n.uuTien), 'Ưu tiên không hợp lệ.');
  n.ngayTao = old ? old.ngayTao : now_();
  n.nguoiTao = old ? old.nguoiTao : a.maTaiKhoan;
  const ops = [rowOp_('DuAn', n), auditOp_(a, 'SAVE', 'DuAn', old, n, id)];
  const existing = db.ThanhVienDuAn.find((m) => m.maDuAn === n.maDuAn && m.maTaiKhoan === lead.maTaiKhoan);
  ops.push(
    rowOp_('ThanhVienDuAn', {
      maThanhVienDuAn: existing ? existing.maThanhVienDuAn : uid_(),
      maDuAn: n.maDuAn,
      maTaiKhoan: lead.maTaiKhoan,
      vaiTroDuAn: 'PROJECT_LEAD',
      phamViTrachNhiem: 'Điều phối toàn dự án',
      trangThai: 'ACTIVE',
      phienBan: Number((existing && existing.phienBan) || 0) + 1,
    }),
  );
  if (old && old.maTruongDuAn !== n.maTruongDuAn)
    db.ThanhVienDuAn.filter(
      (m) => m.maDuAn === n.maDuAn && m.vaiTroDuAn === 'PROJECT_LEAD' && m.maTaiKhoan !== lead.maTaiKhoan,
    ).forEach((m) =>
      ops.push(
        rowOp_(
          'ThanhVienDuAn',
          Object.assign({}, m, { vaiTroDuAn: 'MEMBER', phienBan: Number(m.phienBan || 1) + 1 }),
        ),
      ),
    );
  const departments = Array.isArray(p.phongBanThamGia)
    ? p.phongBanThamGia
    : db.PhongBanDuAn.filter((d) => d.maDuAn === n.maDuAn && d.trangThai !== 'INACTIVE').map((d) => ({
        maPhongBan: d.maPhongBan,
        maDauMoi: d.maDauMoi,
      }));
  if (!departments.some((d) => d.maPhongBan === n.maPhongBanChuTri))
    departments.push({ maPhongBan: n.maPhongBanChuTri, maDauMoi: '' });
  must_(departments.length <= 30, 'Quá nhiều phòng tham gia.');
  db.PhongBanDuAn.filter(
    (d) => d.maDuAn === n.maDuAn && !departments.some((x) => x.maPhongBan === d.maPhongBan),
  ).forEach((d) => ops.push(rowOp_('PhongBanDuAn', Object.assign({}, d, { trangThai: 'INACTIVE' }))));
  departments.forEach((d) => {
    must_(active_(find_(db, 'PhongBan', d.maPhongBan)), 'Phòng tham gia không hoạt động.');
    const previous = db.PhongBanDuAn.find((x) => x.maDuAn === n.maDuAn && x.maPhongBan === d.maPhongBan);
    if (d.maDauMoi) {
      const person = find_(db, 'TaiKhoan', d.maDauMoi);
      must_(
        active_(person) && person.maPhongBan === d.maPhongBan && person.vaiTro !== 'VIEWER',
        'Đầu mối phải thuộc phòng tham gia.',
      );
      if (person.maTaiKhoan !== lead.maTaiKhoan) {
        const mem = db.ThanhVienDuAn.find((m) => m.maDuAn === n.maDuAn && m.maTaiKhoan === person.maTaiKhoan);
        ops.push(
          rowOp_('ThanhVienDuAn', {
            maThanhVienDuAn: mem ? mem.maThanhVienDuAn : uid_(),
            maDuAn: n.maDuAn,
            maTaiKhoan: person.maTaiKhoan,
            vaiTroDuAn: 'DEPARTMENT_LEAD',
            phamViTrachNhiem: 'Đầu mối phòng ban',
            trangThai: 'ACTIVE',
            phienBan: Number((mem && mem.phienBan) || 0) + 1,
          }),
        );
      }
    }
    db.ThanhVienDuAn.filter(
      (m) =>
        m.maDuAn === n.maDuAn &&
        m.vaiTroDuAn === 'DEPARTMENT_LEAD' &&
        m.maTaiKhoan !== d.maDauMoi &&
        m.maTaiKhoan !== lead.maTaiKhoan &&
        (find_(db, 'TaiKhoan', m.maTaiKhoan) || {}).maPhongBan === d.maPhongBan,
    ).forEach((m) =>
      ops.push(
        rowOp_(
          'ThanhVienDuAn',
          Object.assign({}, m, { vaiTroDuAn: 'MEMBER', phienBan: Number(m.phienBan || 1) + 1 }),
        ),
      ),
    );
    ops.push(
      rowOp_('PhongBanDuAn', {
        maPhongBanDuAn: previous ? previous.maPhongBanDuAn : uid_(),
        maDuAn: n.maDuAn,
        maPhongBan: d.maPhongBan,
        maDauMoi: d.maDauMoi || '',
        vaiTroPhongBan: d.maPhongBan === n.maPhongBanChuTri ? 'CHU_TRI' : 'PHOI_HOP',
        trangThai: 'ACTIVE',
      }),
    );
  });
  return commit_(a, 'saveProject', id, p, ops, { ok: true, id: n.maDuAn });
}
function saveMember_(a, p, id, db) {
  const project = project_(db, p.maDuAn),
    person = find_(db, 'TaiKhoan', p.maTaiKhoan);
  must_(!!project && active_(person), 'Dự án hoặc tài khoản không hợp lệ.');
  must_(
    writable_(a, project, db) &&
      (canEditProject_(a, project, db) ||
        (canSeeProject_(a, project, db) && isHead_(a, person.maPhongBan, db))),
  );
  must_(project.maTruongDuAn !== person.maTaiKhoan, 'Đổi trưởng dự án tại màn hình sửa dự án.');
  must_(['MEMBER', 'DEPARTMENT_LEAD', 'VIEWER'].includes(p.vaiTroDuAn), 'Vai trò dự án không hợp lệ.');
  if (p.vaiTroDuAn === 'DEPARTMENT_LEAD')
    must_(canEditProject_(a, project, db), 'Chỉ trưởng dự án được chỉ định đầu mối.');
  const old = db.ThanhVienDuAn.find((m) => m.maDuAn === p.maDuAn && m.maTaiKhoan === p.maTaiKhoan);
  if (old) requireVersion_(old, p.phienBan);
  const n = {
    maThanhVienDuAn: old ? old.maThanhVienDuAn : uid_(),
    maDuAn: p.maDuAn,
    maTaiKhoan: p.maTaiKhoan,
    vaiTroDuAn: p.vaiTroDuAn,
    phamViTrachNhiem: text_(p.phamViTrachNhiem, 2000, false),
    trangThai: state_(p.trangThai),
    phienBan: Number((old && old.phienBan) || 0) + 1,
  };
  const ops = [rowOp_('ThanhVienDuAn', n), auditOp_(a, 'MEMBERSHIP', 'ThanhVienDuAn', old, n, id)];
  if (n.vaiTroDuAn === 'DEPARTMENT_LEAD' && n.trangThai === 'ACTIVE') {
    const previous = db.PhongBanDuAn.find((d) => d.maDuAn === p.maDuAn && d.maPhongBan === person.maPhongBan);
    ops.push(
      rowOp_('PhongBanDuAn', {
        maPhongBanDuAn: previous ? previous.maPhongBanDuAn : uid_(),
        maDuAn: p.maDuAn,
        maPhongBan: person.maPhongBan,
        maDauMoi: person.maTaiKhoan,
        vaiTroPhongBan: person.maPhongBan === project.maPhongBanChuTri ? 'CHU_TRI' : 'PHOI_HOP',
        trangThai: 'ACTIVE',
      }),
    );
    db.ThanhVienDuAn.filter(
      (m) =>
        m.maDuAn === p.maDuAn &&
        m.vaiTroDuAn === 'DEPARTMENT_LEAD' &&
        m.maTaiKhoan !== person.maTaiKhoan &&
        (find_(db, 'TaiKhoan', m.maTaiKhoan) || {}).maPhongBan === person.maPhongBan,
    ).forEach((m) =>
      ops.push(
        rowOp_(
          'ThanhVienDuAn',
          Object.assign({}, m, { vaiTroDuAn: 'MEMBER', phienBan: Number(m.phienBan || 1) + 1 }),
        ),
      ),
    );
  } else
    db.PhongBanDuAn.filter((d) => d.maDuAn === p.maDuAn && d.maDauMoi === person.maTaiKhoan).forEach((d) =>
      ops.push(rowOp_('PhongBanDuAn', Object.assign({}, d, { maDauMoi: '' }))),
    );
  if (ops.some((op) => op.table === 'PhongBanDuAn')) {
    requireVersion_(project, p.phienBanDuAn);
    const updated = Object.assign({}, project, {
      phienBan: Number(project.phienBan || 1) + 1,
      ngayCapNhat: now_(),
    });
    ops.push(rowOp_('DuAn', updated), auditOp_(a, 'CONTACT', 'DuAn', project, updated, id));
  }
  return commit_(a, 'saveMember', id, p, ops, { ok: true });
}
function savePackage_(a, p, id, db) {
  const old = p.maHangMuc ? find_(db, 'HangMuc', p.maHangMuc) : null;
  must_(!p.maHangMuc || old, 'Không tìm thấy hạng mục.');
  const project = project_(db, old ? old.maDuAn : p.maDuAn);
  must_(canEditProject_(a, project, db));
  const n = versioned_(old, p, [
    'tenHangMuc',
    'moTa',
    'maNguoiPhuTrach',
    'ngayBatDau',
    'hanHoanThanh',
    'trongSo',
    'trangThai',
  ]);
  n.maHangMuc = old ? old.maHangMuc : uid_();
  n.maDuAn = project.maDuAn;
  n.tenHangMuc = text_(n.tenHangMuc, 250, true);
  n.moTa = text_(n.moTa, 5000, false);
  dateRange_(n.ngayBatDau, n.hanHoanThanh);
  n.trongSo = numeric_(n.trongSo, 0.01, 10000, 'Trọng số');
  must_(
    member_(find_(db, 'TaiKhoan', n.maNguoiPhuTrach), n.maDuAn, db),
    'Người phụ trách phải là thành viên dự án.',
  );
  must_(
    ['CHUA_BAT_DAU', 'DANG_THUC_HIEN', 'HOAN_THANH', 'HUY'].includes(n.trangThai),
    'Trạng thái không hợp lệ.',
  );
  return commit_(
    a,
    'savePackage',
    id,
    p,
    [rowOp_('HangMuc', n), auditOp_(a, 'SAVE', 'HangMuc', old, n, id)],
    { ok: true, id: n.maHangMuc },
  );
}
function saveGrant_(a, p, id, db) {
  admin_(a);
  must_(!!find_(db, 'TaiKhoan', p.maTaiKhoan), 'Tài khoản không tồn tại.');
  must_(['DU_AN', 'PHONG_BAN'].includes(p.loaiPhamVi), 'Phạm vi không hợp lệ.');
  must_(!!find_(db, p.loaiPhamVi === 'DU_AN' ? 'DuAn' : 'PhongBan', p.maPhamVi), 'Không tìm thấy phạm vi.');
  const old = p.maQuyenXem ? find_(db, 'QuyenXem', p.maQuyenXem) : null;
  must_(!p.maQuyenXem || old, 'Quyền không tồn tại.');
  if (old) requireVersion_(old, p.phienBan);
  const n = {
    maQuyenXem: old ? old.maQuyenXem : uid_(),
    maTaiKhoan: p.maTaiKhoan,
    loaiPhamVi: p.loaiPhamVi,
    maPhamVi: p.maPhamVi,
    trangThai: state_(p.trangThai),
    nguoiCap: a.maTaiKhoan,
    ngayCap: now_(),
    phienBan: Number((old && old.phienBan) || 0) + 1,
  };
  return commit_(
    a,
    'saveGrant',
    id,
    p,
    [rowOp_('QuyenXem', n), auditOp_(a, 'GRANT', 'QuyenXem', old, n, id)],
    { ok: true },
  );
}
