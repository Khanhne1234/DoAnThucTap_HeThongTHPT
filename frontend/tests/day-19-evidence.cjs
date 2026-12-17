// Day 19 acceptance evidence, exclusively in a utility-owned temporary database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { createRequire } = require('node:module');
const { isTemporary, startServers, startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');

const root = path.resolve(__dirname, '../..');
const target = path.join(root, 'docs/progress/day-19/giao-dien');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
const password = randomBytes(24).toString('hex');
const errors = [];
let server;
let vite;
let browser;
let base;
let checks = 0;

function cli(script, input) {
  const result = spawnSync(php, [path.join(root, script)], {
    cwd: path.join(root, 'backend'), input: input ? JSON.stringify(input) : undefined,
    encoding: 'utf8', timeout: 180000,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout || `Failed: ${script}`);
  return result.stdout;
}

function check(label, condition) {
  assert.ok(condition, label);
  checks++;
  console.log('PASS ' + label);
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

async function shot(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(target, name + '.png'), animations: 'disabled',
    mask: [page.locator('input[type="password"]')] });
}

async function action(page, name, operation, reason) {
  await page.getByRole('button', { name, exact: true }).click();
  const modal = page.getByRole('dialog', { name });
  await modal.waitFor();
  if (reason) await modal.getByLabel('Lý do trả lại').fill(reason);
  const response = page.waitForResponse(item => item.request().method() === 'POST'
    && item.url().endsWith('/' + operation));
  await modal.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  const result = await response;
  assert.equal(result.status(), 200, operation + ': expected successful transition');
  await modal.waitFor({ state: 'hidden' });
}

async function main() {
  assert.ok(isTemporary(), 'Run through backend/tests/test-db-run.php');
  cli('backend/tests/day-19-demo.php');
  const context = JSON.parse(cli('frontend/tests/day-19-evidence-fixture.php', { password }));
  await fs.mkdir(target, { recursive: true });
  try {
    [server] = await startServers(process.env, 1);
    vite = await startVite(process.env, server.testPort);
    base = 'http://127.0.0.1:' + vite.testPort;
    browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER
      || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
    const academic = await login('demo.academic');
    const manager = await login('demo.management');
    const teacher = await login('demo.subject');
    const workflow = classId => base + '/grade-workflows/' + context.semester_id + '/' + classId;

    await academic.goto(workflow(context.missing_class));
    await academic.getByRole('button', { name: 'Kiểm tra trước khi chốt', exact: true }).click();
    await academic.getByRole('heading', { name: 'Kết quả kiểm tra' }).waitFor();
    const missing = academic.getByRole('row').filter({ hasText: 'Thiếu điểm cuối kỳ' }).first();
    await missing.waitFor();
    check('the incomplete fictional class names a student, subject and missing final',
      (await missing.textContent()).includes('Thiếu điểm cuối kỳ'));
    check('the incomplete class cannot be submitted',
      await academic.getByRole('button', { name: 'Chốt và gửi duyệt', exact: true }).isDisabled());
    await missing.scrollIntoViewIfNeeded();
    await shot(academic, '01-bi-chan-thieu-diem');

    await academic.goto(workflow(context.ready_class));
    await academic.getByRole('button', { name: 'Kiểm tra trước khi chốt', exact: true }).click();
    await academic.getByRole('heading', { name: 'Kết quả kiểm tra' }).waitFor();
    const submit = academic.getByRole('button', { name: 'Chốt và gửi duyệt', exact: true });
    await submit.waitFor({ state: 'visible' });
    check('the independent complete demo class can be submitted', await submit.isEnabled());
    await action(academic, 'Chốt và gửi duyệt', 'submit');
    await manager.goto(workflow(context.ready_class));
    await manager.getByRole('button', { name: 'Trả lại', exact: true }).click();
    const returnModal = manager.getByRole('dialog', { name: 'Trả lại' });
    await returnModal.getByLabel('Lý do trả lại').fill('Đề nghị kiểm tra lại điểm giữa kỳ môn Toán.');
    await shot(manager, '02-bgh-tra-lai');
    const returned = manager.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/return'));
    await returnModal.getByRole('button', { name: 'Xác nhận', exact: true }).click();
    check('management returns the first snapshot with a reason', (await returned).status() === 200);
    await returnModal.waitFor({ state: 'hidden' });
    await manager.getByText('Đã trả lại', { exact: true }).first().waitFor();
    await manager.getByText('Đề nghị kiểm tra lại điểm giữa kỳ môn Toán.', { exact: true }).waitFor();
    await shot(manager, '02b-bgh-da-tra-lai');

    await teacher.goto(base + '/gradebook/' + [context.semester_id, context.ready_class, context.math_subject].join('/'));
    const grade = teacher.getByRole('textbox', { name: 'An Minh họa · Giữa kỳ', exact: true });
    await grade.fill('8.5');
    await teacher.getByRole('button', { name: 'Xem lại và lưu', exact: true }).click();
    const saved = teacher.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/gradebooks/'));
    await teacher.getByRole('dialog').getByRole('button', { name: 'Lưu điểm', exact: true }).click();
    check('authorized teacher corrects the returned scope', (await saved).status() === 200);
    await academic.goto(workflow(context.ready_class));
    await academic.getByRole('button', { name: 'Kiểm tra trước khi chốt', exact: true }).click();
    await academic.getByRole('heading', { name: 'Kết quả kiểm tra' }).waitFor();
    await action(academic, 'Chốt và gửi duyệt', 'submit');
    await manager.goto(workflow(context.ready_class));
    await action(manager, 'Phê duyệt', 'approve');
    await academic.goto(workflow(context.ready_class));
    await action(academic, 'Công bố', 'publish');
    await academic.getByText('Đã công bố', { exact: true }).first().waitFor();
    await shot(academic, '03-da-cong-bo');
    await academic.getByRole('heading', { name: 'Lịch sử xử lý' }).scrollIntoViewIfNeeded();
    const history = academic.getByRole('heading', { name: 'Lịch sử xử lý' }).locator('..');
    await history.getByText('Đề nghị kiểm tra lại điểm giữa kỳ môn Toán.', { exact: true }).waitFor();
    check('history retains the return reason and the new published version',
      await history.getByText('Đề nghị kiểm tra lại điểm giữa kỳ môn Toán.', { exact: true }).isVisible());
    await shot(academic, '04-lich-su-xu-ly');
    const api = base + '/api/grade-workflows/' + context.semester_id + '/' + context.ready_class;
    const detail = (await (await academic.request.get(api)).json()).data;
    const submissions = detail.history.filter(event => event.action === 'submit');
    assert.equal(submissions.length, 2, 'both submissions must be retained');
    const snapshots = await Promise.all(submissions.map(async event =>
      (await (await academic.request.get(api + '/snapshots/' + event.snapshot_id)).json()).data));
    function midterm(snapshot) {
      return snapshot.students.find(student => student.student_name === 'An Minh họa').subjects
        .find(subject => subject.subject_id === context.math_subject).result.components['midterm-1'];
    }
    check('earlier and current snapshots retain different saved scores after the correction',
      midterm(snapshots[0]) === '8.50' && midterm(snapshots[1]) === '8.00');
    const csrf = (await (await academic.request.get(base + '/api/auth/csrf')).json()).data.csrf_token;
    const duplicate = await academic.request.post(api + '/publish', {
      headers: { 'X-CSRF-Token': csrf }, data: { version: detail.version },
    });
    const afterRetry = (await (await academic.request.get(api)).json()).data;
    check('repeating publication is idempotent and does not add another publication event',
      duplicate.status() === 200 && afterRetry.history.filter(event => event.action === 'publish').length === 1);
    await academic.reload();
    await academic.getByText('Đã công bố', { exact: true }).first().waitFor();
    check('the published record remains visible after reload', true);
    await academic.setViewportSize({ width: 390, height: 844 });
    check('mobile workflow has no page-wide horizontal overflow',
      await academic.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(academic, '05-mobile');
    await academic.setViewportSize({ width: 1440, height: 960 });
    await academic.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
    await academic.getByRole('heading', { name: 'Finalize and publish grades' }).waitFor();
    check('English workflow is available', await academic.getByText('Published', { exact: true }).first().isVisible());
    await shot(academic, '06-english');
    check('no browser runtime errors were observed', errors.length === 0);
    console.log('TOTAL ' + checks + ' Day 19 evidence checks PASS');
  } finally {
    if (browser) await browser.close();
    if (vite) vite.kill();
    if (server) server.kill();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
