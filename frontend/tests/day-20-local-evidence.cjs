// Read-only browser evidence against the already-seeded local demo instance.
// Credentials are read locally and are never printed or captured in screenshots.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createRequire } = require('node:module');
// THPT_PLAYWRIGHT_PACKAGE points at a package.json in a Playwright installation.
// The fallback is the local setup used for the original Day 20 evidence run.
const playwrightPackage = process.env.THPT_PLAYWRIGHT_PACKAGE || 'C:/Users/ACER/AppData/Local/Temp/thpt-day20-browser/package.json';
const { chromium } = createRequire(playwrightPackage)('playwright');
const root = path.resolve(__dirname, '../..');
const target = path.join(root, 'docs/progress/day-20/giao-dien');
const users = JSON.parse(fs.readFileSync(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
const base = process.env.THPT_EVIDENCE_BASE || 'http://127.0.0.1:5173';
fs.mkdirSync(target, { recursive: true });

async function login(browser, name, viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(base + '/login');
  await page.locator('#username').fill(name);
  await page.locator('#password').fill(users[name].password);
  await page.locator('form button[type=submit]').click();
  await page.waitForURL('**/dashboard');
  await page.goto(base + '/learning-results');
  return { context, page };
}
async function api(page, url) {
  const response = await page.request.get(base + url);
  assert.equal(response.status(), 200, 'API must succeed: ' + url.replace(/\d+/g, ':id'));
  return (await response.json()).data;
}
async function capture(page, filename, fullPage = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(target, filename + '.png'), fullPage,
    animations: 'disabled', mask: [page.locator('input[type=password]')] });
}
async function detail(page, prefix) {
  const periods = await api(page, prefix + '/periods');
  const period = periods.items.find(x => x.status === 'published' && x.class_name.includes('D20'));
  assert.ok(period, 'Published D20 period exists');
  const result = await api(page, prefix + '/snapshots/' + period.snapshot_id);
  const math = result.subjects.find(x => x.subject_name.toLocaleLowerCase('vi').includes('toán'));
  assert.ok(math, 'Published mathematics result exists');
  return { period, result, math };
}
async function main() {
  const raw = spawnSync(process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe', [path.join(__dirname, 'day-20-snapshot-readonly.php')], { encoding: 'utf8' });
  assert.equal(raw.status, 0, 'Published snapshot read succeeded');
  const snapshotValues = JSON.parse(raw.stdout);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const student = await login(browser, 'demo.student', { width: 1440, height: 960 });
    const sr = await detail(student.page, '/api/learning-results/me');
    assert.equal(Number(sr.math.value), 0, 'Published student math is 0');
    assert.equal(Number(sr.math.value), Number(snapshotValues[sr.result.student.id]), 'Student API agrees with published snapshot');
    await student.page.getByTestId('learning-result-detail').waitFor();
    console.log('Student math row:', await student.page.getByRole('row').filter({ hasText: sr.math.subject_name }).textContent());
    await student.page.getByRole('row').filter({ hasText: sr.math.subject_name }).getByText(/^0(?:\.0+)?$/, { exact: true }).waitFor();
    await capture(student.page, '01-hoc-sinh-da-cong-bo');
    console.log('PASS Student API and UI agree on published mathematics 0');

    const guardian = await login(browser, 'demo.guardian', { width: 1440, height: 960 });
    await guardian.page.locator('#learning-child').waitFor();
    const children = (await api(guardian.page, '/api/learning-results/children')).items;
    assert.equal(children.length, 2, 'Two active linked children');
    const found = [];
    for (const child of children) {
      await guardian.page.locator('#learning-child').selectOption(String(child.id));
      const response = await detail(guardian.page, '/api/learning-results/children/' + child.id);
      assert.equal(Number(response.math.value), Number(snapshotValues[child.id]), 'Guardian API agrees with published snapshot');
      const area = guardian.page.getByTestId('learning-result-detail');
      await area.getByText(child.full_name, { exact: true }).waitFor();
      const value = Number(response.math.value);
      await area.getByRole('row').filter({ hasText: response.math.subject_name }).getByText(new RegExp('^' + value + '(?:\\.0+)?$')).waitFor();
      found.push(Number(response.math.value));
      await capture(guardian.page, '02-phu-huynh-con-' + found.length);
    }
    assert.deepEqual(found.sort((a,b) => a-b), [0,7]);
    console.log('PASS Guardian switched children; API/UI math values match 0 and 7');

    const periods = await api(guardian.page, '/api/learning-results/children/' + children[1].id + '/periods');
    const unpublished = periods.items.find(x => x.status === 'unpublished');
    assert.ok(unpublished, 'Unpublished semester available');
    await guardian.page.locator('#learning-year').selectOption(String(unpublished.academic_year_id));
    const key = `${unpublished.semester_id}:${unpublished.class_id}:`;
    await guardian.page.locator('#learning-semester').selectOption(key);
    await guardian.page.getByText('Kỳ này chưa công bố kết quả học tập.', { exact: true }).waitFor();
    assert.equal(await guardian.page.getByTestId('learning-result-detail').count(), 0);
    await capture(guardian.page, '03-ky-chua-cong-bo');
    console.log('PASS Unpublished semester displays empty state');

    await student.page.setViewportSize({ width: 390, height: 844 });
    await student.page.getByTestId('learning-result-detail').waitFor();
    await capture(student.page, '04-mobile', false);
    assert.equal(await student.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'Mobile content fits viewport');
    await student.page.getByRole('row').filter({ hasText: sr.math.subject_name }).scrollIntoViewIfNeeded();
    await capture(student.page, '04b-mobile-bang-diem', false);
    await student.page.setViewportSize({ width: 1440, height: 960 });
    await student.page.locator('.language-switcher select').selectOption('en');
    await student.page.getByRole('heading', { name: 'Learning results', exact: true }).waitFor();
    await capture(student.page, '05-english');
    console.log('PASS Mobile viewport and English interface');
    await student.context.close();
    await guardian.context.close();
  } finally { await browser.close(); }
}
main().catch(error => { console.error('FAIL Day 20 local evidence:', error.message); process.exitCode = 1; });
