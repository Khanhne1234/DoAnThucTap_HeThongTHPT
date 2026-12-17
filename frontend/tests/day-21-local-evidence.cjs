// Read-only Day 21 demonstration evidence. Never prints or photographs credentials.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const browserRequire = process.env.THPT_PLAYWRIGHT_PACKAGE ? createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE) : require;
const { chromium } = browserRequire('playwright');
const root = path.resolve(__dirname, '../..');
const credentials = JSON.parse(fs.readFileSync(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
const output = process.env.THPT_EVIDENCE_DIR || path.join(root, 'docs/progress/day-21/giao-dien');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(20000);
    await page.goto(base + '/login');
    await page.locator('#username').fill('demo.homeroom');
    await page.locator('#password').fill(credentials['demo.homeroom'].password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL('**/dashboard');
    await page.goto(base + '/homeroom-tracking');
    async function api(url) {
      const response = await page.request.get(base + url);
      assert.equal(response.status(), 200, 'Expected authenticated read');
      return (await response.json()).data;
    }
    async function capture(name, fullPage = true) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(output, name + '.png'), fullPage, animations: 'disabled', mask: [page.locator('input[type=password]')] });
    }
    const classes = (await api('/api/homeroom-tracking/classes')).items;
    const cls = classes.find(item => item.code === '11A1');
    assert.ok(cls, '11A1 is an actual assigned homeroom');
    const classSelect = page.locator('#hr-class');
    await classSelect.locator('option[value="' + cls.id + '"]').waitFor({ state: 'attached' });
    await classSelect.selectOption(String(cls.id));
    const students = (await api('/api/homeroom-tracking/classes/' + cls.id + '/students')).items;
    const student = students.find(item => item.code === 'HS001');
    assert.ok(student, 'HS001 belongs to the assigned homeroom');
    await page.locator('#hr-student option[value="' + student.id + '"]').waitFor({ state: 'attached' });
    await capture('01-lop-chu-nhiem');
    await page.locator('#hr-student').selectOption(String(student.id));
    const timeline = page.getByTestId('homeroom-timeline');
    await timeline.getByText(student.full_name, { exact: true }).waitFor();
    const records = (await api('/api/homeroom-tracking/classes/' + cls.id + '/students/' + student.id + '/records')).items;
    assert.ok(records.some(item => item.kind === 'note'), 'Demo has an internal follow-up');
    assert.ok(records.some(item => item.kind === 'reward'), 'Demo has an award');
    const decision = records.find(item => item.kind === 'discipline' && item.status === 'decision');
    assert.ok(decision, 'Demo has a documented disciplinary decision');
    await timeline.getByText(decision.title, { exact: true }).waitFor();
    await capture('02-dong-thoi-gian');
    await timeline.locator('li').filter({ hasText: decision.title }).getByRole('button').click();
    const detail = page.getByTestId('homeroom-detail');
    await detail.getByText(decision.title, { exact: true }).waitFor();
    assert.ok(decision.decision_reference, 'Decision must have a reference');
    await detail.getByText(decision.decision_reference, { exact: true }).waitFor();
    assert.ok(!(await detail.innerText()).includes('"class_id"'), 'History is shown without raw implementation JSON');
    await capture('03-chi-tiet-quyet-dinh');
    await page.setViewportSize({ width: 390, height: 844 });
    await capture('04-mobile', false);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Mobile view fits viewport');
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator('.language-switcher select').selectOption('en');
    await page.getByRole('heading', { name: /Homeroom/i }).first().waitFor();
    await capture('05-english');
    console.log('PASS real UI: assigned class, student timeline, documented decision, mobile and English');
  } finally { await browser.close(); }
}
main().catch(error => { console.error('FAIL Day 21 read-only evidence:', error.message); process.exitCode = 1; });
