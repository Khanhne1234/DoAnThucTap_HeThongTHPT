// Evidence reads the existing local demo; --isolated performs writes in a utility-owned DB.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { createRequire } = require('node:module');
const path = require('node:path');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const { isTemporary, startServers, startVite } = require('../../backend/tests/day-11-13-isolation.cjs');

const root = path.resolve(__dirname, '../..');
const isolated = process.argv.includes('--isolated');
const target = path.join(root, 'docs/progress/day-16/giao-dien');
let base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
let server, vite, browser;
let checks = 0;
const errors = [];

function check(label, value) {
  assert.ok(value, label);
  checks++;
  console.log('PASS ' + label);
}

async function login(name, password) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(17000);
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base + '/login');
  await page.locator('#username').fill(name);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/dashboard');
  return page;
}

function cli(script, input) {
  const result = spawnSync(process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe',
    [path.join(root, 'backend/tests', script)], { input: JSON.stringify(input), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

async function isolatedFlow() {
  assert.ok(isTemporary(), 'Use test-db-run.php with --isolated');
  [server] = await startServers(process.env, 1);
  vite = await startVite(process.env, server.testPort);
  base = 'http://127.0.0.1:' + vite.testPort;
  const tag = randomBytes(6).toString('hex'), password = randomBytes(18).toString('hex');
  const fixture = cli('day-12-fixture.php', { action: 'create', tag, password });
  cli('day-16-grade-fixture.php', { action: 'prepare', fixture });
  if (process.argv.includes('--day17')) {
    await require('./day-17-gradebooks-ui.cjs').isolated({ login, cli, tag, password, fixture, base, check });
    return;
  }
  if (process.argv.includes('--day18')) {
    await require('./day-18-summary-ui.cjs').isolated({ login, tag, password, fixture, base, root, check });
    return;
  }
  const page = await login('d12-' + tag + '-SUBJECT_TEACHER', password);
  await page.getByRole('link', { name: 'Sổ điểm', exact: true }).click();
  await page.getByRole('link', { name: 'D11 Math' }).first().click();
  await page.getByRole('heading', { name: 'Sổ điểm · D11 Math' }).waitFor();
  const first = page.getByRole('textbox', { name: 'Fixture student · Thường xuyên 1', exact: true });
  const second = page.getByRole('textbox', { name: 'Fixture student · Thường xuyên 2', exact: true });
  check('unentered cell opens blank', await first.inputValue() === '');
  await first.fill('0');
  await second.fill('10.15');
  await page.getByRole('link', { name: 'Về danh sách sổ điểm' }).click();
  await page.getByRole('dialog', { name: /chưa lưu/ }).waitFor();
  await page.getByRole('button', { name: 'Tiếp tục nhập điểm', exact: true }).click();
  check('internal route guard keeps draft when Stay is chosen', await first.inputValue() === '0');
  const save = async () => {
    await page.getByRole('button', { name: 'Xem lại và lưu', exact: true }).click();
    const response = page.waitForResponse(res => res.request().method() === 'PUT' && res.url().includes('/api/gradebooks/'));
    await page.getByRole('dialog').getByRole('button', { name: 'Lưu điểm', exact: true }).click();
    return response;
  };
  check('invalid score triggers backend batch validation', (await save()).status() === 422);
  check('the exact rejected student/column shows an error', await second.getAttribute('aria-invalid') === 'true'
    && await page.getByText('Nhập từ 0 đến 10, tối đa 2 chữ số thập phân.', { exact: true }).isVisible());
  await second.fill('8,75');
  check('valid batch saves through the real API', (await save()).status() === 200);
  await page.getByText('Đã lưu điểm.', { exact: true }).waitFor();
  await page.reload();
  await first.waitFor();
  check('zero and decimal values persist after reload', await first.inputValue() === '0.00' && await second.inputValue() === '8.75');
  await second.fill('9.5');
  check('second batch edits existing grade', (await save()).status() === 200);
  await page.getByText('Đã lưu điểm.', { exact: true }).waitFor();
  await first.fill('3');
  await page.goBack({ waitUntil: 'commit', timeout: 3000 }).catch(() => {});
  await page.getByRole('dialog', { name: /chưa lưu/ }).waitFor();
  await page.getByRole('button', { name: 'Bỏ thay đổi', exact: true }).click();
  await page.waitForURL('**/gradebook');
  check('browser back can discard draft after explicit confirmation', true);
}

async function evidence() {
  const names = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  await fs.mkdir(target, { recursive: true });
  const shot = (page, file) => page.screenshot({ path: path.join(target, file + '.png'), animations: 'disabled',
    mask: [page.locator('input[type="password"]')], fullPage: false });
  const teacher = await login('demo.subject', names['demo.subject'].password);
  await teacher.goto(base + '/gradebook');
  const index = teacher.locator('.gradebook-index-table tbody');
  await index.locator('tr').first().waitFor();
  await shot(teacher, '01-danh-sach-so-diem');
  const gradebooks = (await (await teacher.request.get(base + '/api/gradebooks')).json()).data.items;
  const seeded = gradebooks.find(book => book.recorded > 0 && book.can_view_roster);
  assert.ok(seeded, 'demo.subject needs a seeded book');
  const url = '/gradebook/' + [seeded.semester_id, seeded.class_id, seeded.subject_id].join('/');
  await teacher.goto(base + url);
  const inputs = teacher.locator('.gradebook-grid input');
  await inputs.first().waitFor();
  const scores = await inputs.evaluateAll(elements => elements.map(input => input.value));
  check('real demo displays zero, decimals and blank score cells', scores.includes('0.00') && scores.includes('8.75') && scores.includes(''));
  await shot(teacher, '02-giao-vien-nhap-diem');

  const academic = await login('demo.academic', names['demo.academic'].password);
  await academic.goto(base + url);
  await academic.locator('.gradebook-grid tbody tr').first().waitFor();
  check('academic affairs has read-only view in default permissions', await academic.locator('.gradebook-grid input').count() === 0);
  await academic.getByRole('button', { name: 'Lịch sử sửa điểm' }).click();
  await academic.locator('dialog[open] tbody tr').first().waitFor();
  await shot(academic, '03-giao-vu-lich-su');

  const management = await login('demo.management', names['demo.management'].password);
  await management.goto(base + '/gradebook');
  await management.locator('.gradebook-index-table tbody tr').first().waitFor();
  check('management sees counts without student worksheet links', await management.locator('a[href^="/gradebook/"]').count() === 0);
  await shot(management, '04-tong-hop-ban-giam-hieu');

  await teacher.setViewportSize({ width: 390, height: 844 });
  check('390px mobile scroll stays within worksheet', await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    && await teacher.locator('.gradebook-grid-wrap').evaluate(el => el.scrollWidth > el.clientWidth));
  await shot(teacher, '05-mobile');
  await teacher.setViewportSize({ width: 1440, height: 960 });
  await teacher.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
  await teacher.getByRole('columnheader', { name: 'Midterm', exact: true }).waitFor();
  check('English translates the grade columns and actions', await teacher.getByRole('button', { name: 'Review and save' }).count() === 1);
  await shot(teacher, '06-english');
}

async function run() {
  browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER
    || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  try {
    if (isolated) await isolatedFlow();
    else if (process.argv.includes('--day17')) await require('./day-17-gradebooks-ui.cjs').evidence({ login, base, root, check });
    else await evidence();
    check('no runtime errors', !errors.length);
    console.log('TOTAL ' + checks + ' gradebook UI checks PASS');
  } finally {
    await browser.close();
    if (vite) vite.kill();
    if (server) server.kill();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
