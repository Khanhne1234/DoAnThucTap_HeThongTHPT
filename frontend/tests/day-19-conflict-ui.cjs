// Browser checks use an isolated database owned and removed by test-db-run.
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { createRequire } = require('node:module');
const { isTemporary, startServers, startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');

const root = path.resolve(__dirname, '../..');
const password = randomBytes(24).toString('hex');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
let server, vite, browser, base;
let passed = 0;
const errors = [];

function check(label, condition) {
  assert.ok(condition, label);
  console.log('PASS ' + label);
  passed++;
}

function cli(script, input) {
  const result = spawnSync(php, [path.join(root, script)], { cwd: path.join(root, 'backend'),
    input: input ? JSON.stringify(input) : undefined, encoding: 'utf8', timeout: 180000 });
  assert.equal(result.status, 0, result.stderr || result.stdout || script);
  return result.stdout;
}

async function login(username) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(30000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/dashboard');
  return page;
}

async function transition(page, label, operation, reason) {
  await page.getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: label });
  if (reason) await dialog.getByLabel('Lý do trả lại').fill(reason);
  const request = page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/' + operation));
  await dialog.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  const response = await request;
  await dialog.waitFor({ state: 'hidden' });
  return response.status();
}

async function main() {
  assert.ok(isTemporary(), 'Run through test-db-run.php');
  cli('backend/tests/day-19-demo.php');
  const fixture = JSON.parse(cli('frontend/tests/day-19-evidence-fixture.php', { password }));
  try {
    [server] = await startServers(process.env, 1);
    vite = await startVite(process.env, server.testPort);
    base = 'http://127.0.0.1:' + vite.testPort;
    browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER
      || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
    const academic = await login('demo.academic');
    const management = await login('demo.management');
    const stale = await login('demo.management');
    const teacher = await login('demo.subject');
    const pathToWorkflow = '/grade-workflows/' + fixture.semester_id + '/' + fixture.ready_class;
    await academic.goto(base + pathToWorkflow);
    await academic.getByRole('button', { name: 'Kiểm tra trước khi chốt' }).click();
    await academic.getByRole('heading', { name: 'Kết quả kiểm tra' }).waitFor();
    check('complete fixture is eligible without requiring unrelated ranking configuration',
      await academic.getByRole('button', { name: 'Chốt và gửi duyệt' }).isEnabled());
    assert.equal(await transition(academic, 'Chốt và gửi duyệt', 'submit'), 200);
    await teacher.goto(base + '/gradebook/' + [fixture.semester_id, fixture.ready_class, fixture.math_subject].join('/'));
    await teacher.getByText('Lớp và học kỳ đang chờ duyệt', { exact: false }).waitFor();
    check('a newly opened locked gradebook is read-only and explains why',
      await teacher.getByRole('textbox', { name: 'An Minh họa · Giữa kỳ', exact: true }).count() === 0
      && await teacher.getByText('Lớp và học kỳ đang chờ duyệt', { exact: false }).isVisible());

    await management.goto(base + pathToWorkflow);
    await management.getByRole('button', { name: 'Trả lại', exact: true }).waitFor();
    await stale.goto(base + pathToWorkflow);
    await stale.getByRole('button', { name: 'Phê duyệt', exact: true }).waitFor();
    check('management snapshot is aggregate-only, without individual grades',
      await management.getByText('An Minh họa', { exact: true }).count() === 0);
    assert.equal(await transition(management, 'Trả lại', 'return', 'Vui lòng rà soát điểm giữa kỳ.'), 200);
    check('a stale browser approval is rejected',
      await transition(stale, 'Phê duyệt', 'approve') === 409
      && await stale.getByRole('alert').getByText('Hồ sơ đã thay đổi.', { exact: false }).isVisible());
    await stale.getByRole('button', { name: 'Tải lại hồ sơ' }).click();
    await stale.getByText('Vui lòng rà soát điểm giữa kỳ.', { exact: true }).waitFor();
    check('reloading shows the current returned state and reason',
      await stale.getByText('Đã trả lại', { exact: true }).count() > 0
      && await stale.getByText('Vui lòng rà soát điểm giữa kỳ.', { exact: true }).isVisible());
    await teacher.reload();
    await teacher.getByRole('textbox', { name: 'An Minh họa · Giữa kỳ', exact: true }).waitFor();
    check('the assigned teacher can edit again after return', true);
    await stale.setViewportSize({ width: 390, height: 844 });
    check('mobile workflow avoids page-wide horizontal overflow',
      await stale.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await stale.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
    await stale.getByRole('heading', { name: 'Finalize and publish grades' }).waitFor();
    check('workflow status and actions are translated to English',
      await stale.getByText('Returned', { exact: true }).count() > 0);
    check('no uncaught browser runtime errors', errors.length === 0);
    console.log('TOTAL ' + passed + ' Day 19 conflict UI checks PASS');
  } finally {
    if (browser) await browser.close();
    if (vite) vite.kill();
    if (server) server.kill();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
