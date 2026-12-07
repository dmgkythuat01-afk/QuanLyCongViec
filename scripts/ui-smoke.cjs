const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const fixture = {
  profile: {
    maTaiKhoan: 'A',
    hoTen: 'Nguyễn Minh Anh',
    vaiTro: 'ADMIN',
    maPhongBan: 'D1',
    batBuocDoiMatKhau: false,
  },
  homNay: '2026-12-07',
  phongBan: [
    { maPhongBan: 'D1', tenPhongBan: 'Tự động hóa', trangThai: 'ACTIVE' },
    { maPhongBan: 'D2', tenPhongBan: 'Cơ khí', trangThai: 'ACTIVE' },
    { maPhongBan: 'D3', tenPhongBan: 'IT', trangThai: 'ACTIVE' },
  ],
  taiKhoan: [
    {
      maTaiKhoan: 'A',
      hoTen: 'Nguyễn Minh Anh',
      tenDangNhap: 'admin',
      vaiTro: 'ADMIN',
      trangThai: 'ACTIVE',
      maPhongBan: 'D1',
      email: 'admin@example.com',
    },
    {
      maTaiKhoan: 'B',
      hoTen: 'Trần Quốc Bảo',
      vaiTro: 'EMPLOYEE',
      trangThai: 'ACTIVE',
      maPhongBan: 'D2',
      email: 'bao@example.com',
    },
  ],
  duAn: [
    {
      maDuAn: 'P',
      kyHieuDuAn: 'DMG-026',
      tenDuAn: 'Lắp đặt dây chuyền đóng chai',
      moTa: 'Phối hợp cơ khí, tự động hóa và IT để bàn giao dây chuyền vận hành ổn định.',
      mucTieu: 'Vận hành ổn định và đồng bộ dữ liệu',
      ketQuaBanGiao: 'Dây chuyền đã nghiệm thu',
      maTruongDuAn: 'A',
      maPhongBanChuTri: 'D1',
      ngayBatDau: '2026-11-01',
      hanHoanThanh: '2026-12-30',
      uuTien: 'CAO',
      trangThai: 'DANG_THUC_HIEN',
      phienBan: 1,
      coTheSua: true,
      thongKe: { tienDo: 65, tong: 4, hoanThanh: 1, choXacNhan: 1 },
    },
  ],
  congViec: [],
  thanhVienPhongBan: [
    {
      maThanhVienPhongBan: 'H',
      maTaiKhoan: 'A',
      maPhongBan: 'D1',
      vaiTroPhongBan: 'HEAD',
      trangThai: 'ACTIVE',
    },
  ],
  thanhVienDuAn: [
    { maThanhVienDuAn: 'M', maDuAn: 'P', maTaiKhoan: 'A', vaiTroDuAn: 'PROJECT_LEAD', trangThai: 'ACTIVE' },
    { maThanhVienDuAn: 'M2', maDuAn: 'P', maTaiKhoan: 'B', vaiTroDuAn: 'MEMBER', trangThai: 'ACTIVE' },
  ],
  phongBanDuAn: [
    { maDuAn: 'P', maPhongBan: 'D1', maDauMoi: 'A' },
    { maDuAn: 'P', maPhongBan: 'D2', maDauMoi: 'B' },
  ],
  hangMuc: [
    {
      maHangMuc: 'W',
      maDuAn: 'P',
      tenHangMuc: 'Tích hợp hệ thống',
      moTa: 'Thiết kế, lắp đặt và chạy thử',
      maNguoiPhuTrach: 'A',
      ngayBatDau: '2026-11-01',
      hanHoanThanh: '2026-12-30',
      trongSo: 1,
      trangThai: 'DANG_THUC_HIEN',
    },
  ],
  nguoiPhoiHop: [],
  phuThuoc: [],
  baoCao: [],
  danhGia: [],
  tep: [],
  thongBao: [
    {
      maThongBao: 'N',
      maNguoiNhan: 'A',
      maCongViec: 'T2',
      maDuAn: 'P',
      noiDung: 'Cần xác nhận hoàn thành: Thiết kế kết cấu gá đỡ',
      ngayTao: '2026-12-07T01:00:00Z',
      ngayDoc: '',
    },
  ],
  nhatKy: [],
  quyenXem: [],
  cauHinh: [
    { khoa: 'gioNhac', giaTri: '09:00,14:00' },
    { khoa: 'batNhacEmail', giaTri: 'true' },
  ],
};
const names = [
  'Lập trình PLC và kiểm tra liên động an toàn cho dây chuyền đóng chai',
  'Thiết kế kết cấu gá đỡ',
  'Kết nối dữ liệu sản xuất về SCADA và đối chiếu báo cáo vận hành',
  '<img src=x onerror="window.injected=true">',
];
fixture.congViec = names.map((n, i) => ({
  maCongViec: 'T' + (i + 1),
  maDuAn: 'P',
  maHangMuc: 'W',
  tenCongViec: n,
  moTa: 'Nội dung dài cần tự xuống dòng trên điện thoại. '.repeat(8),
  maPhongBanChuTri: i === 1 ? 'D2' : 'D1',
  maNguoiPhuTrach: i === 1 ? 'B' : 'A',
  maNguoiDuyet: 'A',
  ngayBatDau: '2026-12-01',
  hanHoanThanh: i === 2 ? '2026-12-05' : '2026-12-10',
  tienDo: [65, 100, 35, 0][i],
  trongSo: 1,
  trangThai: i === 1 ? 'CHO_XAC_NHAN' : 'DANG_THUC_HIEN',
  uuTien: 'CAO',
  phienBan: 1,
  coTheSua: true,
  coTheBaoCao: true,
  coTheDuyet: true,
}));
fixture.baoCao = [
  {
    maBaoCao: 'R',
    maCongViec: 'T1',
    maNguoiBaoCao: 'A',
    ngayBaoCao: '2026-12-07',
    ngayGui: '2026-12-07T01:00:00Z',
    tienDo: 65,
    ketQua: 'Hoàn tất kiểm tra tín hiệu đầu vào.',
    vuongMac: 'Chờ bàn giao cơ khí.',
    keHoachTiepTheo: 'Chạy thử liên động.',
    nguon: 'WEB',
  },
];
(async () => {
  fs.mkdirSync('artifacts', { recursive: true });
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
    await context.addInitScript((data) => {
      window.rpcCalls = [];
      function runner(success, failure) {
        return {
          withSuccessHandler(fn) {
            return runner(fn, failure);
          },
          withFailureHandler(fn) {
            return runner(success, fn);
          },
          apiDMG(r) {
            window.rpcCalls.push(r);
            setTimeout(() => {
              if (r.action === 'login') return success({ token: 'test-token-'.repeat(8) });
              if (r.action === 'bootstrap') return success(data);
              if (r.action === 'periodReport')
                return success({
                  tuNgay: '2026-12-07',
                  denNgay: '2026-12-13',
                  thoiDiemChot: '2026-12-13T16:59:59Z',
                  denHan: data.congViec,
                  hoanThanh: [],
                  quaHan: [data.congViec[2]],
                  dangCho: [],
                  baoCao: data.baoCao,
                  danhGia: [],
                  chuaBaoCao: [],
                  khongCoLichSu: 0,
                });
              if (r.action === 'listBackups') return success([]);
              return success({ ok: true });
            }, 0);
          },
        };
      }
      window.google = { script: { run: runner() } };
    }, fixture);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('https://dmg.test/**', (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: fs.readFileSync('apps-script/Index.html', 'utf8'),
      }),
    );
    await page.goto('https://dmg.test/');
    await page.locator('[name=tenDangNhap]').fill('admin');
    await page.locator('[name=matKhau]').fill('TestPassword123!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.locator('#app').waitFor({ state: 'visible' });
    await page.locator('h1').filter({ hasText: 'Tổng quan' }).waitFor();
    assert.equal(await page.evaluate(() => window.injected), undefined, 'stored HTML must stay text');
    assert.ok(await page.getByText(names[3], { exact: true }).isVisible());
    await page.screenshot({ path: 'artifacts/ui-desktop.png', fullPage: true });
    await page.getByRole('button', { name: 'Chi tiết', exact: true }).first().click();
    await page.locator('dialog').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Sửa công việc', exact: true }).click();
    assert.ok(!(await page.locator('dialog').textContent()).includes('null'));
    await page.getByRole('button', { name: 'Hủy', exact: true }).click();
    for (const target of ['projects', 'timeline', 'reports', 'notifications', 'people', 'admin']) {
      await page.evaluate((p) => nav(p), target);
      await page.waitForTimeout(30);
    }
    for (const tab of ['departments', 'grants', 'settings', 'data', 'audit']) {
      await page.evaluate((t) => {
        S.adminTab = t;
        render();
      }, tab);
      await page.waitForTimeout(20);
    }
    await page.evaluate(() => {
      S.page = 'projects';
      render();
    });
    await page.getByRole('button', { name: 'Lắp đặt dây chuyền đóng chai', exact: true }).click();
    await page.getByRole('button', { name: '+ Công việc', exact: true }).click();
    await page.getByRole('button', { name: 'Hủy', exact: true }).click();
    await page.evaluate(() => {
      S.page = 'reports';
      render();
    });
    await page.getByRole('button', { name: 'Xem báo cáo', exact: true }).click();
    await page.getByRole('heading', { name: 'Việc đến hạn trong kỳ', exact: true }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => nav('home'));
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'artifacts/ui-mobile.png', fullPage: true });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      'mobile layout overflows',
    );
    await page.getByRole('button', { name: 'Chi tiết', exact: true }).first().click();
    await page.screenshot({ path: 'artifacts/ui-mobile-detail.png' });
    assert.ok(
      await page.evaluate(() => document.querySelector('dialog').scrollWidth <= window.innerWidth),
      'dialog overflows',
    );
    await page.getByRole('button', { name: '×', exact: true }).click();
    await page.locator('#menu').click();
    await page.locator('#nav').getByRole('button', { name: 'Việc của tôi', exact: false }).click();
    assert.ok(await page.getByRole('heading', { name: 'Việc của tôi', exact: true }).isVisible());
    assert.deepEqual(errors, []);
    console.log(
      'UI smoke passed: desktop/mobile, navigation, dialogs, reports, stored HTML safety; screenshots in artifacts/.',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
