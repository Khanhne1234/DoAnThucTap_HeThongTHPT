
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const route = (semester, classroom, subject) => ['/gradebook', semester, classroom, subject].join('/');
const input = (page, student, column) => page.getByRole('textbox', { name: student + ' · ' + column, exact: true });
const dialog = page => page.locator('dialog[open]');
const commentButton = page => page.getByRole('button', { name: 'Fixture student · Nhận xét bộ môn', exact: true });

async function submit(page) {
  await page.getByRole('button', { name: 'Xem lại và lưu', exact: true }).click();
  const response = page.waitForResponse(res => res.request().method() === 'PUT' && res.url().includes('/api/gradebooks/'));
  await dialog(page).getByRole('button', { name: 'Lưu điểm', exact: true }).click();
  const status = (await response).status();
  await dialog(page).waitFor({ state: 'hidden' });
  return status;
}

async function enterComment(page, value) {
  await commentButton(page).click();
  await dialog(page).getByLabel('Nội dung nhận xét').fill(value);
  await dialog(page).getByRole('button', { name: 'Áp dụng vào bản nháp' }).click();
}

exports.isolated = async ({ login, cli, tag, password, fixture, base, check }) => {
  const { term, nextClass } = cli('day-16-grade-fixture.php', { action: 'filters', fixture });
  const teacherName = 'd12-' + tag + '-SUBJECT_TEACHER';
  const teacher = await login(teacherName, password);
  const initial = route(fixture.semester, fixture.classes.A, fixture.subject);
  const first = input(teacher, 'Fixture student', 'Thường xuyên 1');
  const second = input(teacher, 'Fixture student', 'Thường xuyên 2');
  await teacher.goto(base + initial);
  await first.waitFor();
  const termFilter = teacher.getByLabel('Học kỳ', { exact: true });
  const subjectFilter = teacher.getByLabel('Môn học', { exact: true });
  await subjectFilter.selectOption(String(fixture.otherSubject));
  await teacher.waitForURL('**' + route(fixture.semester, fixture.classes.A, fixture.otherSubject));
  await teacher.getByText('Sĩ số theo ngày: 2 học sinh').waitFor();
  await termFilter.selectOption(String(term));
  await teacher.waitForURL('**' + route(term, fixture.classes.A, fixture.subject));
  await teacher.getByRole('heading', { name: 'Sổ điểm · D11 Math' }).waitFor();
  check('subject and semester filters open valid worksheets and update dependent filters', await subjectFilter.inputValue() === String(fixture.subject));

  const academic = await login('d12-' + tag + '-ACADEMIC_AFFAIRS', password);
  await academic.goto(base + initial);
  await academic.getByLabel('Lớp', { exact: true }).selectOption(String(fixture.classes.B));
  await academic.waitForURL('**' + route(fixture.semester, fixture.classes.B, fixture.subject));
  await academic.getByText('Sĩ số theo ngày: 0 học sinh').waitFor();
  const year = academic.getByLabel('Năm học', { exact: true });
  const contexts = await academic.request.get(base + '/api/gradebooks');
  const nextBook = (await contexts.json()).data.items.find(book => book.class_id === nextClass);
  assert.ok(nextBook, 'academic affairs receives a context from the next school year');
  const nextYear = String(nextBook.academic_year_id);
  await year.selectOption(nextYear);
  await academic.waitForURL('**' + route(fixture.semester2, nextClass, fixture.subject));
  await academic.waitForFunction(semester => document.querySelector('#grade-filter-semester_id')?.value === String(semester),
    fixture.semester2);
  await academic.getByText('Sĩ số theo ngày: 0 học sinh').waitFor();
  check('class/year filters update context, roster size and permitted options', await academic.getByLabel('Học kỳ', { exact: true }).inputValue() === String(fixture.semester2));

  await teacher.goto(base + initial);
  await first.focus();
  await first.press('ArrowRight');
  check('keyboard jumps to a neighboring score without losing focus', await second.evaluate(el => document.activeElement === el));
  await second.press('Enter');
  const below = input(teacher, 'Fixture unassigned 1', 'Thường xuyên 2');
  const movedDown = await below.evaluate(el => document.activeElement === el);
  await below.press('Shift+Enter');
  check('Enter moves down and Shift+Enter returns to the preceding student', movedDown && await second.evaluate(el => document.activeElement === el));
  await second.press('ArrowLeft');
  await first.fill('0');
  await second.fill('10.15');
  await subjectFilter.selectOption(String(fixture.otherSubject));
  await dialog(teacher).getByText(/chưa lưu/).waitFor();
  await dialog(teacher).getByRole('button', { name: 'Tiếp tục nhập điểm' }).click();
  check('changing filters warns and keeping edits preserves zero and the selected book', (await first.inputValue()) === '0'
    && (await subjectFilter.inputValue()) === String(fixture.subject));

  await commentButton(teacher).click();
  await dialog(teacher).getByLabel('Nội dung nhận xét').fill('ắ'.repeat(1001));
  check('comment length is announced and prevents staging an overlong note',
    await dialog(teacher).getByRole('alert').isVisible() && await dialog(teacher).getByRole('button', { name: 'Áp dụng vào bản nháp' }).isDisabled());
  const warning = new Promise(resolve => teacher.once('dialog', async prompt => {
    await prompt.dismiss();
    resolve(prompt.message());
  }));
  await dialog(teacher).getByRole('button', { name: 'Đóng', exact: true }).last().click();
  check('closing an edited comment can keep the unstaged text', (await warning).includes('chưa áp dụng')
    && (await dialog(teacher).getByLabel('Nội dung nhận xét').inputValue()).length === 1001);
  const literal = '<b>Nhận xét</b>\nDòng hai.';
  await dialog(teacher).getByLabel('Nội dung nhận xét').fill(literal);
  await dialog(teacher).getByRole('button', { name: 'Áp dụng vào bản nháp' }).click();
  check('invalid score is highlighted per cell and the mixed draft is retained',
    await submit(teacher) === 422 && await second.getAttribute('aria-invalid') === 'true'
    && await teacher.getByText('Chưa lưu: 2 ô điểm, 1 nhận xét.').isVisible());

  await second.fill('8,75');
  check('mixed batch saves via real API',
    await submit(teacher) === 200 && await teacher.getByText('Đã cập nhật 2 ô điểm và 1 nhận xét.').isVisible());
  await teacher.reload();
  await first.waitFor();
  check('zero, decimal and empty remain distinct after reload', await first.inputValue() === '0.00'
    && await second.inputValue() === '8.75' && await input(teacher, 'Fixture student', 'Cuối kỳ').inputValue() === '');

  await academic.goto(base + initial);
  await commentButton(academic).click();
  check('read-only academic comment is rendered literally, not as markup',
    (await dialog(academic).locator('.gradebook-text').textContent()) === literal
    && await dialog(academic).locator('.gradebook-text b').count() === 0
    && await dialog(academic).locator('textarea').count() === 0);
  await dialog(academic).getByRole('button', { name: 'Đóng', exact: true }).click();
  await academic.getByRole('button', { name: 'Lịch sử sửa nhận xét', exact: true }).click();
  await dialog(academic).locator('tbody tr').first().waitFor();
  check('comment history shows actor and literal note', await dialog(academic).locator('tbody').getByText(teacherName).isVisible()
    && (await dialog(academic).locator('tbody').textContent()).includes(literal));
  await dialog(academic).getByRole('button', { name: 'Đóng', exact: true }).click();
  await academic.getByRole('button', { name: 'Lịch sử sửa điểm', exact: true }).click();
  await dialog(academic).locator('tbody tr').first().waitFor();
  check('grade history still shows the column, old/new scores, actor and time',
    await dialog(academic).locator('tbody').getByText('Thường xuyên 1', { exact: true }).isVisible()
    && await dialog(academic).locator('tbody').getByText('0.00', { exact: true }).isVisible()
    && await dialog(academic).getByRole('columnheader', { name: 'Thời điểm' }).isVisible());

  const other = await login(teacherName, password);
  await other.goto(base + initial);
  await enterComment(teacher, 'Bản nháp của người nhập thứ nhất');
  await input(other, 'Fixture student', 'Thường xuyên 1').fill('4.5');
  assert.equal(await submit(other), 200);
  check('stale mixed save returns conflict', await submit(teacher) === 409);
  await teacher.getByRole('button', { name: 'Tải và đối chiếu bản mới' }).click();
  await dialog(teacher).getByRole('columnheader', { name: 'Bản mới trên máy chủ' }).waitFor();
  check('comparison modal displays latest and unsaved text side by side',
    (await dialog(teacher).locator('tbody').textContent()).includes('Bản nháp của người nhập thứ nhất'));
  await dialog(teacher).getByRole('button', { name: 'Giữ bản nháp để xem lại' }).click();
  check('rebasing preserves the draft and never auto-saves', await first.inputValue() === '4.50'
    && await teacher.getByText('Chưa lưu: 0 ô điểm, 1 nhận xét.').isVisible());
  check('reviewed draft can save with fresh version', await submit(teacher) === 200);

  await teacher.setViewportSize({ width: 390, height: 844 });
  check('mobile keeps scrolling inside the table', await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    && await teacher.locator('.gradebook-grid-wrap').evaluate(el => el.scrollWidth > el.clientWidth));
  await teacher.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
  await teacher.getByRole('columnheader', { name: 'Subject comment' }).waitFor();
  check('English includes new filters, comments and the score table', await teacher.getByLabel('School year').count() === 1
    && await teacher.getByRole('columnheader', { name: 'Midterm' }).count() === 1);
};

exports.evidence = async ({ login, base, root, check }) => {
  const data = JSON.parse(await fs.readFile(path.join(root, 'backend/storage/private/dev-users.local.json'), 'utf8'));
  const out = path.join(root, 'docs/progress/day-17/giao-dien');
  await fs.mkdir(out, { recursive: true });
  const shot = async (page, name, fullPage = false) => {
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({ path: path.join(out, name + '.png'), animations: 'disabled', fullPage,
      mask: [page.locator('input[type="password"]')] });
  };
  const teacher = await login('demo.subject', data['demo.subject'].password);
  const reply = await teacher.request.get(base + '/api/gradebooks');
  const books = (await reply.json()).data.items;
  const book = books.find(row => row.can_view_roster && row.recorded && row.commented_students > 0);
  assert.ok(book, 'demo subject should have a seeded book with comments');
  const url = base + route(book.semester_id, book.class_id, book.subject_id);
  await teacher.goto(url);
  await teacher.getByLabel('Môn học', { exact: true }).waitFor();
  const inputs = teacher.locator('.gradebook-grid input');
  await inputs.first().waitFor();
  assert.ok((await inputs.evaluateAll(elements => elements.map(el => el.value))).includes('0.00'));
  await shot(teacher, '01-nhap-diem');

  // Submit only a deterministic invalid score: the server must reject it and write nothing.
  await inputs.first().fill('10.15');
  check('demo rejects invalid score without writing to the development schema', await submit(teacher) === 422);
  await teacher.locator('.gradebook-cell-error').first().waitFor();
  await shot(teacher, '02-loi-tung-o');
  await teacher.reload();
  await teacher.getByLabel('Môn học', { exact: true }).waitFor();
  await teacher.getByText('Mở nhận xét', { exact: true }).first().click();
  await dialog(teacher).getByLabel('Nội dung nhận xét').waitFor();
  assert.ok(await dialog(teacher).getByLabel('Nội dung nhận xét').inputValue());
  await shot(teacher, '03-nhan-xet');
  await dialog(teacher).getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await teacher.setViewportSize({ width: 390, height: 844 });
  assert.ok(await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await teacher.locator('.gradebook-grid-wrap').scrollIntoViewIfNeeded();
  await shot(teacher, '04-mobile');
  await teacher.setViewportSize({ width: 1440, height: 960 });
  await teacher.locator('h1').scrollIntoViewIfNeeded();
  await teacher.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
  await teacher.getByRole('columnheader', { name: 'Subject comment' }).waitFor();
  await shot(teacher, '05-english');

  const academic = await login('demo.academic', data['demo.academic'].password);
  await academic.goto(url);
  await academic.getByRole('button', { name: 'Lịch sử sửa nhận xét' }).click();
  await dialog(academic).locator('tbody tr').first().waitFor();
  await shot(academic, '06-lich-su-nhan-xet');
  check('six evidence images taken after the worksheets and history finished loading', true);
};
