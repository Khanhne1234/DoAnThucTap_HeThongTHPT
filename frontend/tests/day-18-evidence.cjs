// Read-only acceptance evidence from the existing local development database.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');

const root = path.resolve(__dirname, '../..');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
const target = path.join(root, 'docs/progress/day-18/giao-dien');

async function main() {
  const users = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  await fs.mkdir(target, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: process.env.THPT_BROWSER
    || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const errors = [];
  const pages = [];
  async function login(name) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    pages.push(page);
    page.setDefaultTimeout(20000);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/login');
    await page.locator('#username').fill(name);
    await page.locator('#password').fill(users[name].password);
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await page.waitForURL('**/dashboard');
    return page;
  }
  async function capture(page, name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(target, name + '.png'), animations: 'disabled',
      mask: [page.locator('input[type="password"]')] });
  }
  try {
    const teacher = await login('demo.subject');
    const booksResponse = await teacher.request.get(base + '/api/gradebooks');
    assert.equal(booksResponse.status(), 200);
    const books = (await booksResponse.json()).data.items;
    const book = books.find(item => item.class_name === '10A1' && item.subject_name === 'Toán');
    assert.ok(book, 'fictional mathematics book must exist');
    const key = [book.semester_id, book.class_id, book.subject_id].join('/');
    const resultResponse = await teacher.request.get(base + '/api/gradebooks/' + key + '/summary');
    assert.equal(resultResponse.status(), 200);
    const summary = (await resultResponse.json()).data;
    const complete = summary.students.find(item => item.semester.status === 'complete');
    const missing = summary.students.find(item => item.semester.missing.includes('final'));
    assert.ok(complete && missing, 'example needs both complete and missing-final students');
    await teacher.goto(base + '/gradebook/' + key + '/summary');
    await teacher.getByRole('heading', { name: 'Tổng kết kết quả học tập' }).waitFor();
    await teacher.locator('.grade-summary-table tbody tr').first().waitFor();
    assert.ok(await teacher.getByText('Thiếu điểm cuối kỳ').first().isVisible());
    assert.ok(await teacher.locator('.grade-summary-table').getByText(complete.semester.value, { exact: true }).first().isVisible());
    await capture(teacher, '01-bang-du-diem');
    await teacher.getByRole('button', { name: 'Xem chi tiết · ' + missing.full_name }).click();
    await teacher.locator('dialog[open]').getByText('Thiếu điểm cuối kỳ').waitFor();
    await capture(teacher, '02-thieu-diem-cuoi-ky');
    await teacher.locator('dialog[open]').getByRole('button', { name: 'Đóng', exact: true }).last().click();
    await teacher.getByRole('button', { name: 'Xem chi tiết · ' + complete.full_name }).click();
    await teacher.locator('dialog[open]').getByText(complete.semester.formula, { exact: false }).waitFor();
    await capture(teacher, '03-chi-tiet-cach-tinh');
    await teacher.locator('dialog[open]').getByRole('button', { name: 'Đóng', exact: true }).last().click();

    const qualitativeBook = books.find(item => item.class_name === '10A1' && item.subject_name === 'Giáo dục thể chất (demo)');
    assert.ok(qualitativeBook, 'fictional qualitative book must exist');
    const qualitativeKey = [qualitativeBook.semester_id, qualitativeBook.class_id, qualitativeBook.subject_id].join('/');
    const qualitative = (await (await teacher.request.get(base + '/api/gradebooks/' + qualitativeKey + '/summary')).json()).data;
    assert.ok(qualitative.students.some(item => item.semester.status === 'complete' && item.semester.value === 'pass'));
    await teacher.goto(base + '/gradebook/' + qualitativeKey);
    await teacher.getByRole('columnheader', { name: 'Giữa kỳ' }).waitFor();
    assert.ok(await teacher.getByRole('combobox', { name: /Thường xuyên 1/ }).count() > 0);
    await capture(teacher, '07-danh-gia-dat-chua-dat');
    await teacher.goto(base + '/gradebook/' + key + '/summary');
    await teacher.locator('.grade-summary-table tbody tr').first().waitFor();

    const management = await login('demo.management');
    await management.goto(base + '/gradebook/' + key + '/summary');
    await management.getByRole('heading', { name: 'Thống kê tổng hợp' }).waitFor();
    assert.equal(await management.locator('.grade-summary-table tbody tr').count(), 0);
    await capture(management, '04-thong-ke-ban-giam-hieu');

    const homeroom = await login('demo.homeroom');
    const homeroomBooks = (await (await homeroom.request.get(base + '/api/gradebooks')).json()).data.items;
    const homeroomBook = homeroomBooks.find(item => item.class_name === '11A1' && item.subject_name === 'Toán');
    assert.ok(homeroomBook, 'homeroom class has a mathematics book');
    const homeroomKey = [homeroomBook.semester_id, homeroomBook.class_id, homeroomBook.subject_id].join('/');
    await homeroom.goto(base + '/gradebook/' + homeroomKey + '/summary');
    await homeroom.locator('.grade-summary-table tbody tr').first().waitFor();

    const academic = await login('demo.academic');
    await academic.goto(base + '/gradebook/' + key + '/summary');
    await academic.locator('.grade-summary-table tbody tr').first().waitFor();
    await academic.getByRole('button', { name: 'Cấu hình đánh giá' }).click();
    await academic.getByRole('dialog', { name: 'Cấu hình đánh giá môn học' }).waitFor();
    await academic.getByRole('combobox', { name: 'Toán · Hình thức đánh giá' }).waitFor();
    await capture(academic, '08-cau-hinh-giao-vu');
    await teacher.setViewportSize({ width: 390, height: 844 });
    await teacher.locator('.grade-summary-table-wrap').scrollIntoViewIfNeeded();
    assert.ok(await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await capture(teacher, '05-mobile');
    await teacher.setViewportSize({ width: 1440, height: 960 });
    await teacher.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
    await teacher.getByRole('heading', { name: 'Learning results summary' }).waitFor();
    await teacher.locator('h1').scrollIntoViewIfNeeded();
    await capture(teacher, '06-english');
    assert.deepEqual(errors, []);
    console.log('PASS demo teacher, homeroom, academic and management views');
    console.log('PASS complete and missing-final data, qualitative result, configuration, mobile, English and eight screenshots');
    console.log('EXAMPLE ' + JSON.stringify({ student: complete.full_name, components: complete.semester.components,
      formula: complete.semester.formula, result: complete.semester.value }));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
