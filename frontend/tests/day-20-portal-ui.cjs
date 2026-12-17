// UI-only tests: all API calls are intercepted, so no database or real session is touched.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');

const student = id => ({ id, code: 'HS' + id, full_name: id === 1 ? 'An Minh họa' : 'Bình Minh họa' });
const period = (id, year, published = true) => ({ academic_year_id: year, year_name: year === 1 ? '2025–2026' : '2026–2027', semester_id: year, semester_number: 1, semester_name: 'Học kỳ I', class_id: id, class_name: '10A' + id, status: published ? 'published' : 'unpublished', published_at: published ? '2026-01-20 10:00:00' : null, snapshot_id: published ? id : null });
let role = 'GUARDIAN';
let noChildren = false;
let failPeriods = false;
let slowChild = false;
let checks = 0;
function check(label, condition) { assert.ok(condition, label); console.log('PASS ' + label); checks++; }

async function main() {
  let vite, browser;
  try {
    vite = await startVite(process.env, 9);
    browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', error => { errors.push(error.message); console.error('Browser error:', error.message); });
    page.on('console', message => { if (message.type() === 'error') console.error('Console:', message.text()); });
    page.on('requestfailed', request => console.error('Request failed:', request.url(), request.failure()?.errorText));
    await page.route('**/api/**', async route => {
      const pathname = new URL(route.request().url()).pathname;
      if (!pathname.startsWith('/api/')) return route.continue();
      let data = { permissions: [] };
      let status = 200;
      if (pathname === '/api/auth/me') data = { user: { id: role === 'STUDENT' ? 2 : 1, name: 'Demo', roles: [{ code: role }] } };
      else if (pathname === '/api/learning-results/children') data = { items: noChildren ? [] : [student(1), student(2)] };
      else if (pathname.includes('/learning-results/') && pathname.endsWith('/periods')) {
        const id = pathname.includes('/me/') ? 1 : Number(pathname.split('/')[4]);
        if (slowChild && id === 1) await new Promise(resolve => setTimeout(resolve, 1000));
        if (failPeriods) { status = 500; data = {}; }
        else if (id !== 1 && id !== 2) { status = 403; data = {}; }
        else data = { student: student(id), items: [period(id, 2, false), period(id, 1)] };
      } else if (pathname.includes('/snapshots/')) {
        const id = Number(pathname.split('/').pop());
        data = { student: student(id), period: period(id, 1), learning: { status: 'complete', level: 'good' }, subjects: [{ subject_id: 1, subject_name: 'Toán', mode: 'numeric', value: id === 1 ? 0 : 8.5 }, { subject_id: 2, subject_name: 'Giáo dục thể chất', mode: 'qualitative', value: 'pass' }] };
      }
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ data }) }).catch(() => {});
    });
    const base = 'http://127.0.0.1:' + vite.testPort;
    await page.goto(base + '/learning-results');
    await page.locator('[data-testid="learning-result-detail"]').waitFor().catch(async error => { console.error('Page:', await page.locator('body').innerText()); throw error; });
    check('Guardian can see the first child and a real zero', (await page.locator('[data-testid="learning-result-detail"]').innerText()).includes('An Minh họa') && (await page.getByRole('row').filter({ hasText: 'Toán' }).innerText()).includes('0'));
    check('Qualitative result is translated', (await page.getByRole('row').filter({ hasText: 'Giáo dục thể chất' }).innerText()).includes('Đạt'));
    await page.locator('#learning-child').selectOption('2');
    await page.getByText('Bình Minh họa', { exact: true }).waitFor();
    check('Changing child updates detail', (await page.locator('[data-testid="learning-result-detail"]').innerText()).includes('8.5'));
    await page.locator('#learning-year').selectOption('2');
    await page.getByText('Kỳ này chưa công bố kết quả học tập.').waitFor();
    check('Unpublished semester is distinct and hides detail', await page.getByText('Kỳ này chưa công bố kết quả học tập.').isVisible() && await page.locator('[data-testid="learning-result-detail"]').count() === 0);
    slowChild = true;
    await page.locator('#learning-child').selectOption('1');
    await page.locator('#learning-child').selectOption('2');
    await page.getByText('Bình Minh họa', { exact: true }).waitFor();
    await page.waitForTimeout(1200);
    check('Late response after rapid child switch never replaces selected child', (await page.locator('[data-testid="learning-result-detail"]').innerText()).includes('Bình Minh họa'));
    slowChild = false;
    await page.goto(base + '/learning-results?student_id=999');
    await page.getByRole('alert').waitFor();
    check('Saved URL for an unauthorized child shows no results', await page.locator('[data-testid="learning-result-detail"]').count() === 0);
    noChildren = true;
    await page.goto(base + '/learning-results');
    await page.getByText('Phụ huynh chưa có học sinh được liên kết.').waitFor();
    check('No linked children gets a separate message', await page.getByText('Phụ huynh chưa có học sinh được liên kết.').isVisible());
    noChildren = false;
    failPeriods = true;
    await page.reload();
    await page.getByRole('alert').waitFor();
    failPeriods = false;
    await page.getByRole('button', { name: 'Thử lại' }).click();
    await page.locator('[data-testid="learning-result-detail"]').waitFor();
    check('A failed request offers a working retry', true);
    role = 'STUDENT';
    await page.goto(base + '/learning-results');
    await page.locator('[data-testid="learning-result-detail"]').waitFor();
    check('Switching sessions hides guardian child selector', await page.locator('#learning-child').count() === 0);
    await page.setViewportSize({ width: 360, height: 780 });
    check('Mobile page does not require horizontal page scrolling', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await page.evaluate(() => localStorage.setItem('thpt.language', 'en'));
    await page.reload();
    await page.getByRole('heading', { name: 'Learning results', exact: true }).waitFor();
    check('English view displays translated qualitative result', (await page.getByRole('row').filter({ hasText: 'Giáo dục thể chất' }).innerText()).includes('Pass'));
    check('No uncaught browser errors', errors.length === 0);
    console.log('UI checks: ' + checks + ' PASS');
  } finally {
    if (browser) await browser.close();
    if (vite) vite.kill();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
