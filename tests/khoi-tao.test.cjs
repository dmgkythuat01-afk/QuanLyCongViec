const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../apps-script/KhoiTao.gs'), 'utf8');

function fixture(initial = {}) {
  const sheets = new Map();
  const style = {
    setBackground() {
      return this;
    },
    setFontColor() {
      return this;
    },
    setFontWeight() {
      return this;
    },
    setWrap() {
      return this;
    },
  };
  function make(rows) {
    return {
      rows: rows.map((r) => [...r]),
      getLastRow() {
        return this.rows.length;
      },
      getLastColumn() {
        return Math.max(0, ...this.rows.map((r) => r.length));
      },
      getMaxColumns() {
        return 26;
      },
      insertColumnsAfter() {},
      setFrozenRows() {},
      setColumnWidths() {},
      getRange(row, col, height, width) {
        const sheet = this;
        return {
          ...style,
          getDisplayValues() {
            return Array.from({ length: height }, (_, y) =>
              Array.from({ length: width }, (_, x) => String(sheet.rows[row - 1 + y]?.[col - 1 + x] ?? '')),
            );
          },
          setValues(values) {
            assert.equal(values.length, height);
            values.forEach((r, y) => {
              assert.equal(r.length, width);
              const target = (sheet.rows[row - 1 + y] ||= []);
              r.forEach((v, x) => (target[col - 1 + x] = v));
            });
            return this;
          },
        };
      },
    };
  }
  for (const [name, rows] of Object.entries(initial)) sheets.set(name, make(rows));
  let released = false;
  let openedId;
  const ss = {
    getSheetByName: (name) => sheets.get(name),
    insertSheet(name) {
      assert.ok(!sheets.has(name));
      const s = make([]);
      sheets.set(name, s);
      return s;
    },
    setSpreadsheetTimeZone(zone) {
      assert.equal(zone, 'Asia/Ho_Chi_Minh');
    },
    getUrl: () => 'test',
  };
  const context = vm.createContext({
    console: { log() {} },
    requireOwner_() {},
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    LockService: {
      getScriptLock: () => ({
        waitLock() {},
        releaseLock() {
          released = true;
        },
      }),
    },
    SpreadsheetApp: {
      openById(id) {
        openedId = id;
        return ss;
      },
      flush() {},
    },
  });
  vm.runInContext(source, context);
  return {
    sheets,
    run: () => context.khoiTaoBangDuLieuDMG(),
    released: () => released,
    openedId: () => openedId,
  };
}

test('creates 24 tables in the authorized spreadsheet and requires reporting seven days', () => {
  const f = fixture();
  f.run();
  assert.equal(f.openedId(), '1y7wjTDNpKCSTxY0gYy9Bl0F4QA5IDz7-IZmHenZVyz0');
  assert.equal(f.sheets.size, 24);
  for (const [name, sheet] of f.sheets) {
    assert.match(name, /^[A-Za-z]+$/);
    sheet.rows[0].forEach((h) => assert.match(h, /^[A-Za-z]+$/));
  }
  const config = Object.fromEntries(
    f.sheets
      .get('CauHinh')
      .rows.slice(1)
      .map((r) => [r[0], r[1]]),
  );
  assert.equal(config.baoCaoCuoiTuanBatBuoc, 'true');
  assert.equal(config.ngayBaoCaoTrongTuan, '1,2,3,4,5,6,7');
  assert.ok(f.released());
});

test('a repeated run preserves existing rows, configuration and unrelated tabs', () => {
  const f = fixture({ GhiChuCu: [['Du lieu cu'], ['Giu nguyen']] });
  f.run();
  const dept = f.sheets.get('PhongBan');
  dept.rows.push(['PB01', 'Tu dong hoa', 'ACTIVE']);
  const config = f.sheets.get('CauHinh');
  config.rows.find((r) => r[0] === 'gioNhac')[1] = '08:00,15:00';
  const before = JSON.stringify([...f.sheets].map(([name, s]) => [name, s.rows]));
  f.run();
  assert.equal(JSON.stringify([...f.sheets].map(([name, s]) => [name, s.rows])), before);
});

test('conflicting headers abort before changing any sheet and release the lock', () => {
  const f = fixture({ CongViec: [['tieuDeKhac'], ['du lieu can giu']] });
  assert.throws(f.run, /Tieu de khong khop/);
  assert.equal(f.sheets.size, 1);
  assert.deepEqual(f.sheets.get('CongViec').rows, [['tieuDeKhac'], ['du lieu can giu']]);
  assert.ok(f.released());
});

test('appends missing trailing headers without moving existing identifiers', () => {
  const f = fixture({
    PhongBan: [
      ['maPhongBan', 'tenPhongBan'],
      ['PB01', 'IT'],
    ],
  });
  f.run();
  assert.equal(f.sheets.get('PhongBan').rows[0].length, 6);
  assert.deepEqual(f.sheets.get('PhongBan').rows[1], ['PB01', 'IT']);
});
