const { chromium } = require('playwright-core');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const url =
  'https://script.google.com/macros/s/AKfycbzObN1SCjLAZ3370EnnwQVTul8oMRzZA-SpCyPbuDIXC8xIlKaZHrEuidCvZfe590lg/exec';
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    let frame;
    for (let i = 0; i < 30; i++) {
      for (const f of page.frames()) if (await f.locator('#login-form').count()) frame = f;
      if (frame) break;
      await page.waitForTimeout(500);
    }
    assert.ok(frame, 'Login form unavailable');
    await frame.locator('[name=tenDangNhap]').fill('__schema_check_' + crypto.randomUUID());
    await frame.locator('[name=matKhau]').fill('schema-check-only');
    await frame.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await frame.locator('#login-error').waitFor({ state: 'visible', timeout: 120000 });
    const message = await frame.locator('#login-error').textContent();
    assert.ok(message.includes('Thông tin đăng nhập không đúng.'), message);
    console.log(
      'Live login reached account validation after ensuring TaiKhoan.matKhau exists; no account or password was created/reset.',
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
