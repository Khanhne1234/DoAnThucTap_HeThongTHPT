const { createRequire } = require('node:module');
const path = require('node:path');
const assert = require('node:assert/strict');
const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname, '../package.json'));
const { chromium } = requireBrowser('playwright');

let browser;
let stage = 'start';
let passed = 0;
function check(label, condition) {
  assert.ok(condition, label);
  passed += 1;
  console.log('PASS ' + label);
}

(async () => {
  browser = await chromium.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  // Keep catalog authorization in the same mocked session as the auth API.
  await page.route('**/api/catalog/**', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/teachers/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/profiles/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/classes/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  await page.route('**/api/teaching-schedule-requests/capabilities', route => route.fulfill({ json: { status: 'ok', data: { permissions: [] } } }));
  let configured = false;
  let providerAvailable = true;
  let signedIn = false;
  let linked = false;
  let csrfSeen = false;
  let linkStatus = 401;
  await page.route('**/api/auth/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const respond = (status, data = {}, message = '') => route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify({ status: status === 200 ? 'ok' : 'error', message, data }),
    });
    if (url.pathname === '/api/auth/providers') return providerAvailable
      ? respond(200, { google: { configured } }) : respond(503, {}, 'unavailable');
    if (url.pathname === '/api/auth/google/status') {
      if (!signedIn) return respond(401);
      return respond(200, { linked, email: linked ? 't***@example.com' : null });
    }
    if (url.pathname === '/api/auth/security') return respond(200, { verified: false, enabled: false, challenge: null });
    if (url.pathname === '/api/auth/me') {
      return signedIn
        ? respond(200, { user: { id: 1, username: 'fixture', name: 'Fixture', roles: [{ code: 'STUDENT', name: 'Học sinh' }] } })
        : respond(401);
    }
    if (url.pathname === '/api/auth/csrf') return respond(200, { csrf_token: 'test-token' });
    if (url.pathname === '/api/auth/google/link') {
      csrfSeen = request.headers()['x-csrf-token'] === 'test-token';
      return respond(linkStatus, linkStatus === 401 ? { code: 'GOOGLE_REAUTH_FAILED' } : {}, 'test failure');
    }
    if (url.pathname === '/api/auth/google/start') {
      csrfSeen = request.headers()['x-csrf-token'] === 'test-token';
      return respond(200, { authorization_url: 'https://example.invalid/unsafe' });
    }
    return respond(404);
  });
  stage = 'unconfigured login';
  await page.goto('http://127.0.0.1:5173/login');
  await page.getByRole('combobox').selectOption('en');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  check('unconfigured Google reports status', await page.getByText(/not configured/i).isVisible());

  stage = 'unavailable provider';
  providerAvailable = false;
  await page.reload();
  await page.getByText('Unable to check Google status', { exact: true }).waitFor();
  check('provider failure is visible', await page.getByText('Unable to check Google status', { exact: true }).isVisible());
  providerAvailable = true;

  stage = 'start endpoint';
  configured = true;
  await page.reload();
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('status').waitFor();
  check('POST start carries CSRF token', csrfSeen);
  check('unsafe authorization URL refused', page.url().includes('/login'));

  stage = 'callback error';
  await page.goto('http://127.0.0.1:5173/login?google=not_linked');
  await page.getByText(/Google verified your identity, but it is not linked/).waitFor();
  check('unlinked callback shown', await page.getByText(/Google verified your identity, but it is not linked/).isVisible());
  check('callback result removed from address', !page.url().includes('google='));
  await page.reload();
  check('callback status not replayed', await page.getByText(/Google verified your identity, but it is not linked/).count() === 0);

  for (const [code, message] of [
    ['invalid_client', /did not recognize/],
    ['redirect_uri_mismatch', /return address/],
    ['invalid_token', /could not be verified/],
    ['token_not_yet_valid', /Sync the server clock/],
  ]) {
    await page.goto('http://127.0.0.1:5173/login?google=' + code);
    await page.getByText(message).waitFor();
    check('English retained on callback: ' + code, await page.locator('html').getAttribute('lang') === 'en');
  }
  await page.getByRole('combobox').selectOption('vi');
  await page.goto('http://127.0.0.1:5173/login?google=token_not_yet_valid');
  await page.getByText(/đồng bộ ngày và giờ trên máy chủ/).waitFor();
  check('Vietnamese clock error instructs server time sync', await page.locator('html').getAttribute('lang') === 'vi');
  await page.getByRole('combobox').selectOption('en');

  stage = 'link reauthentication';
  signedIn = true;
  await page.goto('http://127.0.0.1:5173/account/security');
  await page.getByRole('heading', { name: 'Linked Google account' }).waitFor();
  await page.getByLabel('Current password').fill('fixture-password');
  csrfSeen = false;
  await page.getByRole('button', { name: 'Link with Google' }).click();
  await page.getByRole('alert').waitFor();
  check('reauthentication requires CSRF', csrfSeen);
  check('incorrect password keeps existing session', await page.getByLabel('Account menu').isVisible());
  check('wrong password translated', await page.getByText('Incorrect password', { exact: true }).isVisible());
  linkStatus = 409;
  await page.getByRole('button', { name: 'Link with Google' }).click();
  await page.getByText('This Google account is already linked', { exact: true }).waitFor();
  check('conflicting Google identity reported', await page.getByText('This Google account is already linked', { exact: true }).isVisible());

  stage = 'linked callback';
  await page.goto('http://127.0.0.1:5173/account/security?google=linked');
  await page.getByLabel('Current password').waitFor();
  check('forged link-success query is not treated as linked', await page.getByText('Google account linked', { exact: true }).count() === 0);
  linked = true;
  await page.goto('http://127.0.0.1:5173/account/security?google=linked');
  await page.getByText('Google account linked', { exact: true }).waitFor();
  check('linked callback shown and cleaned', !page.url().includes('google='));
  check('linked email appears in owner session', await page.getByText('t***@example.com', { exact: false }).isVisible());
  check('no link form for linked identity', await page.getByLabel('Current password').count() === 0);
  console.log('TOTAL ' + passed + ' checks PASS (mocked endpoints, not real Google)');
})().catch(() => {
  console.error('FAIL Google UI test: ' + stage);
  process.exitCode = 1;
}).finally(async () => { if (browser) await browser.close(); });
