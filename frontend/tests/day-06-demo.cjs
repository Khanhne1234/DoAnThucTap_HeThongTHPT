const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname, '../package.json'));
const { chromium } = requireBrowser('playwright');
let browser;
let stage = 'start';
(async () => {
  const creds = JSON.parse(await fs.readFile(path.resolve(__dirname, '../../backend/storage/private/dev-users.local.json'), 'utf8'));
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  for (const [username, account] of Object.entries(creds)) {
    stage = username;
    await page.goto('http://127.0.0.1:5173/login');
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(account.password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL('**/dashboard');
    const meResponse = await page.request.get('http://127.0.0.1:5173/api/auth/me');
    assert.equal(meResponse.status(), 200);
    const { user } = (await meResponse.json()).data;
    const roles = user.roles.map(role => role.code);
    assert.equal(roles.length, account.roles.length);
    if (username === 'demo.teacher') {
      assert.ok(roles.includes('SUBJECT_TEACHER') && roles.includes('HOMEROOM_TEACHER'));
    }
    await page.reload();
    await page.getByLabel('Menu tài khoản').waitFor();
    await page.getByLabel('Menu tài khoản').click();
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await page.waitForURL('**/login');
    assert.equal((await page.request.get('http://127.0.0.1:5173/api/auth/me')).status(), 401);
    console.log('PASS ' + username + ': login, roles, refresh, logout');
  }
  console.log('TOTAL ' + Object.keys(creds).length + ' real account checks PASS');
})().catch(() => {
  console.error('FAIL demo account check at ' + stage + ' (credentials omitted)');
  process.exitCode = 1;
}).finally(async () => { if (browser) await browser.close(); });
