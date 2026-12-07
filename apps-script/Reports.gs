function periodRange_(kind, date) {
  must_(validDate_(date), 'Ngày chọn kỳ không hợp lệ.');
  const d = new Date(date + 'T00:00:00Z');
  if (kind === 'THANG')
    return {
      tuNgay: date.slice(0, 7) + '-01',
      denNgay: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10),
    };
  must_(kind === 'TUAN', 'Loại kỳ không hợp lệ.');
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - day + 1);
  const start = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 6);
  return { tuNgay: start, denNgay: d.toISOString().slice(0, 10) };
}
function endOfDay_(date) {
  return new Date(date + 'T23:59:59.999+07:00').toISOString();
}
function historicalTasks_(db, end) {
  const cutoff = endOfDay_(end);
  const latest = {};
  (db.NhatKyThaoTac || [])
    .filter((e) => e.loaiDoiTuong === 'CongViec' && e.ngayTao <= cutoff)
    .sort((a, b) => a.ngayTao.localeCompare(b.ngayTao))
    .forEach((e) => {
      latest[e.maDoiTuong] = JSON.parse(e.duLieuSau);
    });
  return (db.CongViec || []).map((t) => latest[t.maCongViec] || null).filter(Boolean);
}
function periodReport_(a, p, id, db) {
  const range = periodRange_(p.loaiKy || 'TUAN', p.ngay || today_());
  const cutoff = endOfDay_(range.denNgay),
    start = range.tuNgay + 'T00:00:00+07:00';
  const startIso = new Date(start).toISOString();
  const current = db.CongViec.filter((t) => canSeeTask_(a, t, db));
  const ids = new Set(current.map((t) => t.maCongViec));
  const filter = (t) =>
    (!p.maDuAn || t.maDuAn === p.maDuAn) &&
    (!p.maPhongBan || t.maPhongBanChuTri === p.maPhongBan) &&
    (!p.maNguoiPhuTrach || t.maNguoiPhuTrach === p.maNguoiPhuTrach);
  const historical = historicalTasks_(db, range.denNgay).filter(
    (t) => ids.has(t.maCongViec) && canSeeTask_(a, t, db) && filter(t),
  );
  const selected = new Set(current.filter(filter).map((t) => t.maCongViec));
  const reports = db.BaoCaoTienDo.filter(
    (r) => selected.has(r.maCongViec) && r.ngayGui >= startIso && r.ngayGui <= cutoff,
  );
  const visibleProjects = new Set(
    db.DuAn.filter(
      (project) =>
        canSeeProject_(a, project, db) &&
        (!p.maDuAn || project.maDuAn === p.maDuAn) &&
        (!p.maPhongBan ||
          project.maPhongBanChuTri === p.maPhongBan ||
          db.PhongBanDuAn.some(
            (d) => d.maDuAn === project.maDuAn && d.maPhongBan === p.maPhongBan && d.trangThai !== 'INACTIVE',
          )),
    ).map((project) => project.maDuAn),
  );
  const reviews = db.DanhGia.filter(
    (r) =>
      (r.maCongViec ? selected.has(r.maCongViec) : visibleProjects.has(r.maDuAn) && !p.maNguoiPhuTrach) &&
      r.ngayTao >= startIso &&
      r.ngayTao <= cutoff,
  );
  const end = range.denNgay < today_() ? range.denNgay : today_();
  const missing = [];
  for (let date = range.tuNgay; date <= end;) {
    const dayState = historicalTasks_(db, date).filter(
      (t) =>
        selected.has(t.maCongViec) &&
        t.maNguoiPhuTrach &&
        t.ngayBatDau <= date &&
        !['HOAN_THANH', 'HUY'].includes(t.trangThai),
    );
    dayState.forEach((t) => {
      if (
        !db.BaoCaoTienDo.some(
          (r) =>
            r.nguon !== 'LEGACY' &&
            r.maCongViec === t.maCongViec &&
            r.maNguoiBaoCao === t.maNguoiPhuTrach &&
            r.ngayBaoCao === date &&
            r.ngayGui <= cutoff,
        )
      )
        missing.push({
          maCongViec: t.maCongViec,
          tenCongViec: t.tenCongViec,
          maNguoiPhuTrach: t.maNguoiPhuTrach,
          ngay: date,
        });
    });
    const next = new Date(date + 'T00:00:00Z');
    next.setUTCDate(next.getUTCDate() + 1);
    date = next.toISOString().slice(0, 10);
  }
  return {
    tuNgay: range.tuNgay,
    denNgay: range.denNgay,
    thoiDiemChot: cutoff,
    denHan: historical.filter((t) => t.hanHoanThanh >= range.tuNgay && t.hanHoanThanh <= range.denNgay),
    hoanThanh: historical.filter(
      (t) =>
        t.trangThai === 'HOAN_THANH' &&
        t.ngayXacNhanHoanThanh >= startIso &&
        t.ngayXacNhanHoanThanh <= cutoff,
    ),
    quaHan: historical.filter((t) => overdue_(t, end)),
    dangCho: historical.filter((t) => t.trangThai === 'DANG_CHO'),
    baoCao: reports,
    danhGia: reviews,
    chuaBaoCao: missing,
    vuongMac: reports.filter((r) => r.vuongMac),
    keHoach: reports.filter((r) => r.keHoachTiepTheo),
    khongCoLichSu: current
      .filter(filter)
      .filter((t) => !historical.some((h) => h.maCongViec === t.maCongViec) && t.ngayBatDau <= range.denNgay)
      .length,
  };
}
function exportReport_(a, p, id, db) {
  const r = periodReport_(a, p, id, db);
  must_(['XLSX', 'PDF'].includes(p.dinhDang), 'Định dạng không hợp lệ.');
  const label = (table, key, id, field) => {
    const row = db[table].find((x) => x[key] === id);
    return row ? row[field] : id;
  };
  const rows = [
    ['BÁO CÁO CÔNG VIỆC DMG', r.tuNgay + ' – ' + r.denNgay, '', '', '', '', ''],
    [
      'Nhóm',
      'Dự án / Ngày',
      'Công việc / Người báo cáo',
      'Phụ trách / Tiến độ',
      'Tiến độ / Kết quả',
      'Trạng thái / Vướng mắc',
      'Hạn / Kế hoạch',
    ],
  ];
  [
    ['Đến hạn', r.denHan],
    ['Hoàn thành trong kỳ', r.hoanThanh],
    ['Quá hạn', r.quaHan],
    ['Đang chờ', r.dangCho],
  ].forEach((group) =>
    group[1].forEach((t) =>
      rows.push([
        group[0],
        label('DuAn', 'maDuAn', t.maDuAn, 'tenDuAn'),
        t.tenCongViec,
        label('TaiKhoan', 'maTaiKhoan', t.maNguoiPhuTrach, 'hoTen'),
        t.tienDo,
        t.trangThai,
        t.hanHoanThanh,
      ]),
    ),
  );
  r.baoCao.forEach((x) =>
    rows.push([
      'Báo cáo',
      x.ngayBaoCao,
      label('TaiKhoan', 'maTaiKhoan', x.maNguoiBaoCao, 'hoTen'),
      x.tienDo,
      x.ketQua,
      x.vuongMac,
      x.keHoachTiepTheo,
    ]),
  );
  r.danhGia.forEach((x) =>
    rows.push([
      'Đánh giá',
      x.ngayDanhGia,
      label('TaiKhoan', 'maTaiKhoan', x.maNguoiDanhGia, 'hoTen'),
      x.mucDanhGia,
      x.nhanXet,
      x.quyetDinh,
      '',
    ]),
  );
  r.chuaBaoCao.forEach((x) =>
    rows.push([
      'Chưa báo cáo',
      x.ngay,
      x.tenCongViec,
      label('TaiKhoan', 'maTaiKhoan', x.maNguoiPhuTrach, 'hoTen'),
      '',
      '',
      '',
    ]),
  );
  must_(rows.length <= 2000, 'Báo cáo quá lớn. Hãy lọc theo dự án hoặc phòng ban.');
  const temp = SpreadsheetApp.create('DMG_Xuat_' + uid_());
  try {
    const sheet = temp.getSheets()[0];
    sheet
      .getRange(1, 1, rows.length, 7)
      .setValues(rows.map((row) => row.map(safeCell_)))
      .setWrap(true);
    sheet.setFrozenRows(2);
    sheet.setColumnWidths(1, 7, 180);
    sheet.getRange(1, 1, 2, 7).setFontWeight('bold');
    SpreadsheetApp.flush();
    const suffix = p.dinhDang === 'PDF' ? 'pdf' : 'xlsx';
    const url =
      'https://docs.google.com/spreadsheets/d/' +
      temp.getId() +
      '/export?format=' +
      suffix +
      '&portrait=false&fitw=true&gridlines=false';
    let response;
    for (let attempt = 0; attempt < 3; attempt++) {
      response = UrlFetchApp.fetch(url, {
        headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
        muteHttpExceptions: true,
      });
      if (response.getResponseCode() === 200) break;
      Utilities.sleep(500 * (attempt + 1));
    }
    must_(response.getResponseCode() === 200, 'Google chưa xuất được báo cáo. Vui lòng thử lại.');
    return {
      tenTep: 'DMG_BaoCao_' + r.tuNgay + '_' + r.denNgay + '.' + suffix,
      mimeType:
        p.dinhDang === 'PDF'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      base64: Utilities.base64Encode(response.getBlob().getBytes()),
    };
  } finally {
    DriveApp.getFileById(temp.getId()).setTrashed(true);
  }
}
