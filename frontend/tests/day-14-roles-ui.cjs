// Read-only regression of the eleven existing development accounts.
// Credentials remain in ignored local files and are never printed.
const { createRequire } = require('node:module');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const root = path.resolve(__dirname, '../..');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
const users = {
  'demo.management': ['MANAGEMENT'], 'demo.academic': ['ACADEMIC_AFFAIRS'],
  'demo.subject': ['SUBJECT_TEACHER'], 'demo.homeroom': ['HOMEROOM_TEACHER'],
  'demo.student': ['STUDENT'], 'demo.guardian': ['GUARDIAN'],
  'demo.teacher': ['SUBJECT_TEACHER', 'HOMEROOM_TEACHER'],
  'demo.literature': ['SUBJECT_TEACHER'], 'demo.physics': ['SUBJECT_TEACHER'],
  'demo.chemistry': ['SUBJECT_TEACHER'], 'demo.biology': ['SUBJECT_TEACHER'],
};
(async () => {
  const credentials = {
    ...JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8')),
    ...JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-day12-users.local.json'), 'utf8')),
  };
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  let passed = 0;
  try {
    for (const [username, expected] of Object.entries(users)) {
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(20000);
        await page.goto(base + '/login');
        await page.locator('#username').fill(username);
        await page.locator('#password').fill(credentials[username].password);
        await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
        await page.waitForURL('**/dashboard', { timeout: 20000 });
        const response = await page.request.get(base + '/api/auth/me');
        assert.equal(response.status(), 200);
        const user = (await response.json()).data.user;
        const roles = user.roles.map(role => role.code);
        for (const role of expected) assert.ok(roles.includes(role), `${username}: missing ${role}`);
        console.log('PASS ' + username + ' login and roles'); passed++;
        await page.goto(base + '/timetables');
        await page.getByRole('heading', { name: 'Thời khóa biểu', exact: true }).waitFor();
        await page.locator('.timetable-page [role=status]').waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
        assert.equal(await page.locator('.timetable-page [role=alert]').count(), 0, username + ': timetable error');
        console.log('PASS ' + username + ' timetable'); passed++;
      } finally { await context.close(); }
    }
    console.log('TOTAL ' + passed + ' PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error('FAIL ' + error.message); process.exitCode = 1; });
