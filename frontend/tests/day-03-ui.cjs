const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');

const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname, '../package.json'));
const { chromium } = requireBrowser('playwright');
const root = path.resolve(__dirname, '../..');
const evidence = path.join(root, 'docs/progress/day-03');
let browser;
let stage = 'start';
(async () => {
  const credentials = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  await fs.mkdir(evidence, { recursive: true });
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  stage = 'protected route';
  await page.goto('http://127.0.0.1:5173/dashboard');
  await page.waitForURL('**/login');
  await page.getByLabel('Tên đăng nhập', { exact: true }).waitFor();
  console.log('PASS unauthenticated dashboard redirects to login');
  await page.screenshot({ path: path.join(evidence, 'login-desktop.png') });
  await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).click();
  assert.equal(await page.locator('#password').getAttribute('type'), 'text');
  await page.getByRole('button', { name: 'Ẩn mật khẩu', exact: true }).click();
  assert.equal(await page.locator('#password').getAttribute('type'), 'password');
  console.log('PASS password visibility toggle');

  stage = 'UI error';
  await page.locator('#username').fill('ui.nonexistent');
  await page.locator('#password').fill('not-a-real-password');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').textContent(), /không đúng/);
  console.log('PASS login error feedback');

  await page.route('**/api/auth/login', async route => {
    await new Promise(resolve => setTimeout(resolve, 200));
    await route.continue();
  });
  for (const [username, account] of Object.entries(credentials)) {
    stage = 'demo login ' + username;
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(account.password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Đang đăng nhập…' }).isDisabled(), true);
    await page.waitForURL('**/dashboard');
    await page.getByRole('heading', { name: 'Phiên đăng nhập' }).waitFor();
    const items = await page.locator('.role-list li').allTextContents();
    assert.equal(items.length, account.roles.length);
    const cookies = await context.cookies('http://127.0.0.1:5173/api/auth/me');
    const cookie = cookies.find(item => item.name === 'THPTSESSID');
    assert.ok(cookie.httpOnly && cookie.sameSite === 'Lax' && cookie.path === '/api');
    console.log('PASS UI login, loading and cookie flags: ' + username);
    await page.reload();
    await page.getByRole('heading', { name: 'Phiên đăng nhập' }).waitFor();
    assert.deepEqual(await page.locator('.role-list li').allTextContents(), items);
    console.log('PASS browser refresh restores roles: ' + username);
    if (username === 'demo.teacher') {
      assert.ok(items.includes('Giáo viên bộ môn') && items.includes('Giáo viên chủ nhiệm'));
      await page.screenshot({ path: path.join(evidence, 'teacher-roles.png') });
    }
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await page.waitForURL('**/login');
    await page.getByRole('heading', { name: 'Đăng nhập', exact: true }).waitFor();
  }

  stage = 'mobile';
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#username').fill('');
  await page.locator('#password').fill('');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: path.join(evidence, 'login-mobile.png') });
  console.log('PASS mobile 390px without horizontal overflow');
  await page.goto('http://127.0.0.1:5173/health');
  await page.getByText('Đã kết nối cơ sở dữ liệu', { exact: true }).waitFor();
  console.log('PASS health page still receives real database status');
})().catch(() => {
  console.error('FAIL browser test at stage: ' + stage + ' (secret values omitted)');
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
});
