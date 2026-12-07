function normalizedName_(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}
function windowsTime_(value) {
  const m = String(value).match(/^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/);
  const d = new Date(m ? Number(m[1]) : value);
  must_(!isNaN(d.getTime()), 'Ngày trong bản sao Windows không hợp lệ.');
  return d.toISOString();
}
function vietnamDay_(iso) {
  return new Date(Date.parse(iso) + 7 * 3600000).toISOString().slice(0, 10);
}
function normalizeWindows_(raw) {
  if (!Array.isArray(raw.Projects)) return raw;
  must_(raw.Version === 1, 'Phiên bản bản sao Windows chưa được hỗ trợ.');
  const out = { duAn: [], congViec: [], baoCao: [], danhGia: [] };
  function review(r, project, task, index) {
    const time = windowsTime_(r.Date),
      key =
        (task ? 'T:' + task.Id : 'P:' + project.Id) +
        ':' +
        index +
        ':' +
        DmgCrypto.digest(JSON.stringify(r)).slice(0, 16);
    const day = vietnamDay_(time);
    if (task)
      out.baoCao.push({
        maCu: key,
        maCongViecCu: task.Id,
        ngayBaoCao: day,
        thoiDiemGui: time,
        tienDo: r.Percent,
        ketQua: r.Note || '',
        vuongMac: '',
        keHoachTiepTheo: '',
      });
    const rating = normalizedName_(r.Rating);
    if (rating !== 'cap nhat')
      out.danhGia.push({
        maCu: key,
        maDuAnCu: project.Id,
        maCongViecCu: task ? task.Id : '',
        maBaoCaoCu: task ? key : '',
        ngayDanhGia: day,
        thoiDiem: time,
        mucDanhGia:
          { tot: 'TOT', dat: 'DAT', 'can chu y': 'CAN_CHU_Y', 'khong dat': 'KHONG_DAT' }[rating] ||
          'CAN_CHU_Y',
        nhanXet: r.Note || '',
        tienDo: r.Percent,
      });
  }
  raw.Projects.forEach((project) => {
    must_(
      Array.isArray(project.Tasks) && Array.isArray(project.Reviews),
      'Cấu trúc dự án Windows không hợp lệ.',
    );
    out.duAn.push({
      maCu: project.Id,
      tenDuAn: project.Name,
      moTa: project.Description || '',
      ngayBatDau: vietnamDay_(windowsTime_(project.Start)),
      hanHoanThanh: vietnamDay_(windowsTime_(project.Due)),
    });
    project.Tasks.forEach((task) => {
      must_(Array.isArray(task.Reviews), 'Cấu trúc checklist Windows không hợp lệ.');
      out.congViec.push({
        maCu: task.Id,
        maDuAnCu: project.Id,
        tenCongViec: task.Name,
        moTa: task.Notes || '',
        nguoiPhuTrach: task.Owner || '',
        uuTien:
          { thap: 'THAP', 'binh thuong': 'BINH_THUONG', cao: 'CAO', 'khan cap': 'KHAN' }[
            normalizedName_(task.Priority)
          ] || 'BINH_THUONG',
        ngayBatDau: vietnamDay_(windowsTime_(task.Start)),
        hanHoanThanh: vietnamDay_(windowsTime_(task.Due)),
        tienDo: task.Percent,
      });
      task.Reviews.forEach((r, i) => review(r, project, task, i));
    });
    project.Reviews.forEach((r, i) => review(r, project, null, i));
  });
  return out;
}
function legacyData_(a, p, db) {
  admin_(a);
  p = normalizeWindows_(p);
  const projects = Array.isArray(p.duAn) ? p.duAn : [],
    tasks = Array.isArray(p.congViec) ? p.congViec : [],
    reports = Array.isArray(p.baoCao) ? p.baoCao : [],
    reviews = Array.isArray(p.danhGia) ? p.danhGia : [];
  must_(
    projects.length <= 20 && tasks.length <= 100 && reports.length <= 100 && reviews.length <= 100,
    'Mỗi lần nhập tối đa 20 dự án, 100 việc, 100 báo cáo và 100 đánh giá; nên chia lô nhỏ.',
  );
  must_(projects.length + tasks.length + reports.length + reviews.length > 0, 'Không có dữ liệu nhập.');
  const seen = new Set();
  const unmatched = [];
  function oldId(type, id) {
    id = text_(id, 100, true);
    const key = type + ':' + id;
    must_(!seen.has(key), 'Mã cũ bị trùng trong tệp: ' + id);
    seen.add(key);
    return id;
  }
  function projectExists(id) {
    return (
      projects.some((x) => x.maCu === id) ||
      db.AnhXaDuLieuCu.some((m) => m.nguon === 'WINDOWS' && m.loaiDoiTuong === 'DuAn' && m.maCu === id)
    );
  }
  projects.forEach((x) => {
    oldId('DuAn', x.maCu);
    text_(x.tenDuAn, 250, true);
    dateRange_(x.ngayBatDau, x.hanHoanThanh);
  });
  tasks.forEach((x) => {
    oldId('CongViec', x.maCu);
    must_(projectExists(x.maDuAnCu), 'Không tìm thấy mã dự án cũ ' + x.maDuAnCu);
    text_(x.tenCongViec, 250, true);
    dateRange_(x.ngayBatDau, x.hanHoanThanh);
    numeric_(x.tienDo, 0, 100, 'Tiến độ');
    const matches = db.TaiKhoan.filter(
      (a) => active_(a) && normalizedName_(a.hoTen) === normalizedName_(x.nguoiPhuTrach),
    );
    if (matches.length !== 1)
      unmatched.push({
        maCu: x.maCu,
        tenCu: x.nguoiPhuTrach || '',
        lyDo: matches.length ? 'Trùng tên tài khoản' : 'Chưa khớp tài khoản',
      });
  });
  function taskExists(id) {
    return (
      tasks.some((t) => t.maCu === id) ||
      db.AnhXaDuLieuCu.some((m) => m.nguon === 'WINDOWS' && m.loaiDoiTuong === 'CongViec' && m.maCu === id)
    );
  }
  reports.forEach((x) => {
    oldId('BaoCaoTienDo', x.maCu);
    must_(taskExists(x.maCongViecCu), 'Không tìm thấy mã công việc cũ.');
    must_(validDate_(x.ngayBaoCao), 'Ngày báo cáo cũ không hợp lệ.');
    numeric_(x.tienDo, 0, 100, 'Tiến độ');
    if (x.thoiDiemGui) must_(!isNaN(Date.parse(x.thoiDiemGui)), 'Thời điểm gửi cũ không hợp lệ.');
    text_(x.ketQua, 5000, false);
  });
  reviews.forEach((x) => {
    oldId('DanhGia', x.maCu);
    must_(
      projectExists(x.maDuAnCu) && (!x.maCongViecCu || taskExists(x.maCongViecCu)),
      'Đánh giá thiếu liên kết dự án/công việc cũ.',
    );
    must_(validDate_(x.ngayDanhGia) && !isNaN(Date.parse(x.thoiDiem)), 'Ngày đánh giá cũ không hợp lệ.');
    must_(['TOT', 'DAT', 'CAN_CHU_Y', 'KHONG_DAT'].includes(x.mucDanhGia), 'Mức đánh giá cũ không hợp lệ.');
    text_(x.nhanXet, 5000, false);
    numeric_(x.tienDo, 0, 100, 'Tiến độ đánh giá');
  });
  return { projects: projects, tasks: tasks, reports: reports, reviews: reviews, unmatched: unmatched };
}
function legacyPreview_(a, p, id, db) {
  const data = legacyData_(a, p, db);
  return {
    soDuAn: data.projects.length,
    soCongViec: data.tasks.length,
    soBaoCao: data.reports.length,
    soDanhGia: data.reviews.length,
    chuaKhop: data.unmatched,
    daNhap: db.AnhXaDuLieuCu.filter((m) => m.nguon === 'WINDOWS').length,
  };
}
function legacyImport_(a, p, id, db) {
  const data = legacyData_(a, p, db);
  must_(p.xacNhan === true, 'Cần xem trước và xác nhận nhập.');
  const ops = [],
    mapping = new Map();
  db.AnhXaDuLieuCu.filter((m) => m.nguon === 'WINDOWS').forEach((m) =>
    mapping.set(m.loaiDoiTuong + ':' + m.maCu, m.maMoi),
  );
  const stamp = now_();
  let inserted = 0;
  function mapped(type, old) {
    return mapping.get(type + ':' + old);
  }
  function addMap(type, old, target, name, unmatched) {
    const m = {
      maAnhXa: DmgCrypto.digest('WINDOWS:' + type + ':' + old),
      nguon: 'WINDOWS',
      loaiDoiTuong: type,
      maCu: old,
      maMoi: target,
      tenCu: name || '',
      trangThai: unmatched ? 'CAN_DOI_CHIEU' : 'DA_NHAP',
      ghiChu: unmatched ? 'Cần gán tài khoản tại màn hình sửa công việc.' : '',
      ngayNhap: stamp,
    };
    mapping.set(type + ':' + old, target);
    ops.push(rowOp_('AnhXaDuLieuCu', m));
  }
  if (!db.PhongBan.some((d) => d.maPhongBan === 'PB_TDH'))
    ops.push(
      rowOp_('PhongBan', {
        maPhongBan: 'PB_TDH',
        tenPhongBan: 'Tự động hóa',
        trangThai: 'ACTIVE',
        ngayTao: stamp,
        ngayCapNhat: stamp,
        phienBan: 1,
      }),
    );
  data.projects.forEach((x) => {
    if (mapped('DuAn', x.maCu)) return;
    const target = uid_();
    const r = {
      maDuAn: target,
      kyHieuDuAn: 'CU_' + x.maCu,
      tenDuAn: x.tenDuAn,
      moTa: text_(x.moTa, 5000, false),
      mucTieu: '',
      ketQuaBanGiao: '',
      maPhongBanChuTri: 'PB_TDH',
      maTruongDuAn: a.maTaiKhoan,
      ngayBatDau: x.ngayBatDau,
      hanHoanThanh: x.hanHoanThanh,
      uuTien: 'BINH_THUONG',
      trangThai: 'DANG_THUC_HIEN',
      nguoiTao: '',
      ngayTao: stamp,
      ngayCapNhat: stamp,
      phienBan: 1,
    };
    ops.push(rowOp_('DuAn', r), auditOp_(a, 'IMPORT_LEGACY', 'DuAn', null, r, id));
    addMap('DuAn', x.maCu, target, x.tenDuAn, false);
    inserted++;
  });
  data.tasks.forEach((x) => {
    if (mapped('CongViec', x.maCu)) return;
    const target = uid_(),
      projectId = mapped('DuAn', x.maDuAnCu),
      proj = project_(db, projectId);
    const matches = db.TaiKhoan.filter(
      (a) => active_(a) && normalizedName_(a.hoTen) === normalizedName_(x.nguoiPhuTrach),
    );
    const owner = matches.length === 1 ? matches[0].maTaiKhoan : '';
    const r = {
      maCongViec: target,
      maDuAn: projectId,
      maHangMuc: '',
      tenCongViec: x.tenCongViec,
      moTa: text_(x.moTa, 5000, false),
      maPhongBanChuTri: 'PB_TDH',
      maNguoiPhuTrach: owner,
      maNguoiDuyet: proj ? proj.maTruongDuAn : a.maTaiKhoan,
      ngayBatDau: x.ngayBatDau,
      hanHoanThanh: x.hanHoanThanh,
      uuTien: ['THAP', 'BINH_THUONG', 'CAO', 'KHAN'].includes(x.uuTien) ? x.uuTien : 'BINH_THUONG',
      tienDo: Number(x.tienDo),
      trangThai:
        Number(x.tienDo) === 100 ? 'CHO_XAC_NHAN' : Number(x.tienDo) > 0 ? 'DANG_THUC_HIEN' : 'CHUA_BAT_DAU',
      lyDoCho: '',
      trongSo: 1,
      ngayXacNhanHoanThanh: '',
      nguoiXacNhanHoanThanh: '',
      nguoiTao: '',
      ngayTao: stamp,
      ngayCapNhat: stamp,
      phienBan: 1,
    };
    ops.push(rowOp_('CongViec', r), auditOp_(a, 'IMPORT_LEGACY', 'CongViec', null, r, id));
    addMap('CongViec', x.maCu, target, x.nguoiPhuTrach, !owner);
    if (
      owner &&
      !db.ThanhVienDuAn.some((m) => m.maDuAn === projectId && m.maTaiKhoan === owner) &&
      !ops.some(
        (o) => o.table === 'ThanhVienDuAn' && o.row.maDuAn === projectId && o.row.maTaiKhoan === owner,
      )
    )
      ops.push(
        rowOp_('ThanhVienDuAn', {
          maThanhVienDuAn: uid_(),
          maDuAn: projectId,
          maTaiKhoan: owner,
          vaiTroDuAn: 'MEMBER',
          phamViTrachNhiem: 'Nhập từ Windows',
          trangThai: 'ACTIVE',
          phienBan: 1,
        }),
      );
    inserted++;
  });
  data.reports.forEach((x) => {
    if (mapped('BaoCaoTienDo', x.maCu)) return;
    const target = uid_();
    const r = {
      maBaoCao: target,
      maCongViec: mapped('CongViec', x.maCongViecCu),
      maNguoiBaoCao: '',
      ngayBaoCao: x.ngayBaoCao,
      tienDo: Number(x.tienDo),
      ketQua: x.ketQua,
      vuongMac: text_(x.vuongMac, 5000, false),
      keHoachTiepTheo: text_(x.keHoachTiepTheo, 5000, false),
      ngayGui: x.thoiDiemGui ? new Date(x.thoiDiemGui).toISOString() : stamp,
      nguon: 'LEGACY',
      maCu: x.maCu,
    };
    ops.push(rowOp_('BaoCaoTienDo', r));
    addMap('BaoCaoTienDo', x.maCu, target, '', false);
    inserted++;
  });
  data.reviews.forEach((x) => {
    if (mapped('DanhGia', x.maCu)) return;
    const target = uid_();
    const r = {
      maDanhGia: target,
      maDuAn: mapped('DuAn', x.maDuAnCu),
      maCongViec: x.maCongViecCu ? mapped('CongViec', x.maCongViecCu) : '',
      maBaoCao: x.maBaoCaoCu ? mapped('BaoCaoTienDo', x.maBaoCaoCu) : '',
      maNguoiDanhGia: '',
      ngayDanhGia: x.ngayDanhGia,
      mucDanhGia: x.mucDanhGia,
      nhanXet: x.nhanXet,
      quyetDinh: 'NHAN_XET',
      ngayTao: new Date(x.thoiDiem).toISOString(),
      nguon: 'LEGACY',
      maCu: x.maCu,
      tienDoGhiNhan: Number(x.tienDo),
    };
    ops.push(rowOp_('DanhGia', r));
    addMap('DanhGia', x.maCu, target, '', false);
    inserted++;
  });
  const result = commit_(a, 'legacyImport', id, p, ops, {
    ok: true,
    daThem: inserted,
    chuaKhop: data.unmatched,
  });
  ops.forEach((op) => {
    const key = schemaDMG_()[op.table].split(',')[0];
    const i = db[op.table].findIndex((r) => r[key] === op.row[key]);
    if (i < 0) db[op.table].push(op.row);
    else db[op.table][i] = op.row;
  });
  return result;
}
function nhapDuLieuWindowsDMG() {
  requireOwner_();
  return importPreparedSnapshot_();
}
function importPreparedSnapshot_() {
  if (typeof legacySnapshotDMG_ !== 'function') {
    console.log('Không có bản sao Windows được chuẩn bị. Có thể nhập JSON từ mục Quản trị.');
    return;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    recoverPlans_();
    const db = database_(),
      a = db.TaiKhoan.find((a) => a.vaiTro === 'ADMIN' && active_(a));
    must_(a, 'Cần quản trị viên đang hoạt động để nhập dữ liệu.');
    const raw = normalizeWindows_(legacySnapshotDMG_()),
      start = Date.now();
    let processed = 0;
    const groups = [
      ['duAn', 'DuAn'],
      ['congViec', 'CongViec'],
      ['baoCao', 'BaoCaoTienDo'],
      ['danhGia', 'DanhGia'],
    ];
    for (const [key, type] of groups) {
      for (const row of raw[key] || []) {
        if (
          db.AnhXaDuLieuCu.some(
            (m) => m.nguon === 'WINDOWS' && m.loaiDoiTuong === type && m.maCu === row.maCu,
          )
        )
          continue;
        if (Date.now() - start > 210000) {
          console.log(
            'Đã nhập thêm ' +
              processed +
              ' bản ghi. Chạy lại nhapDuLieuWindowsDMG để tiếp tục; không tạo trùng.',
          );
          return;
        }
        const batch = { duAn: [], congViec: [], baoCao: [], danhGia: [], xacNhan: true };
        batch[key] = [row];
        legacyImport_(a, batch, 'legacy_boot_' + DmgCrypto.digest(type + ':' + row.maCu).slice(0, 32), db);
        processed++;
      }
    }
    console.log(
      'Đã đối chiếu bản sao Windows: ' +
        raw.duAn.length +
        ' dự án, ' +
        raw.congViec.length +
        ' công việc, ' +
        raw.baoCao.length +
        ' bản ghi tiến độ, ' +
        raw.danhGia.length +
        ' đánh giá.',
    );
    console.log(
      'Người phụ trách chưa khớp tài khoản cần được gán lại. Lịch sử LEGACY không có tác giả xác thực.',
    );
  } finally {
    lock.releaseLock();
  }
}
