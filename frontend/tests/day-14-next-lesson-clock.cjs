// Read-only UI test with Playwright's simulated clock; never prints credentials.
const { createRequire } = require('node:module');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const root = path.resolve(__dirname, '../..');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';

(async () => {
  const credentials = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  try {
    const page = await browser.newPage();
    await page.goto(base + '/login');
    await page.locator('#username').fill('demo.student');
    await page.locator('#password').fill(credentials['demo.student'].password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL('**/dashboard');
    // The development seed includes lessons at 07:50 and 10:30 on this date.
    await page.clock.install({ time: new Date('2026-12-15T00:49:00Z') });
    await page.goto(base + '/timetables');
    await page.locator('.timetable-next').getByText('07:50', { exact: false }).waitFor();
    await page.clock.fastForward('11:00');
    await page.locator('.timetable-next').getByText('10:30', { exact: false }).waitFor();
    console.log('PASS next lesson updates at a lesson boundary with a simulated clock');
  } finally { await browser.close(); }
})().catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
