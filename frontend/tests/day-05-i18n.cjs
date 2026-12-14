const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');

const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname, '../package.json'));
const { chromium } = requireBrowser('playwright');
const root = path.resolve(__dirname, '../..');
let browser;
let stage = 'startup';
(async () => {
  const credentials = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  // Isolate language tests from the external Google configuration.
  await page.route('**/api/auth/providers', route => route.fulfill({ json: { status: 'ok', data: { google: { configured: false } } } }));
  await page.route('**/api/auth/google/status', route => route.fulfill({ json: { status: 'ok', data: { linked: false } } }));
  const lang = () => page.getByRole('combobox', { name: /^(Language|Ngôn ngữ)$/ });
  const screenshot = async name => {
    const folder = process.env.THPT_EVIDENCE_DIRECTORY || path.join(root, 'docs/progress/day-05/giao-dien-v2');
    await fs.mkdir(folder, { recursive: true });
    await page.screenshot({ path: path.join(folder, name + '.png'), fullPage: true, mask: [page.locator('#password'), page.locator('#google-link-password')] });
  };

  stage = 'default Vietnamese';
  await page.goto('http://127.0.0.1:5173/login');
  await page.getByRole('heading', { name: 'Cổng thông tin học sinh' }).waitFor();
  assert.equal(await lang().inputValue(), 'vi');
  assert.equal(await page.locator('html').getAttribute('lang'), 'vi');
  await screenshot('ngon-ngu-tieng-viet');
  console.log('PASS default Vietnamese and html lang');

  stage = 'switch to English';
  await lang().focus();
  await lang().selectOption('en');
  await page.getByRole('heading', { name: 'Student Information Portal' }).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.evaluate(() => localStorage.getItem('thpt.language')), 'en');
  assert.match(await page.locator('option[value=en]').textContent(), /✓/);
  await screenshot('ngon-ngu-english');
  console.log('PASS English, selected option and persistence');

  await page.getByRole('button', { name: 'Sign in with Google' }).waitFor();
  await page.getByLabel('Username').fill('example.user');
  await page.getByLabel('Password', { exact: true }).fill('example-secret');
  await lang().selectOption('vi');
  assert.equal(await page.locator('#username').inputValue(), 'example.user');
  assert.equal(await page.locator('#password').inputValue(), 'example-secret');
  await page.getByRole('heading', { name: 'Cổng thông tin học sinh' }).waitFor();
  console.log('PASS switching language preserves entered credentials');
  await lang().selectOption('en');
  await page.locator('#username').fill('day05-nonexistent-i18n');
  await page.locator('#password').fill('not-a-real-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.match(await page.getByRole('alert').textContent(), /Incorrect username or password/);
  await screenshot('loi-dang-nhap-english');
  await lang().selectOption('vi');
  assert.match(await page.getByRole('alert').textContent(), /không đúng/);
  console.log('PASS API login error translated on language change');

  await lang().selectOption('en');
  await page.reload();
  await page.getByRole('heading', { name: 'Student Information Portal' }).waitFor();
  assert.equal(await lang().inputValue(), 'en');
  await page.locator('#username').fill('demo.teacher');
  await page.locator('#password').fill(credentials['demo.teacher'].password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  stage = 'teacher account menu';
  await page.getByLabel('Account menu').waitFor();
  stage = 'teacher role labels';
  const roles = await page.getByLabel('Account menu').textContent();
  assert.match(roles, /Subject Teacher/);
  assert.match(roles, /Homeroom Teacher/);
  await screenshot('dang-nhap-hai-vai-tro-english');
  stage = 'teacher reload and language';
  await page.reload();
  await page.getByLabel('Account menu').waitFor();
  assert.equal(await lang().inputValue(), 'en');
  stage = 'teacher logout';
  await page.getByLabel('Account menu').click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await page.getByRole('heading', { name: 'Student Information Portal' }).waitFor();
  assert.equal(await lang().inputValue(), 'en');
  console.log('PASS language and teacher roles across login, refresh, logout');

  stage = 'OTP translation';
  await page.goto('http://127.0.0.1:5173/tests/otp-preview.html?scenario=expired');
  await page.getByRole('heading', { name: 'Verify your sign-in' }).waitFor();
  assert.match(await page.getByRole('alert').textContent(), /expired/);
  await screenshot('otp-het-han-english');
  await lang().selectOption('vi');
  assert.match(await page.getByRole('alert').textContent(), /hết hạn/);
  console.log('PASS OTP heading and expired status in both languages');

  stage = 'mobile';
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('http://127.0.0.1:5173/login');
  await page.getByRole('heading', { name: 'Cổng thông tin học sinh' }).waitFor();
  await lang().selectOption('en');
  await page.getByRole('heading', { name: 'Student Information Portal' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await screenshot('ngon-ngu-english-mobile');
  console.log('PASS mobile selector at 320px');
})().catch(() => {
  console.error('FAIL i18n test at stage: ' + stage + ' (secret values omitted)');
  process.exitCode = 1;
}).finally(async () => { if (browser) await browser.close(); });
