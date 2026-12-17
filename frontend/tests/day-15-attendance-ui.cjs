// Read-only evidence on the local demo. Bulk changes remain in browser memory.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');

const root = path.resolve(__dirname, '../..');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
const target = path.join(root, 'docs/progress/day-15/giao-dien');
let checks = 0;

function check(message, condition) {
  assert.ok(condition, message);
  checks++;
  console.log('PASS ' + message);
}

async function run() {
  const credentials = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  await fs.mkdir(target, { recursive: true });
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.THPT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  });
  const errors = [];
  async function login(username) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/login');
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(credentials[username].password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL('**/dashboard');
    return page;
  }

  const shot = (page, file) => page.screenshot({ path: path.join(target, file + '.png'), fullPage: false, animations: 'disabled' });
  const openReport = async page => {
    await page.goto(base + '/attendance');
    await page.getByRole('heading', { name: 'Lịch sử theo tiết', exact: true }).waitFor();
    await page.locator('.attendance-table tbody tr').first().waitFor();
  };
  try {
    const teacher = await login('demo.subject');
    await teacher.locator('.attendance-panel .attendance-counts').waitFor();
    check('dashboard loads verified attendance counts', await teacher.locator('.attendance-panel .attendance-counts dd').count() === 2);
    await teacher.goto(base + '/timetables');
    const cards = teacher.locator('.timetable-grid-wrap .timetable-card.is-published');
    await cards.first().waitFor();
    let opened = false;
    for (const card of await cards.all()) {
      await card.click();
      const dialog = teacher.locator('dialog[open]');
      const link = dialog.getByRole('link', { name: 'Điểm danh', exact: true });
      if (await link.waitFor({ timeout: 1600 }).then(() => true, () => false)) {
        await link.click();
        await teacher.getByRole('heading', { name: 'Điểm danh', exact: true }).waitFor();
        const review = teacher.getByRole('button', { name: 'Xem lại và lưu', exact: true });
        if (await review.count() && await teacher.locator('.attendance-table tbody tr').count() >= 2) {
          opened = true;
          break;
        }
        await teacher.goBack();
        await cards.first().waitFor();
      } else {
        await dialog.locator('.catalog-close').click();
      }
    }
    check('open published teaching lesson through timetable', opened);
    const editorPath = teacher.url();
    const rows = teacher.locator('.attendance-table tbody tr');
    const name = (await rows.first().locator('th').innerText()).split('\n')[0];
    await teacher.getByLabel('Tìm theo tên hoặc mã học sinh').fill(name);
    check('search filters roster by name', await rows.count() >= 1 && await rows.first().locator('th').innerText().then(text => text.includes(name)));
    await teacher.getByLabel('Tìm theo tên hoặc mã học sinh').clear();
    await teacher.getByRole('button', { name: 'Đánh dấu tất cả có mặt' }).click();
    check('explicit all-present updates all draft rows', (await rows.getByRole('combobox').evaluateAll(selects => selects.every(select => select.value === 'present'))));
    await rows.nth(0).getByRole('checkbox').check();
    await rows.nth(1).getByRole('checkbox').check();
    await teacher.locator('.attendance-bulk select').selectOption('late');
    await teacher.getByRole('button', { name: 'Áp dụng cho học sinh đã chọn' }).click();
    check('bulk update affects both selected rows', (await rows.nth(0).getByRole('combobox').inputValue()) === 'late'
      && (await rows.nth(1).getByRole('combobox').inputValue()) === 'late');
    await rows.last().getByRole('combobox').selectOption('');
    await teacher.getByRole('button', { name: 'Xem lại và lưu' }).click();
    await teacher.locator('dialog[open]').getByText('Còn 1 học sinh chưa điểm danh.', { exact: false }).waitFor();
    check('save review discloses remaining unrecorded student', true);
    await teacher.locator('dialog[open] .catalog-close').click();
    await teacher.goto(editorPath);
    await rows.first().waitFor();
    await shot(teacher, '01-giao-vien-diem-danh');

    const academic = await login('demo.academic');
    await openReport(academic);
    check('academic sees class rollups', await academic.getByRole('heading', { name: 'Lớp', exact: true }).count() === 1);
    await shot(academic, '02-thong-ke-theo-lop');
    await academic.getByLabel('Tổng hợp theo').selectOption('grade');
    await academic.getByRole('heading', { name: 'Khối', exact: true }).waitFor();
    check('grade rollup loads after filter selection', await academic.locator('.attendance-group').count() > 0);

    const student = await login('demo.student');
    await openReport(student);
    check('student sees per-lesson history only', await student.getByRole('heading', { name: 'Lớp', exact: true }).count() === 0
      && await student.getByText('Ghi chú nội bộ', { exact: true }).count() === 0);
    await shot(student, '03-lich-su-hoc-sinh');

    const guardian = await login('demo.guardian');
    await openReport(guardian);
    const children = guardian.locator('#attendance-child');
    check('guardian can select another child', await children.locator('option').count() >= 2);
    const child = await children.locator('option').nth(1).getAttribute('value');
    const response = guardian.waitForResponse(r => r.url().includes('/students/' + child + '/attendance?'));
    await children.selectOption(child);
    check('second linked child loaded from backend', (await response).status() === 200);
    await guardian.getByRole('heading', { name: 'Lịch sử theo tiết' }).waitFor();
    await shot(guardian, '04-phu-huynh');
    await guardian.setViewportSize({ width: 390, height: 844 });
    check('390px viewport has no page overflow', await guardian.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(guardian, '05-mobile');
    await guardian.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
    await guardian.getByRole('heading', { name: 'Attendance by lesson' }).waitFor();
    check('English attendance report translated', await guardian.getByRole('heading', { name: 'Summary', exact: true }).count() === 1);
    await shot(guardian, '06-english');
    check('no browser runtime errors', !errors.length);
    console.log('TOTAL ' + checks + ' attendance UI checks PASS');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
