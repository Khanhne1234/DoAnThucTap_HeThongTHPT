const { createRequire } = require('node:module');
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname, '../package.json'));
const { chromium } = requireBrowser('playwright');
const root = path.resolve(__dirname, '../..');
const evidence = process.env.THPT_EVIDENCE_DIRECTORY || path.join(root, 'docs/progress/day-05/giao-dien-v2');
let browser;
let stage = 'start';
let passed = 0;
function check(label, condition) {
  assert.ok(condition, label);
  passed++;
  console.log('PASS ' + label);
}
(async () => {
  const credentials = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  await fs.mkdir(evidence, { recursive: true });
  browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  async function ready(title) {
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  async function shot(name) {
    const password = page.locator('#password');
    const containsPassword = await password.count() && (await password.inputValue()).length > 0;
    await page.screenshot({ path: path.join(evidence, name + '.png'), fullPage: true,
      mask: [...(containsPassword ? [password] : []), page.locator('.google-account-panel bdi')], maskColor: '#e5e7eb' });
  }
  async function pair(name) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await shot(name + '-desktop');
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(name + '-mobile');
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  async function paste(code) {
    await page.getByLabel('Chữ số 1', { exact: true }).evaluate((element, value) => {
      const clipboard = new DataTransfer();
      clipboard.setData('text/plain', value);
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true, cancelable: true }));
    }, code);
  }

  stage = 'method selector';
  await page.goto('http://127.0.0.1:5173/dashboard');
  await page.waitForURL('**/login');
  await ready('Cổng thông tin học sinh');
  check('dashboard protected', true);
  check('supplied logo rendered', await page.locator('.school-logo img').evaluate(img => img.complete && img.naturalWidth === 1536 && getComputedStyle(img).objectFit === 'contain'));
  const dimensions = await page.locator('.auth-card').evaluate(element => ({
    width: element.getBoundingClientRect().width, radius: getComputedStyle(element).borderRadius,
    font: getComputedStyle(element).fontFamily, background: getComputedStyle(element).backgroundColor,
  }));
  check('desktop card 480px, radius 24px, Inter, white', dimensions.width === 480 && dimensions.radius === '24px' && dimensions.font.includes('Inter') && dimensions.background === 'rgb(255, 255, 255)');
  check('button height 52px', await page.locator('.auth-button').first().evaluate(element => element.getBoundingClientRect().height === 52));
  check('Inter font loaded locally', await page.evaluate(() => document.fonts.check('14px Inter')));
  check('both methods on a single form screen', await page.locator('#username').isVisible() && await page.getByRole('button', { name: 'Đăng nhập với Google' }).isVisible());
  await pair('01-dang-nhap-tieng-viet');
  await page.getByRole('combobox').click();
  await shot('02-dropdown-ngon-ngu');
  await page.keyboard.press('Escape');
  await page.getByRole('combobox').selectOption('en');
  await ready('Student Information Portal');
  await pair('03-login-english');
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  check('recovery directs user to school', await page.getByText(/academic affairs office/).isVisible());
  await page.getByRole('combobox').selectOption('vi');
  check('recovery help switches to Vietnamese', await page.getByText(/liên hệ Giáo vụ/).isVisible());
  await page.goto('http://127.0.0.1:5173/login/account');
  await page.waitForURL('**/login');
  await ready('Cổng thông tin học sinh');
  await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).click();
  check('password shown', await page.locator('#password').getAttribute('type') === 'text');
  await page.getByRole('button', { name: 'Ẩn mật khẩu', exact: true }).click();
  check('password hidden', await page.locator('#password').getAttribute('type') === 'password');
  await page.locator('#username').fill('day04.ui.unknown');
  await page.locator('#password').fill('not-a-real-password');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('alert').waitFor();
  check('real backend wrong password error displayed', (await page.getByRole('alert').textContent()).includes('không đúng'));
  await page.locator('#username').fill('');
  await page.locator('#password').fill('');
  await pair('04-tai-khoan-loi-backend');

  stage = 'demo logins';
  let releaseLogin;
  const gate = new Promise(resolve => { releaseLogin = resolve; });
  await page.route('**/api/auth/login', async route => { await gate; await route.continue(); });
  let first = true;
  for (const [username, account] of Object.entries(credentials)) {
    stage = username;
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(account.password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    if (first) {
      await page.getByRole('button', { name: 'Đang đăng nhập…' }).waitFor();
      check('loading disables submit', await page.getByRole('button', { name: 'Đang đăng nhập…' }).isDisabled());
      await pair('05-tai-khoan-loading');
      releaseLogin();
    }
    await page.waitForURL('**/dashboard');
    await ready('Phiên đăng nhập');
    if (first) { await page.unroute('**/api/auth/login'); first = false; }
    const roles = await page.locator('.role-list li').allTextContents();
    check('real login ' + username, roles.length === account.roles.length);
    await page.reload();
    await ready('Phiên đăng nhập');
    check('refresh restores session ' + username, JSON.stringify(await page.locator('.role-list li').allTextContents()) === JSON.stringify(roles));
    if (username === 'demo.student') {
      const me = (await (await page.request.get('http://127.0.0.1:5173/api/auth/me')).json()).data.user;
      check('school account /me is demo.student with STUDENT role', me.username === 'demo.student' && me.roles.some(role => role.code === 'STUDENT'));
      await page.locator('.google-account-panel').waitFor();
      await shot('dashboard-demo-student-tai-khoan-truong');
    }
    if (username === 'demo.teacher') {
      check('combined teacher shows both roles', roles.includes('Giáo viên bộ môn') && roles.includes('Giáo viên chủ nhiệm'));
      await pair('06-phien-giao-vien-kiem-nhiem-backend');
    }
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await page.waitForURL('**/login');
    await ready('Cổng thông tin học sinh');
    check('logout ' + username, (await page.request.get('http://127.0.0.1:5173/api/auth/me')).status() === 401);

  }

  stage = 'responsive screens';
  const routes = [
    ['/login', 'Cổng thông tin học sinh'],
    ['/login/account', 'Cổng thông tin học sinh'],
    ['/login/otp', 'Xác minh đăng nhập'],
    ['/tests/otp-preview.html?scenario=ready', 'Xác minh đăng nhập'],
  ];
  for (const width of [320, 390, 768, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [route, title] of routes) {
      await page.goto('http://127.0.0.1:5173' + route);
      await ready(title);
      const layout = await page.locator('.auth-shell').evaluate(shell => {
        const card = shell.querySelector('.auth-card').getBoundingClientRect();
        const style = getComputedStyle(shell);
        return { covers: style.backgroundSize === 'cover' && style.backgroundImage.includes('school-background.png') && shell.clientHeight >= innerHeight, center: (card.left + card.right) / 2 };
      });
      check('campus cover and card alignment ' + width + ' ' + route, layout.covers && (width >= 900 ? layout.center > width * 0.7 : Math.abs(layout.center - width / 2) < 2));
      check('no horizontal overflow ' + width + ' ' + route, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  }
  await page.goto('http://127.0.0.1:5173/login/otp');
  await ready('Xác minh đăng nhập');
  check('public OTP cannot verify without backend challenge', await page.getByRole('button', { name: 'Xác minh', exact: true }).isDisabled());
  check('public OTP has disabled digit inputs', await page.getByLabel('Chữ số 1', { exact: true }).isDisabled());
  await pair('07-otp-chua-co-backend');
  await page.getByRole('link', { name: 'Quay lại đăng nhập' }).click();
  await ready('Cổng thông tin học sinh');
  check('OTP back to account login', page.url().endsWith('/login'));

  stage = 'OTP UI paste and wrong code';
  await page.goto('http://127.0.0.1:5173/tests/otp-preview.html');
  await ready('Xác minh đăng nhập');
  check('email masked', await page.getByText('h***@example.com', { exact: true }).isVisible());
  await pair('08-otp-san-sang-minh-hoa');
  await paste('123456');
  check('pasting fills all six inputs', JSON.stringify(await page.locator('.otp-inputs input').evaluateAll(elements => elements.map(element => element.value))) === JSON.stringify(['1','2','3','4','5','6']));
  await page.getByLabel('Chữ số 6', { exact: true }).press('Backspace');
  await page.getByLabel('Chữ số 6', { exact: true }).press('Backspace');
  check('backspace moves focus to previous digit', await page.getByLabel('Chữ số 5', { exact: true }).evaluate(element => element === document.activeElement));
  await paste('000000');
  await page.getByRole('button', { name: 'Xác minh', exact: true }).click();
  await page.getByRole('alert').waitFor();
  check('OTP wrong-code feedback in UI fixture', (await page.getByRole('alert').textContent()).includes('không đúng'));
  await pair('09-otp-ma-sai-minh-hoa');
  await paste('123456');
  await page.getByRole('button', { name: 'Xác minh', exact: true }).click();
  await page.getByText('Đã xác minh mã', { exact: true }).waitFor();
  check('OTP UI success does not authenticate', (await page.request.get('http://127.0.0.1:5173/api/auth/me')).status() === 401);
  await pair('10-otp-thanh-cong-ui-khong-dang-nhap');

  stage = 'OTP expired/resend';
  await page.goto('http://127.0.0.1:5173/tests/otp-preview.html?scenario=expired');
  await page.getByRole('alert').waitFor();
  check('expired OTP prevents verify', await page.getByRole('button', { name: 'Xác minh', exact: true }).isDisabled());
  await pair('11-otp-het-han-minh-hoa');
  await page.getByRole('button', { name: 'Gửi lại mã', exact: true }).click();
  await page.getByText('Đã gửi lại mã xác minh', { exact: true }).waitFor();
  check('resend resets expiry and starts cooldown in fixture', await page.getByRole('button', { name: 'Gửi lại mã', exact: true }).isDisabled());
  await pair('12-otp-gui-lai-minh-hoa');
  await page.goto('http://127.0.0.1:5173/tests/otp-preview.html?scenario=send-error');
  await page.getByRole('button', { name: 'Gửi lại mã', exact: true }).click();
  await page.getByRole('alert').waitFor();
  check('email send error UI', (await page.getByRole('alert').textContent()).includes('Không gửi được email'));
  await pair('13-otp-loi-email-minh-hoa');

  stage = 'OTP countdown';
  await page.clock.install();
  await page.goto('http://127.0.0.1:5173/tests/otp-preview.html?scenario=cooldown');
  await ready('Xác minh đăng nhập');
  check('resend initially disabled during countdown', await page.getByRole('button', { name: 'Gửi lại mã', exact: true }).isDisabled());
  await page.clock.fastForward(4000);
  check('countdown unlocks resend', await page.getByRole('button', { name: 'Gửi lại mã', exact: true }).isEnabled());

  stage = 'logo replacement';
  await page.route('**/branding/school-logo.png', route => route.fulfill({
    contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'),
  }));
  await page.goto('http://127.0.0.1:5173/login');
  await ready('Cổng thông tin học sinh');
  await page.getByRole('img', { name: 'Logo trường', exact: true }).waitFor();
  check('logo PNG loads automatically when provided', await page.getByRole('img', { name: 'Logo trường', exact: true }).evaluate(element => element.complete && element.naturalWidth > 0));
  await page.unroute('**/branding/school-logo.png');

  stage = 'health';
  await page.goto('http://127.0.0.1:5173/health');
  await page.getByText('Đã kết nối cơ sở dữ liệu', { exact: true }).waitFor();
  check('health receives real database response', true);
  console.log('TOTAL ' + passed + ' checks PASS');
})().catch(() => {
  console.error('FAIL at stage: ' + stage + ' (secret values omitted)');
  process.exitCode = 1;
}).finally(async () => { if (browser) await browser.close(); });
