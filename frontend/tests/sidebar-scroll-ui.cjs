// Read-only regression for navigating from a scrolled dashboard.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');

const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
const cases = [
  { username: 'demo.management', route: '/lesson-periods', title: 'Khung giờ học' },
  { username: 'demo.academic', route: '/lesson-periods', title: 'Khung giờ học' },
  { username: 'demo.subject', route: '/gradebook', title: 'Sổ điểm' },
];

async function login(browser, credentials, username, viewport) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(15000);
  await page.goto(base + '/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(credentials[username].password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.locator('.dashboard-v1-quick').waitFor();
  return page;
}

async function scrollDocument(page) {
  await page.evaluate(() => window.scrollTo(0, 550));
  assert.ok(await page.evaluate(() => window.scrollY > 100), 'source page must be scrolled');
}

async function checkDestination(page, route, title) {
  await page.waitForURL('**' + route);
  await page.getByRole('heading', { level: 1, name: title, exact: true }).waitFor();
  await page.locator('.dashboard-main tbody tr').first().waitFor();
  assert.equal(await page.evaluate(() => window.scrollY), 0, route + ' retained the source scroll offset');
  const header = await page.locator('.dashboard-header').boundingBox();
  assert.ok(header && header.y >= 0, route + ' header should be visible at the top');
}

async function run() {
  const credentials = JSON.parse(await fs.readFile(path.resolve(__dirname, '../../backend/storage/private/dev-users.local.json'), 'utf8'));
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.THPT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  });
  try {
    for (const { username, route, title } of cases) {
      const page = await login(browser, credentials, username, { width: 1428, height: 688 });
      const sidebar = page.locator('.dashboard-desktop-sidebar .sidebar-scroll');
      const link = sidebar.locator('a[href="' + route + '"]');
      await link.scrollIntoViewIfNeeded();
      await sidebar.evaluate(menu => { menu.scrollTop = Math.max(menu.scrollTop, 32); });
      const menuOffset = await sidebar.evaluate(menu => menu.scrollTop);
      assert.ok(menuOffset > 0, username + ': menu should be scrolled to reach the target');
      await scrollDocument(page);
      await link.click();
      await checkDestination(page, route, title);
      assert.equal(await sidebar.evaluate(menu => menu.scrollTop), menuOffset, username + ': sidebar lost its own scroll position');
      assert.ok((await page.locator('.dashboard-desktop-sidebar .school-sidebar').boundingBox()).y >= 0);
      console.log('PASS ' + username + ': content starts at top, sidebar keeps its position');
      await page.close();
    }

    const mobile = await login(browser, credentials, 'demo.subject', { width: 390, height: 844 });
    await scrollDocument(mobile);
    await mobile.locator('.mobile-bottom-nav a[href="/gradebook"]').click();
    await checkDestination(mobile, '/gradebook', 'Sổ điểm');
    console.log('PASS mobile bottom navigation: content starts at top');

    const menuButton = mobile.getByRole('button', { name: 'Mở menu' });
    await menuButton.click();
    const drawer = mobile.getByRole('dialog');
    await drawer.locator('a[href="/timetables"]').click();
    await mobile.waitForURL('**/timetables');
    await mobile.getByRole('heading', { level: 1, name: 'Thời khóa biểu', exact: true }).waitFor();
    await drawer.waitFor({ state: 'hidden' });
    assert.equal(await mobile.evaluate(() => window.scrollY), 0);
    assert.ok(await menuButton.evaluate(button => button === document.activeElement), 'drawer should return focus to its opener');
    console.log('PASS mobile sidebar: closes and restores focus without scrolling');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
