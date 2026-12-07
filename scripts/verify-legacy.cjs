const assert = require('node:assert/strict');
const f = require('../tests/server-fixture.cjs')();
if (typeof f.ctx.legacySnapshotDMG_ !== 'function')
  throw Error('Prepare the private Windows snapshot first.');
const a = {
  maTaiKhoan: 'VERIFY_ADMIN',
  vaiTro: 'ADMIN',
  trangThai: 'ACTIVE',
  hoTen: 'Quản trị DMG',
  maPhongBan: 'PB_TDH',
};
f.seed('TaiKhoan', [a]);
const normalized = f.ctx.normalizeWindows_(f.ctx.legacySnapshotDMG_());
f.ctx.importPreparedSnapshot_();
const db = f.ctx.database_();
assert.equal(db.DuAn.length, normalized.duAn.length);
assert.equal(db.CongViec.length, normalized.congViec.length);
assert.equal(db.BaoCaoTienDo.length, normalized.baoCao.length);
assert.equal(db.DanhGia.length, normalized.danhGia.length);
for (const src of normalized.congViec) {
  const m = db.AnhXaDuLieuCu.find((m) => m.loaiDoiTuong === 'CongViec' && m.maCu === src.maCu);
  const t = db.CongViec.find((t) => t.maCongViec === m.maMoi);
  assert.equal(t.uuTien, src.uuTien);
  assert.equal(t.tienDo, src.tienDo);
  assert.equal(t.ngayBatDau, src.ngayBatDau);
  assert.equal(t.hanHoanThanh, src.hanHoanThanh);
}
for (const r of db.BaoCaoTienDo) {
  assert.equal(r.nguon, 'LEGACY');
  assert.equal(r.maNguoiBaoCao, '');
}
for (const r of db.DanhGia) {
  assert.equal(r.nguon, 'LEGACY');
  assert.equal(r.maNguoiDanhGia, '');
}
f.ctx.importPreparedSnapshot_();
const again = f.ctx.database_();
for (const table of ['DuAn', 'CongViec', 'BaoCaoTienDo', 'DanhGia', 'AnhXaDuLieuCu'])
  assert.equal(again[table].length, db[table].length);
console.log(
  JSON.stringify({
    projects: db.DuAn.length,
    tasks: db.CongViec.length,
    progressHistory: db.BaoCaoTienDo.length,
    reviews: db.DanhGia.length,
    idempotent: true,
    unverifiedAuthorsPreserved: true,
  }),
);
