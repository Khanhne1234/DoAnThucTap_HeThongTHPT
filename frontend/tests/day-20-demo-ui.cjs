// Read-only checks against the separately prepared development demo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
const credentials = JSON.parse(fs.readFileSync(path.join(__dirname, '../../backend/storage/private/dev-users.local.json'), 'utf8'));
let checks = 0;
function check(name, value) { assert.ok(value, name); console.log('PASS ' + name); checks++; }
async function main() {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  try {
    async function login(username) {
      const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
      await page.goto(base + '/login');
      await page.locator('#username').fill(username);
      await page.locator('#password').fill(credentials[username].password);
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await page.waitForURL('**/dashboard');
      await page.goto(base + '/learning-results');
      await page.locator('[data-testid="learning-result-detail"]').waitFor();
      return page;
    }
    const student = await login('demo.student');
    const periodsResponse = await student.request.get(base + '/api/learning-results/me/periods');
    const periods = (await periodsResponse.json()).data.items;
    const published = periods.find(item => item.status === 'published');
    const snapshot = (await (await student.request.get(base + '/api/learning-results/me/snapshots/' + published.snapshot_id)).json()).data;
    const numericSubject = snapshot.subjects.find(subject => subject.mode === 'numeric');
    assert.ok(numericSubject, 'Demo snapshot needs a numeric subject');
    const row = student.getByRole('row').filter({ hasText: numericSubject.subject_name });
    check('Student UI matches the first published numeric subject from API', (await row.innerText()).includes(String(numericSubject.value)));
    check('Student UI identifies the published student and class', (await student.locator('[data-testid="learning-result-detail"]').innerText()).includes(snapshot.student.full_name) && (await student.locator('[data-testid="learning-result-detail"]').innerText()).includes(snapshot.period.class_name));
    const guardian = await login('demo.guardian');
    const options = await guardian.locator('#learning-child option').count();
    check('Guardian can select at least two children', options >= 2);
    const values = await guardian.locator('#learning-child option').evaluateAll(nodes => nodes.map(node => node.value));
    for (const value of values.slice(0, 2)) {
      await guardian.locator('#learning-child').selectOption(value);
      const json = (await (await guardian.request.get(base + '/api/learning-results/children/' + value + '/periods')).json()).data;
      const item = json.items.find(entry => entry.status === 'published');
      assert.ok(item, 'A demo child has no published snapshot');
      const details = (await (await guardian.request.get(base + '/api/learning-results/children/' + value + '/snapshots/' + item.snapshot_id)).json()).data;
      await guardian.locator('[data-testid="learning-result-detail"]').getByText(details.student.full_name, { exact: true }).waitFor();
      const subject = details.subjects.find(item => item.mode === 'numeric');
      assert.ok(subject, 'Demo snapshot needs a numeric subject');
      const subjectRow = guardian.getByRole('row').filter({ hasText: subject.subject_name });
      check('Guardian UI matches published subject for child ' + value, (await subjectRow.innerText()).includes(String(subject.value)));
    }
    const selectedChild = await guardian.locator('#learning-child').inputValue();
    const childPeriods = (await (await guardian.request.get(base + '/api/learning-results/children/' + selectedChild + '/periods')).json()).data.items;
    const unpublished = childPeriods.find(item => item.status === 'unpublished');
    assert.ok(unpublished, 'A demo child needs an unpublished semester');
    await guardian.locator('#learning-year').selectOption(String(unpublished.academic_year_id));
    await guardian.locator('#learning-semester').selectOption(`${unpublished.semester_id}:${unpublished.class_id}:`);
    const emptyState = guardian.getByText('Kỳ này chưa công bố kết quả học tập.', { exact: true });
    await emptyState.waitFor();
    check('A demo school year has the unpublished state', await emptyState.isVisible());
    await student.close();
    await guardian.close();
    console.log('Real demo UI checks: ' + checks + ' PASS');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
