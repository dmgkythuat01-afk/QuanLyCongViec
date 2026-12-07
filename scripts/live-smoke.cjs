const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const url =
  'https://script.google.com/macros/s/AKfycbzObN1SCjLAZ3370EnnwQVTul8oMRzZA-SpCyPbuDIXC8xIlKaZHrEuidCvZfe590lg/exec';
(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    let frame;
    for (let attempt = 0; attempt < 25; attempt++) {
      for (const candidate of page.frames())
        if (await candidate.locator('#login-form').count()) frame = candidate;
      if (frame) break;
      await page.waitForTimeout(500);
    }
    assert.ok(frame, 'Deployed login form was not found');
    assert.ok(await frame.getByRole('button', { name: 'Đăng nhập', exact: true }).isVisible());
    assert.equal(await frame.locator('#app').isVisible(), false, 'App data must stay hidden before login');
    fs.mkdirSync('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/live-login.png', fullPage: true });
    console.log('Live Web App passed: login visible; application hidden without a session.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
