function notificationOp_(recipient, type, task, text, key) {
  return rowOp_('ThongBao', {
    maThongBao: uid_(),
    maNguoiNhan: recipient,
    loai: type,
    maDuAn: task.maDuAn,
    maCongViec: task.maCongViec,
    noiDung: text,
    ngayTao: now_(),
    ngayDoc: '',
    ngayGuiEmail: '',
    khoaChongTrung: key,
    trangThaiEmail: 'PENDING',
    soLanGui: 0,
    lanThuCuoi: '',
  });
}
function saveTask_(a, p, id, db) {
  const old = p.maCongViec ? find_(db, 'CongViec', p.maCongViec) : null;
  must_(!p.maCongViec || old, 'Không tìm thấy công việc.');
  const project = project_(db, old ? old.maDuAn : p.maDuAn);
  must_(
    old
      ? canEditTask_(a, old, db)
      : canEditProject_(a, project, db) ||
          (canSeeProject_(a, project, db) && isHead_(a, p.maPhongBanChuTri, db) && writable_(a, project, db)),
  );
  const n = versioned_(old, p, [
    'maHangMuc',
    'tenCongViec',
    'moTa',
    'maPhongBanChuTri',
    'maNguoiPhuTrach',
    'maNguoiDuyet',
    'ngayBatDau',
    'hanHoanThanh',
    'uuTien',
    'lyDoCho',
    'vuongMac',
    'hoTroCanThiet',
    'huongXuLy',
    'trongSo',
  ]);
  n.maCongViec = old ? old.maCongViec : uid_();
  n.maDuAn = project.maDuAn;
  n.tienDo = old ? Number(old.tienDo) : 0;
  n.trangThai = p.trangThai || (old && old.trangThai) || 'CHUA_BAT_DAU';
  if (n.trangThai === 'HUY') {
    must_(p.xacNhanHuy === true, 'Cần xác nhận hủy công việc.');
    must_(text_(p.lyDoCho, 2000, true), 'Cần lý do hủy.');
  } else if (old && ['HOAN_THANH', 'CHO_XAC_NHAN'].includes(old.trangThai))
    must_(n.trangThai === old.trangThai, 'Thay đổi trạng thái qua luồng báo cáo và duyệt.');
  else
    must_(
      ['CHUA_BAT_DAU', 'DANG_THUC_HIEN', 'DANG_CHO', 'TAM_DUNG'].includes(n.trangThai),
      'Không được bỏ qua bước gửi hoàn thành và duyệt.',
    );
  if (old) must_(old.trangThai !== 'HUY' || n.trangThai === 'HUY', 'Công việc đã hủy được giữ làm lịch sử.');
  must_(
    canEditProject_(a, project, db) || isHead_(a, n.maPhongBanChuTri, db) || isDepartmentLead_(a, n, db),
    'Bạn không có quyền đổi sang phòng ban này.',
  );
  n.tenCongViec = text_(n.tenCongViec, 250, true);
  ['moTa', 'lyDoCho', 'vuongMac', 'hoTroCanThiet', 'huongXuLy'].forEach(
    (k) => (n[k] = text_(n[k], 5000, false)),
  );
  n.trongSo = numeric_(n.trongSo || 1, 0.01, 10000, 'Trọng số');
  must_(['THAP', 'BINH_THUONG', 'CAO', 'KHAN'].includes(n.uuTien), 'Ưu tiên không hợp lệ.');
  validateTask_(n, db);
  const collaborators = [...new Set(p.nguoiPhoiHop || [])];
  must_(collaborators.length <= 50, 'Quá nhiều người phối hợp.');
  collaborators.forEach((person) =>
    must_(
      member_(find_(db, 'TaiKhoan', person), n.maDuAn, db) &&
        writable_(find_(db, 'TaiKhoan', person), project, db),
      'Người phối hợp phải là thành viên dự án.',
    ),
  );
  const deps = p.phuThuoc || [];
  must_(Array.isArray(deps) && deps.length <= 50, 'Danh sách phụ thuộc không hợp lệ.');
  deps.forEach((d) =>
    must_(
      d.maCongViecTienQuyet !== n.maCongViec &&
        db.CongViec.some((t) => t.maCongViec === d.maCongViecTienQuyet && t.maDuAn === n.maDuAn),
      'Công việc phụ thuộc phải thuộc cùng dự án.',
    ),
  );
  dependenciesValid_(
    n.maCongViec,
    deps.map((d) => d.maCongViecTienQuyet),
    db,
  );
  n.ngayTao = old ? old.ngayTao : now_();
  n.nguoiTao = old ? old.nguoiTao : a.maTaiKhoan;
  const ops = [rowOp_('CongViec', n), auditOp_(a, 'SAVE', 'CongViec', old, n, id)];
  db.NguoiPhoiHop.filter((c) => c.maCongViec === n.maCongViec).forEach((c) =>
    ops.push(
      rowOp_(
        'NguoiPhoiHop',
        Object.assign({}, c, { trangThai: collaborators.includes(c.maTaiKhoan) ? 'ACTIVE' : 'INACTIVE' }),
      ),
    ),
  );
  collaborators
    .filter(
      (person) => !db.NguoiPhoiHop.some((c) => c.maCongViec === n.maCongViec && c.maTaiKhoan === person),
    )
    .forEach((person) =>
      ops.push(
        rowOp_('NguoiPhoiHop', {
          maNguoiPhoiHop: uid_(),
          maCongViec: n.maCongViec,
          maTaiKhoan: person,
          vaiTroPhoiHop: 'COORDINATOR',
          trangThai: 'ACTIVE',
        }),
      ),
    );
  db.PhuThuocCongViec.filter((d) => d.maCongViec === n.maCongViec).forEach((d) =>
    ops.push(rowOp_('PhuThuocCongViec', Object.assign({}, d, { trangThai: 'INACTIVE' }))),
  );
  deps.forEach((d) => {
    const existing = db.PhuThuocCongViec.find(
      (x) => x.maCongViec === n.maCongViec && x.maCongViecTienQuyet === d.maCongViecTienQuyet,
    );
    ops.push(
      rowOp_('PhuThuocCongViec', {
        maPhuThuoc: existing ? existing.maPhuThuoc : uid_(),
        maCongViec: n.maCongViec,
        maCongViecTienQuyet: d.maCongViecTienQuyet,
        dieuKienBanGiao: text_(d.dieuKienBanGiao, 2000, false),
        trangThai: 'ACTIVE',
      }),
    );
  });
  if (!old || old.maNguoiPhuTrach !== n.maNguoiPhuTrach)
    ops.push(
      notificationOp_(n.maNguoiPhuTrach, 'PHAN_CONG', n, 'Bạn được giao: ' + n.tenCongViec, id + ':owner'),
    );
  if (n.maNguoiPhuTrach)
    db.AnhXaDuLieuCu.filter(
      (m) => m.loaiDoiTuong === 'CongViec' && m.maMoi === n.maCongViec && m.trangThai === 'CAN_DOI_CHIEU',
    ).forEach((m) => {
      const next = Object.assign({}, m, {
        trangThai: 'DA_DOI_CHIEU',
        ghiChu: 'Gán tài khoản ' + n.maNguoiPhuTrach + ' bởi ' + a.maTaiKhoan,
      });
      ops.push(rowOp_('AnhXaDuLieuCu', next), auditOp_(a, 'RECONCILE', 'AnhXaDuLieuCu', m, next, id));
    });
  return commit_(a, 'saveTask', id, p, ops, { ok: true, id: n.maCongViec });
}
function submitReport_(a, p, id, db) {
  const t = find_(db, 'CongViec', p.maCongViec);
  must_(canReport_(a, t, db));
  requireVersion_(t, p.phienBan);
  must_(
    !['HOAN_THANH', 'HUY', 'CHO_XAC_NHAN'].includes(t.trangThai),
    'Công việc đã đóng hoặc đang chờ xác nhận.',
  );
  must_(
    validDate_(p.ngayBaoCao) && p.ngayBaoCao <= today_() && p.ngayBaoCao >= t.ngayBatDau,
    'Ngày báo cáo không hợp lệ.',
  );
  const progress = numeric_(p.tienDo, 0, 100, 'Tiến độ');
  const stamp = now_();
  const report = {
    maBaoCao: uid_(),
    maCongViec: t.maCongViec,
    maNguoiBaoCao: a.maTaiKhoan,
    ngayBaoCao: p.ngayBaoCao,
    tienDo: progress,
    ketQua: text_(p.ketQua, 5000, true),
    vuongMac: text_(p.vuongMac, 5000, false),
    keHoachTiepTheo: text_(p.keHoachTiepTheo, 5000, false),
    ngayGui: stamp,
    nguon: 'WEB',
    maCu: '',
  };
  let status = p.trangThai || 'DANG_THUC_HIEN';
  must_(
    ['CHUA_BAT_DAU', 'DANG_THUC_HIEN', 'DANG_CHO', 'TAM_DUNG'].includes(status),
    'Trạng thái báo cáo không hợp lệ.',
  );
  if (status === 'DANG_CHO') must_(!!report.vuongMac, 'Cần ghi vướng mắc khi công việc đang chờ.');
  if (p.guiHoanThanh) {
    must_(progress === 100, 'Cần đạt 100% trước khi gửi hoàn thành.');
    const deps = db.PhuThuocCongViec.filter(
      (d) => d.maCongViec === t.maCongViec && d.trangThai !== 'INACTIVE',
    );
    must_(
      deps.every((d) => (find_(db, 'CongViec', d.maCongViecTienQuyet) || {}).trangThai === 'HOAN_THANH'),
      'Công việc phụ thuộc chưa được xác nhận hoàn thành.',
    );
    status = 'CHO_XAC_NHAN';
  }
  const next = Object.assign({}, t, {
    tienDo: progress,
    trangThai: status,
    vuongMac: report.vuongMac,
    lyDoCho: status === 'DANG_CHO' ? report.vuongMac : t.lyDoCho,
    ngayCapNhat: stamp,
    phienBan: Number(t.phienBan || 1) + 1,
  });
  const ops = [
    rowOp_('BaoCaoTienDo', report),
    rowOp_('CongViec', next),
    auditOp_(a, 'REPORT', 'CongViec', t, next, id, stamp),
  ];
  ops.push(
    rowOp_('SuKienTrangThai', {
      maSuKien: uid_(),
      maCongViec: t.maCongViec,
      trangThaiTruoc: t.trangThai,
      trangThaiSau: status,
      tienDo: progress,
      maNguoiThucHien: a.maTaiKhoan,
      ngayTao: stamp,
      maYeuCau: id,
    }),
  );
  if (p.guiHoanThanh)
    ops.push(
      notificationOp_(
        t.maNguoiDuyet,
        'CHO_XAC_NHAN',
        t,
        'Cần xác nhận hoàn thành: ' + t.tenCongViec,
        id + ':approve',
      ),
    );
  return commit_(a, 'report', id, p, ops, { ok: true, id: report.maBaoCao });
}
function reviewTask_(a, p, id, db) {
  const t = p.maCongViec ? find_(db, 'CongViec', p.maCongViec) : null;
  must_(!p.maCongViec || t, 'Không tìm thấy công việc.');
  const project = project_(db, t ? t.maDuAn : p.maDuAn);
  must_(!t || !p.maDuAn || p.maDuAn === t.maDuAn, 'Công việc không thuộc dự án.');
  must_(t ? canApprove_(a, t, db) || canEditTask_(a, t, db) : canEditProject_(a, project, db));
  must_(['TOT', 'DAT', 'CAN_CHU_Y', 'KHONG_DAT'].includes(p.mucDanhGia), 'Mức đánh giá không hợp lệ.');
  const decision = p.quyetDinh || 'NHAN_XET';
  must_(['DUYET', 'BO_SUNG', 'NHAN_XET'].includes(decision), 'Quyết định không hợp lệ.');
  if (p.maBaoCao)
    must_(
      !!t && db.BaoCaoTienDo.some((r) => r.maBaoCao === p.maBaoCao && r.maCongViec === t.maCongViec),
      'Báo cáo không thuộc công việc.',
    );
  const stamp = now_(),
    r = {
      maDanhGia: uid_(),
      maDuAn: project.maDuAn,
      maCongViec: t ? t.maCongViec : '',
      maBaoCao: p.maBaoCao || '',
      maNguoiDanhGia: a.maTaiKhoan,
      ngayDanhGia: today_(),
      mucDanhGia: p.mucDanhGia,
      nhanXet: text_(p.nhanXet, 5000, true),
      quyetDinh: decision,
      ngayTao: stamp,
    };
  const ops = [rowOp_('DanhGia', r)];
  if (decision === 'BO_SUNG' && p.maBaoCao && t.trangThai !== 'CHO_XAC_NHAN') {
    const source = db.BaoCaoTienDo.find((x) => x.maBaoCao === p.maBaoCao);
    ops.push(
      notificationOp_(
        source.maNguoiBaoCao || t.maNguoiPhuTrach,
        'BO_SUNG',
        t,
        'Cần bổ sung báo cáo: ' + t.tenCongViec + ' — ' + r.nhanXet,
        id + ':supplement',
      ),
    );
  } else if (decision !== 'NHAN_XET') {
    must_(t && canApprove_(a, t, db));
    must_(!!t && t.trangThai === 'CHO_XAC_NHAN', 'Công việc chưa được gửi hoàn thành.');
    requireVersion_(t, p.phienBan);
    const next = Object.assign({}, t, {
      trangThai: decision === 'DUYET' ? 'HOAN_THANH' : 'DANG_THUC_HIEN',
      ngayXacNhanHoanThanh: decision === 'DUYET' ? stamp : '',
      nguoiXacNhanHoanThanh: decision === 'DUYET' ? a.maTaiKhoan : '',
      ngayCapNhat: stamp,
      phienBan: Number(t.phienBan || 1) + 1,
    });
    if (decision === 'DUYET') {
      must_(Number(t.tienDo) === 100, 'Tiến độ chưa đạt 100%.');
      const deps = db.PhuThuocCongViec.filter(
        (d) => d.maCongViec === t.maCongViec && d.trangThai !== 'INACTIVE',
      );
      must_(
        deps.every((d) => (find_(db, 'CongViec', d.maCongViecTienQuyet) || {}).trangThai === 'HOAN_THANH'),
        'Công việc phụ thuộc chưa hoàn thành.',
      );
    }
    ops.push(
      rowOp_('CongViec', next),
      auditOp_(a, decision, 'CongViec', t, next, id, stamp),
      rowOp_('SuKienTrangThai', {
        maSuKien: uid_(),
        maCongViec: t.maCongViec,
        trangThaiTruoc: t.trangThai,
        trangThaiSau: next.trangThai,
        tienDo: next.tienDo,
        maNguoiThucHien: a.maTaiKhoan,
        ngayTao: stamp,
        maYeuCau: id,
      }),
      notificationOp_(
        t.maNguoiPhuTrach,
        decision,
        t,
        (decision === 'DUYET' ? 'Đã xác nhận: ' : 'Cần bổ sung: ') + t.tenCongViec,
        id + ':review',
      ),
    );
  }
  return commit_(a, 'review', id, p, ops, { ok: true });
}
