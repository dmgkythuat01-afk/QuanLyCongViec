const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
module.exports = function fixture() {
  const sheets = new Map(),
    props = new Map(),
    books = new Map();
  let failTable = '';
  function make(name, target = sheets) {
    const s = {
      rows: [],
      getLastRow() {
        return this.rows.length;
      },
      getLastColumn() {
        return Math.max(0, ...this.rows.map((r) => r.length));
      },
      getMaxColumns: () => 60,
      getMaxRows: () => 1000,
      insertColumnsAfter() {},
      setFrozenRows() {},
      setColumnWidths() {},
      getDataRange() {
        return this.getRange(1, 1, Math.max(1, this.rows.length), Math.max(1, this.getLastColumn()));
      },
      getRange(row, col, height, width) {
        return {
          setNumberFormat() {
            return this;
          },
          getValues() {
            return Array.from({ length: height }, (_, y) =>
              Array.from({ length: width }, (_, x) => s.rows[row - 1 + y]?.[col - 1 + x] ?? ''),
            );
          },
          getDisplayValues() {
            return this.getValues().map((r) => r.map(String));
          },
          setValues(values) {
            if (failTable === name) {
              failTable = '';
              throw Error('Injected storage failure');
            }
            values.forEach((r, y) =>
              r.forEach((v, x) => {
                (s.rows[row - 1 + y] ||= [])[col - 1 + x] = v;
              }),
            );
            return this;
          },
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
      },
    };
    target.set(name, s);
    return s;
  }
  const book = {
    getSheetByName: (n) => sheets.get(n),
    insertSheet: make,
    setSpreadsheetTimeZone() {},
    getUrl: () => 'test',
  };
  const ctx = vm.createContext({
    console: { log() {} },
    TextEncoder,
    TextDecoder,
    Uint8Array,
    Uint32Array,
    DataView,
    ArrayBuffer,
    Session: { getActiveUser: () => ({ getEmail: () => 'dmg.pcnviengiat@gmail.com' }) },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => props.get('cache_' + k),
        put: (k, v) => props.set('cache_' + k, v),
        remove: (k) => props.delete('cache_' + k),
      }),
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, z, f) =>
        f === 'yyyy-MM-dd' ? new Intl.DateTimeFormat('en-CA', { timeZone: z }).format(d) : '09:00',
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => props.get(k) || null,
        setProperty: (k, v) => props.set(k, v),
        setProperties: (values) => Object.entries(values).forEach(([k, v]) => props.set(k, v)),
      }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { openById: (id) => books.get(id) || book, flush() {} },
  });
  for (const n of fs.readdirSync(path.join(__dirname, '../apps-script')).filter((n) => n.endsWith('.gs')))
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script', n), 'utf8'), ctx, { filename: n });
  ctx.initializeSchema_();
  return {
    ctx,
    sheets,
    props,
    failNext(table) {
      failTable = table;
    },
    seed(table, rows) {
      rows.forEach((r) => ctx.putRow_(table, r));
    },
    addBook(id) {
      const target = new Map();
      for (const [table, headers] of Object.entries(ctx.schemaDMG_()))
        make(table, target).rows = [headers.split(',')];
      const b = { getSheetByName: (n) => target.get(n) };
      books.set(id, b);
      return { book: b, sheets: target };
    },
  };
};
