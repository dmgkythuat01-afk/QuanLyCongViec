const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const crypto = require('node:crypto');
test('crypto bundle works without TextEncoder and matches Node for Vietnamese and Unicode passwords', () => {
  const ctx = vm.createContext({ Uint8Array, Uint32Array, DataView, ArrayBuffer });
  vm.runInContext(
    fs.readFileSync(require('node:path').join(__dirname, '../apps-script/Crypto.gs'), 'utf8'),
    ctx,
  );
  for (const password of ['Mật khẩu 🔑', 'a\ud800b', '\udc00', 'đổi mật khẩu'])
    assert.equal(
      ctx.DmgCrypto.derive(password, 'muối', 2),
      crypto.pbkdf2Sync(password, 'muối', 2, 32, 'sha256').toString('hex'),
    );
});
