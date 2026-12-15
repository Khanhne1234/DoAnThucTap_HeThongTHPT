const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname, '../package.json'));
const { chromium } = requireBrowser('playwright');
const root = path.resolve(__dirname, '../..');
const evidence = process.env.THPT_EVIDENCE_DIRECTORY || path.join(root, 'docs/progress/day-06/giao-dien');
let browser;
let stage = 'startup';
let checks = 0;

function check(condition, message) {
  assert.ok(condition, message);
  checks += 1;
  console.log('PASS ' + message);
}

(async () => {
  await fs.mkdir(evidence, { recursive: true });
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(8000);
  // The auth endpoints below are mocked, so catalog requests must use the
  // same isolated fixture instead of an unauthenticated real PHP session.
  await page.route('**/api/catalog/**', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/teachers/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/profiles/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/classes/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/teaching-schedule-requests/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/timetables/me/**', route => route.fulfill({ json: { status: 'ok', data: { items: [], item: null } } }));
  let signedIn = false;
  let pending = false;
  let securityChallenge = false;
  let accountVerified = false;
  let twoStep = false;
  const user = { id: 9, username: 'ui-fixture', name: 'UI Fixture', roles: [{ code: 'STUDENT', name: 'Học sinh' }] };
  const pendingInfo = () => ({ pending: true, purpose: securityChallenge ? 'verify_email' : 'login', masked_email: 'f***@example.invalid', expires_at: Math.floor(Date.now() / 1000) + 300, resend_at: Math.floor(Date.now() / 1000) });
  await page.route('**/api/auth/**', async route => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const data = req.postDataJSON() || {};
    let status = 200, result = {};
    if (p.endsWith('/me')) { if (signedIn) result.user = user; else status = 401; }
    else if (p.endsWith('/csrf')) result.csrf_token = 'fixture-only';
    else if (p.endsWith('/providers')) result.google = { configured: false };
    else if (p.endsWith('/google/status')) result.linked = false;
    else if (p.endsWith('/login')) { pending = true; result = pendingInfo(); }
    else if (p.endsWith('/otp/status')) result = pending ? pendingInfo() : { pending: false };
    else if (p.endsWith('/otp/verify')) {
      if (data.code === '123456') { signedIn = true; pending = false; result.user = user; }
      else { status = 422; result.code = 'OTP_INVALID'; }
    }
    else if (p.endsWith('/otp/resend')) result = pendingInfo();
    else if (p.endsWith('/otp/cancel') || p.endsWith('/security/cancel')) { pending = false; securityChallenge = false; }
    else if (p.endsWith('/security/email/start')) { securityChallenge = true; result = pendingInfo(); }
    else if (p.endsWith('/security/email/verify')) { accountVerified = true; securityChallenge = false; result.done = true; }
    else if (p.endsWith('/security/email-otp/enable')) { twoStep = true; result.done = true; }
    else if (p.endsWith('/security')) result = { email: accountVerified ? 'fixture@example.invalid' : null, verified: accountVerified, enabled: twoStep, challenge: securityChallenge ? pendingInfo() : null };
    else if (p.endsWith('/logout')) signedIn = false;
    else if (p.endsWith('/recovery/start') || p.endsWith('/recovery/verify') || p.endsWith('/recovery/reset')) result = {};
    else status = 404;
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ status: status === 200 ? 'ok' : 'error', data: result }) });
  });
  const screenshot = async name => {
    const mask = [];
    for (const field of await page.locator('input[type=password], .otp-inputs input').all()) {
      if (await field.inputValue()) mask.push(field);
    }
    await page.screenshot({ path: path.join(evidence, name + '.png'), fullPage: true, mask, maskColor: '#e5e7eb' });
  };
  const code = async digits => {
    for (let i = 0; i < 6; i++) await page.getByLabel('Chữ số ' + (i + 1), { exact: true }).fill(digits[i]);
  };

  stage = 'login OTP';
  await page.goto('http://127.0.0.1:5173/login');
  await page.locator('#username').fill('ui-fixture');
  await page.locator('#password').fill('fixture-only');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/login/otp');
  await page.getByText('f***@example.invalid').waitFor();
  check(await page.getByText('f***@example.invalid').isVisible(), 'masked email from OTP status');
  await page.reload();
  await page.getByLabel('Chữ số 1', { exact: true }).waitFor();
  check(page.url().endsWith('/login/otp'), 'refresh restores pending OTP');
  await screenshot('otp-desktop-mo-phong');
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot('otp-mobile-mo-phong');
  await page.setViewportSize({ width: 1440, height: 900 });
  await code('000000');
  await page.getByRole('button', { name: 'Xác minh', exact: true }).click();
  await page.getByRole('alert').waitFor();
  check((await page.getByRole('alert').innerText()).includes('không đúng'), 'incorrect OTP error');
  await screenshot('otp-sai-mo-phong');
  await code('123456');
  await page.getByRole('button', { name: 'Xác minh', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.getByRole('link', { name: /Cài đặt bảo mật/i }).first().waitFor();
  check(page.url().endsWith('/dashboard'), 'OTP success enters dashboard');
  await page.goto('http://127.0.0.1:5173/account/security');

  stage = 'account security';
  await page.getByRole('button', { name: 'Thêm email' }).click();
  await page.locator('#security-email').fill('fixture@example.invalid');
  await page.locator('#security-password').fill('fixture-only');
  await screenshot('bao-mat-desktop-mo-phong');
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot('bao-mat-mobile-mo-phong');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.waitForURL('**/dashboard/security/verify');
  await code('123456');
  await page.getByRole('button', { name: 'Xác minh', exact: true }).click();
  await page.waitForURL('**/account/security');
  await page.getByText('fixture@example.invalid').waitFor();
  check(await page.getByText('fixture@example.invalid').isVisible(), 'verified email appears');
  await page.getByRole('button', { name: 'Bật xác minh hai bước' }).click();
  await page.locator('#security-password').fill('fixture-only');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByText('Đang bật', { exact: true }).waitFor();
  check(true, 'enabling two-step updates UI');
  await page.getByLabel('Menu tài khoản').click();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();

  stage = 'recovery and language';
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
  await page.locator('#username').fill('ui-fixture');
  await screenshot('quen-mat-khau-desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot('quen-mat-khau-mobile');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Yêu cầu mã khôi phục' }).click();
  await page.waitForURL('**/login/recovery/code');
  await screenshot('nhap-ma-khoi-phuc-mo-phong');
  await code('123456');
  await page.getByRole('button', { name: 'Xác minh', exact: true }).click();
  await page.waitForURL('**/login/recovery/reset');
  await screenshot('mat-khau-moi-desktop');
  await page.locator('#password').fill('fixture-password-new');
  await page.locator('#confirmation').fill('fixture-password-new');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await page.waitForURL('**/login');
  check(await page.getByText(/Đã đặt lại mật khẩu/).isVisible(), 'reset confirmation shown');
  await page.getByRole('combobox').selectOption('en');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await page.getByRole('heading', { name: 'Recover your password' }).waitFor();
  check(await page.getByRole('heading', { name: 'Recover your password' }).isVisible(), 'recovery translated to English');

  stage = 'responsive';
  for (const width of [320, 390, 768, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/login/recovery', '/login/recovery/code', '/login/recovery/reset']) {
      await page.goto('http://127.0.0.1:5173' + route);
      await page.locator('.auth-card').waitFor();
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow ' + width + ' ' + route);
    }
    if (width === 390) await screenshot('mat-khau-moi-mobile-english');
  }
  console.log('TOTAL ' + checks + ' checks PASS (mocked API; no real email)');
})().catch(error => {
  console.error('FAIL at ' + stage + ' (sensitive data omitted)');
  console.error(error.message);
  process.exitCode = 1;
}).finally(async () => { if (browser) await browser.close(); });
