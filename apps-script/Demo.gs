/** Add a small, isolated demo dataset; callers must be the owner or a temporary seed capability. */
function seedDemoDMG_(passwords) {
  const original = '1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0';
  must_(sheetId_() === original, 'Dữ liệu demo chỉ được thêm vào file Sheets gốc đã chỉ định.');
  initializeSchema_();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    recoverPlans_();
    const db = database_(),
      requestId = 'DMG_DEMO_SEED_V1_REQUEST';
    const result = {
      projectId: 'DMG_DEMO_PROJECT_V1',
      accounts: ['test.truongduan', 'test.nhanvien', 'test.xem'],
      taskCount: 4,
      sheetId: original,
    };
    if (db.YeuCauGhi.some((r) => r.maYeuCau === requestId && r.trangThai === 'DA_XONG')) return result;
    const people = [
      {
        key: 'lead',
        id: 'DMG_DEMO_ACCOUNT_LEAD',
        username: 'test.truongduan',
        name: '[DEMO] Trưởng dự án',
        dept: 'PB_TDH',
        role: 'EMPLOYEE',
        departmentRole: 'MEMBER',
        projectRole: 'PROJECT_LEAD',
      },
      {
        key: 'employee',
        id: 'DMG_DEMO_ACCOUNT_EMPLOYEE',
        username: 'test.nhanvien',
        name: '[DEMO] Nhân viên cơ khí',
        dept: 'PB_CK',
        role: 'EMPLOYEE',
        departmentRole: 'MEMBER',
        projectRole: 'MEMBER',
      },
      {
        key: 'viewer',
        id: 'DMG_DEMO_ACCOUNT_VIEWER',
        username: 'test.xem',
        name: '[DEMO] Người xem báo cáo',
        dept: 'PB_IT',
        role: 'VIEWER',
        departmentRole: 'MEMBER',
        projectRole: 'VIEWER',
      },
    ];
    people.forEach((p) => {
      must_(
        !db.TaiKhoan.some((a) => a.tenDangNhap === p.username || a.maTaiKhoan === p.id),
        'Tài khoản demo đã tồn tại; không tự ghi đè mật khẩu hoặc dữ liệu.',
      );
      must_(
        passwords &&
          typeof passwords[p.key] === 'string' &&
          passwords[p.key].length >= 12 &&
          passwords[p.key].length <= 128,
        'Cần mật khẩu test riêng từ 12–128 ký tự.',
      );
    });
    const today = today_(),
      stamp = now_();
    const day = (offset) => {
      const d = new Date(today + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + offset);
      return d.toISOString().slice(0, 10);
    };
    const created = new Date(day(-7) + 'T08:00:00+07:00').toISOString();
    const lead = people[0].id,
      employee = people[1].id,
      projectId = result.projectId;
    const actor = { maTaiKhoan: lead, vaiTro: 'EMPLOYEE', trangThai: 'ACTIVE' };
    const ops = [];
    function add(table, row) {
      ops.push(rowOp_(table, row));
    }
    [
      ['PB_TDH', 'Tự động hóa'],
      ['PB_CK', 'Cơ khí'],
      ['PB_IT', 'IT'],
    ].forEach((d) => {
      if (!db.PhongBan.some((r) => r.maPhongBan === d[0]))
        add('PhongBan', {
          maPhongBan: d[0],
          tenPhongBan: d[1],
          trangThai: 'ACTIVE',
          ngayTao: stamp,
          ngayCapNhat: stamp,
          phienBan: 1,
        });
    });
    people.forEach((p) => {
      const account = {
        maTaiKhoan: p.id,
        tenDangNhap: p.username,
        email: '',
        hoTen: p.name,
        maPhongBan: p.dept,
        vaiTro: p.role,
        trangThai: 'ACTIVE',
        ngayTao: stamp,
        ngayCapNhat: stamp,
        phienBan: 1,
      };
      add('TaiKhoan', account);
      add('ThongTinDangNhap', credential_(p.id, passwords[p.key], false));
      add('ThanhVienPhongBan', {
        maThanhVienPhongBan: 'DMG_DEMO_DEPT_MEMBER_' + p.key,
        maPhongBan: p.dept,
        maTaiKhoan: p.id,
        vaiTroPhongBan: p.departmentRole,
        trangThai: 'ACTIVE',
      });
      add('ThanhVienDuAn', {
        maThanhVienDuAn: 'DMG_DEMO_PROJECT_MEMBER_' + p.key,
        maDuAn: projectId,
        maTaiKhoan: p.id,
        vaiTroDuAn: p.projectRole,
        phamViTrachNhiem: 'Dữ liệu mẫu để thử ứng dụng',
        trangThai: 'ACTIVE',
        phienBan: 1,
      });
      ops.push(auditOp_(actor, 'SEED_DEMO', 'TaiKhoan', null, account, requestId));
    });
    const project = {
      maDuAn: projectId,
      kyHieuDuAn: 'DEMO-QLCV-001',
      tenDuAn: '[DEMO] Lắp đặt dây chuyền đóng chai',
      moTa: 'Dự án mẫu để thử phối hợp giữa Tự động hóa, Cơ khí và IT. Có thể sửa các công việc DEMO để thử ứng dụng.',
      mucTieu: 'Thử giao việc, báo cáo tiến độ và duyệt hoàn thành.',
      ketQuaBanGiao: 'Một vòng báo cáo và xác nhận hoàn thành mẫu.',
      maPhongBanChuTri: 'PB_TDH',
      maTruongDuAn: lead,
      ngayBatDau: day(-7),
      hanHoanThanh: day(14),
      uuTien: 'CAO',
      trangThai: 'DANG_THUC_HIEN',
      nguoiTao: lead,
      ngayTao: created,
      ngayCapNhat: stamp,
      phienBan: 1,
    };
    add('DuAn', project);
    ops.push(auditOp_(actor, 'SEED_DEMO', 'DuAn', null, project, requestId));
    people.forEach((p) =>
      add('PhongBanDuAn', {
        maPhongBanDuAn: 'DMG_DEMO_PROJECT_DEPT_' + p.key,
        maDuAn: projectId,
        maPhongBan: p.dept,
        maDauMoi: p.key === 'lead' ? lead : '',
        vaiTroPhongBan: p.key === 'lead' ? 'CHU_TRI' : 'PHOI_HOP',
        trangThai: 'ACTIVE',
      }),
    );
    [
      ['MECH', 'Cơ khí', employee],
      ['AUTO', 'Điện và tự động hóa', lead],
    ].forEach((w) =>
      add('HangMuc', {
        maHangMuc: 'DMG_DEMO_PACKAGE_' + w[0],
        maDuAn: projectId,
        tenHangMuc: '[DEMO] ' + w[1],
        moTa: 'Hạng mục mẫu',
        maNguoiPhuTrach: w[2],
        ngayBatDau: day(-7),
        hanHoanThanh: day(7),
        trongSo: 1,
        trangThai: 'DANG_THUC_HIEN',
        phienBan: 1,
      }),
    );
    const tasks = [
      {
        id: 'ACTIVE',
        title: 'Lắp đặt cụm gá cơ khí',
        owner: employee,
        dept: 'PB_CK',
        pkg: 'MECH',
        progress: 40,
        status: 'DANG_THUC_HIEN',
        due: 3,
      },
      {
        id: 'OVERDUE',
        title: 'Hoàn thiện chương trình PLC',
        owner: lead,
        dept: 'PB_TDH',
        pkg: 'AUTO',
        progress: 70,
        status: 'DANG_THUC_HIEN',
        due: -1,
      },
      {
        id: 'WAITING',
        title: 'Kiểm tra kích thước khung máy',
        owner: employee,
        dept: 'PB_CK',
        pkg: 'MECH',
        progress: 100,
        status: 'CHO_XAC_NHAN',
        due: 0,
      },
      {
        id: 'DONE',
        title: 'Bàn giao bản vẽ lắp đặt',
        owner: lead,
        dept: 'PB_TDH',
        pkg: 'AUTO',
        progress: 100,
        status: 'HOAN_THANH',
        due: -2,
      },
    ];
    tasks.forEach((t) => {
      const row = {
        maCongViec: 'DMG_DEMO_TASK_' + t.id,
        maDuAn: projectId,
        maHangMuc: 'DMG_DEMO_PACKAGE_' + t.pkg,
        tenCongViec: '[DEMO] ' + t.title,
        moTa: 'Công việc mẫu. Thử mở chi tiết, gửi báo cáo, cập nhật vướng mắc hoặc xác nhận hoàn thành.',
        maPhongBanChuTri: t.dept,
        maNguoiPhuTrach: t.owner,
        maNguoiDuyet: lead,
        ngayBatDau: day(-7),
        hanHoanThanh: day(t.due),
        uuTien: t.id === 'OVERDUE' ? 'CAO' : 'BINH_THUONG',
        tienDo: t.progress,
        trangThai: t.status,
        lyDoCho: '',
        vuongMac: t.id === 'OVERDUE' ? '[DEMO] Cần bổ sung tín hiệu đầu vào.' : '',
        hoTroCanThiet: '',
        huongXuLy: '',
        trongSo: 1,
        ngayXacNhanHoanThanh: t.id === 'DONE' ? stamp : '',
        nguoiXacNhanHoanThanh: t.id === 'DONE' ? lead : '',
        nguoiTao: lead,
        ngayTao: created,
        ngayCapNhat: stamp,
        phienBan: 1,
      };
      add('CongViec', row);
      ops.push(auditOp_(actor, 'SEED_DEMO', 'CongViec', null, row, requestId, created));
      add('BaoCaoTienDo', {
        maBaoCao: 'DMG_DEMO_REPORT_' + t.id,
        maCongViec: row.maCongViec,
        maNguoiBaoCao: t.owner,
        ngayBaoCao: today,
        tienDo: t.progress,
        ketQua:
          '[DEMO] ' +
          (t.id === 'WAITING'
            ? 'Đã kiểm tra, đề nghị xác nhận.'
            : t.id === 'DONE'
              ? 'Đã bàn giao bản vẽ.'
              : 'Đã hoàn thành một phần công việc mẫu.'),
        vuongMac: row.vuongMac,
        keHoachTiepTheo: t.status === 'HOAN_THANH' ? '' : '[DEMO] Tiếp tục theo kế hoạch.',
        ngayGui: stamp,
        nguon: 'DEMO',
        maCu: '',
      });
    });
    add('NguoiPhoiHop', {
      maNguoiPhoiHop: 'DMG_DEMO_COLLAB_ACTIVE',
      maCongViec: 'DMG_DEMO_TASK_ACTIVE',
      maTaiKhoan: lead,
      vaiTroPhoiHop: 'COORDINATOR',
      trangThai: 'ACTIVE',
    });
    add('NguoiPhoiHop', {
      maNguoiPhoiHop: 'DMG_DEMO_COLLAB_OVERDUE',
      maCongViec: 'DMG_DEMO_TASK_OVERDUE',
      maTaiKhoan: employee,
      vaiTroPhoiHop: 'COORDINATOR',
      trangThai: 'ACTIVE',
    });
    add('PhuThuocCongViec', {
      maPhuThuoc: 'DMG_DEMO_DEPENDENCY',
      maCongViec: 'DMG_DEMO_TASK_ACTIVE',
      maCongViecTienQuyet: 'DMG_DEMO_TASK_DONE',
      dieuKienBanGiao: '[DEMO] Nhận bản vẽ đã bàn giao.',
      trangThai: 'ACTIVE',
    });
    add('DanhGia', {
      maDanhGia: 'DMG_DEMO_REVIEW_DONE',
      maDuAn: projectId,
      maCongViec: 'DMG_DEMO_TASK_DONE',
      maBaoCao: 'DMG_DEMO_REPORT_DONE',
      maNguoiDanhGia: lead,
      ngayDanhGia: today,
      mucDanhGia: 'DAT',
      nhanXet: '[DEMO] Bản vẽ đạt yêu cầu mẫu.',
      quyetDinh: 'DUYET',
      ngayTao: stamp,
      nguon: 'DEMO',
      maCu: '',
      tienDoGhiNhan: 100,
    });
    [lead, employee].forEach((person, i) =>
      add('ThongBao', {
        maThongBao: 'DMG_DEMO_NOTIFICATION_' + i,
        maNguoiNhan: person,
        loai: i ? 'PHAN_CONG' : 'CHO_XAC_NHAN',
        maDuAn: projectId,
        maCongViec: i ? 'DMG_DEMO_TASK_ACTIVE' : 'DMG_DEMO_TASK_WAITING',
        noiDung:
          '[DEMO] ' +
          (i ? 'Bạn có công việc mới để thử báo cáo.' : 'Có công việc chờ bạn xác nhận hoàn thành.'),
        ngayTao: stamp,
        ngayDoc: '',
        ngayGuiEmail: '',
        khoaChongTrung: 'DMG_DEMO_NOTIFICATION_' + i,
        trangThaiEmail: 'SUPPRESSED',
        soLanGui: 0,
        lanThuCuoi: '',
      }),
    );
    return commit_(actor, 'SEED_DEMO', requestId, { version: 1 }, ops, result);
  } finally {
    lock.releaseLock();
  }
}

function taoDuLieuMauDMG() {
  requireOwner_();
  const password = 'DMG-' + uid_().replace(/-/g, '').slice(0, 18) + '!7';
  const existed =
    book_().getSheetByName('YeuCauGhi') &&
    readTable_('YeuCauGhi').some(
      (r) => r.maYeuCau === 'DMG_DEMO_SEED_V1_REQUEST' && r.trangThai === 'DA_XONG',
    );
  const result = seedDemoDMG_({ lead: password, employee: password, viewer: password });
  console.log(JSON.stringify(result));
  if (!existed) console.log('Mật khẩu test cho ba tài khoản (không chia sẻ công khai): ' + password);
  else console.log('Đã có dữ liệu demo; giữ nguyên mật khẩu và tiến độ hiện có.');
}
