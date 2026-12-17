const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

exports.isolated = async ({ login, tag, password, fixture, base, root, check }) => {
  const fixtureResult = spawnSync(process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe',
    [path.join(root, 'frontend/tests/day-18-fixture.php')], { input: JSON.stringify({ fixture }), encoding: 'utf8' });
  assert.equal(fixtureResult.status, 0, fixtureResult.stderr || fixtureResult.stdout);
  const teacher = await login('d12-' + tag + '-SUBJECT_TEACHER', password);
  const bookPath = ['/gradebook', fixture.semester, fixture.classes.A, fixture.subject].join('/');
  await teacher.goto(base + bookPath);
  const score = name => teacher.getByRole('textbox', { name: 'Fixture student · ' + name, exact: true });
  await score('Thường xuyên 1').waitFor();
  for (const [label, value] of [['Thường xuyên 1', '0'], ['Thường xuyên 2', '8'],
    ['Thường xuyên 3', '8'], ['Giữa kỳ', '6']]) await score(label).fill(value);

  const save = async () => {
    await teacher.getByRole('button', { name: 'Xem lại và lưu', exact: true }).click();
    const result = teacher.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/gradebooks/'));
    await teacher.getByRole('dialog').getByRole('button', { name: 'Lưu điểm', exact: true }).click();
    assert.equal((await result).status(), 200);
    await teacher.getByRole('dialog').waitFor({ state: 'hidden' });
  };
  await save();
  await teacher.getByRole('link', { name: 'Tổng kết', exact: true }).click();
  await teacher.getByRole('heading', { name: 'Tổng kết kết quả học tập' }).waitFor();
  const studentRow = teacher.getByRole('row').filter({ hasText: 'Fixture student' });
  await studentRow.waitFor();
  check('summary follows the current book and identifies missing final score',
    await studentRow.getByText('Thiếu điểm cuối kỳ', { exact: true }).isVisible()
    && await teacher.getByText('Tạm tính', { exact: true }).isVisible());
  check('ranking criteria remain explicitly unconfigured',
    await teacher.getByText('Chưa cấu hình tiêu chí xếp hạng').isVisible());
  await teacher.getByRole('button', { name: 'Xem chi tiết · Fixture student' }).click();
  const details = teacher.getByRole('dialog');
  check('details show saved zero and missing final without recomputing in the browser',
    await details.getByText('0.00', { exact: true }).isVisible()
    && await details.getByText('Thiếu điểm cuối kỳ', { exact: true }).isVisible());
  await details.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await teacher.getByRole('link', { name: 'Quay lại sổ điểm', exact: true }).click();
  await teacher.waitForURL('**' + bookPath + '?as_of=*');
  check('back to the book preserves semester, class, subject, and effective date',
    new URL(teacher.url()).pathname === bookPath && new URL(teacher.url()).searchParams.has('as_of'));

  await score('Cuối kỳ').fill('6');
  await save();
  await teacher.getByRole('link', { name: 'Tổng kết', exact: true }).click();
  const updatedRow = teacher.getByRole('row').filter({ hasText: 'Fixture student' });
  await updatedRow.getByText('5.8', { exact: true }).waitFor();
  check('newly saved final score produces the hand-calculated term result',
    await updatedRow.getByText('5.8', { exact: true }).isVisible());
  await teacher.getByRole('button', { name: 'Xem chi tiết · Fixture student' }).click();
  check('calculation detail is supplied by API and displays the weighting and result',
    (await teacher.getByRole('dialog').textContent()).includes('(0.00 + 8.00 + 8.00 + 2 × 6.00 + 3 × 6.00) / 8 = 5.8'));
  await teacher.getByRole('dialog').getByRole('button', { name: 'Đóng', exact: true }).last().click();

  const academic = await login('d12-' + tag + '-ACADEMIC_AFFAIRS', password);
  await academic.goto(base + bookPath + '/summary');
  const academicRow = academic.getByRole('row').filter({ hasText: 'Fixture student' });
  await academicRow.waitFor();
  check('academic affairs sees separate semester and annual learning assessments',
    await academic.getByRole('columnheader', { name: 'Đánh giá học kỳ', exact: true }).isVisible()
    && await academic.getByRole('columnheader', { name: 'Đánh giá cả năm', exact: true }).isVisible()
    && await academicRow.getByText('Chưa cấu hình đầy đủ môn học phải đánh giá.').count() === 2);

  const qualitativePath = ['/gradebook', fixture.semester, fixture.classes.A, fixture.otherSubject].join('/');
  await teacher.goto(base + qualitativePath);
  await teacher.getByText('Chọn Đạt hoặc Chưa đạt cho từng cột.', { exact: false }).waitFor();
  const assessment = label => teacher.getByRole('combobox', { name: 'Fixture student · ' + label, exact: true });
  for (const [label, value] of [['Thường xuyên 1', 'pass'], ['Thường xuyên 2', 'pass'],
    ['Giữa kỳ', 'pass'], ['Cuối kỳ', 'fail']]) await assessment(label).selectOption(value);
  await teacher.getByRole('button', { name: 'Fixture student · Nhận xét bộ môn', exact: true }).click();
  await teacher.getByRole('dialog').getByLabel('Nội dung nhận xét').fill('Nhận xét tự do, không phải mức đánh giá');
  await teacher.getByRole('dialog').getByRole('button', { name: 'Áp dụng vào bản nháp' }).click();
  await teacher.getByRole('button', { name: 'Xem lại và lưu', exact: true }).click();
  const qualitativeSave = teacher.waitForResponse(response => response.request().method() === 'PUT' && response.url().endsWith('/qualitative'));
  await teacher.getByRole('dialog').getByRole('button', { name: 'Lưu mức đánh giá', exact: true }).click();
  check('formal pass/fail entries and free-text comment save together',
    (await qualitativeSave).status() === 200 && await teacher.getByText('Đã cập nhật 4 mức đánh giá và 1 nhận xét.').isVisible());
  await teacher.getByRole('link', { name: 'Tổng kết', exact: true }).click();
  await teacher.getByRole('heading', { name: 'Tổng kết kết quả học tập' }).waitFor();
  const qualitativeRow = teacher.getByRole('row').filter({ hasText: 'Fixture student' });
  await qualitativeRow.getByText('Chưa đạt', { exact: true }).waitFor();
  check('failed qualitative component produces an explicit Not passed result',
    await qualitativeRow.getByText('Chưa đạt', { exact: true }).isVisible());
  await teacher.getByRole('button', { name: 'Xem chi tiết · Fixture student' }).click();
  check('qualitative details display formal assessments rather than the free-text comment',
    await teacher.getByRole('dialog').getByText('Đánh giá thành phần đã lưu').isVisible()
    && await teacher.getByRole('dialog').getByText('Nhận xét tự do, không phải mức đánh giá').count() === 0);
  await teacher.getByRole('dialog').getByRole('button', { name: 'Đóng', exact: true }).last().click();
  await academic.goto(base + qualitativePath);
  await academic.getByRole('button', { name: 'Lịch sử sửa mức đánh giá' }).click();
  await academic.getByRole('dialog').getByText('Chưa đạt', { exact: true }).waitFor();
  check('qualitative audit is readable to academic affairs', await academic.getByRole('dialog').getByText('Chưa đạt', { exact: true }).isVisible());
  await academic.getByRole('dialog').getByRole('button', { name: 'Đóng', exact: true }).click();
  await academic.getByRole('link', { name: 'Tổng kết', exact: true }).click();
  await academic.getByRole('button', { name: 'Cấu hình đánh giá', exact: true }).click();
  const config = academic.getByRole('dialog', { name: 'Cấu hình đánh giá môn học' });
  const configMode = config.getByRole('combobox', { name: 'D18 Art · Hình thức đánh giá' });
  await configMode.selectOption('numeric');
  await config.getByRole('spinbutton', { name: 'D18 Art · Số tiết cả năm' }).fill('35');
  check('academic configuration never marks curriculum complete automatically',
    !(await config.getByRole('checkbox', { name: /Tôi xác nhận/ }).isChecked()));
  const configSave = academic.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/gradebooks/config/'));
  await config.getByRole('button', { name: 'Lưu cấu hình' }).click();
  check('configured subject and annual period count save through scoped backend', (await configSave).status() === 200);
  await academic.getByText('Đã lưu cấu hình đánh giá.').waitFor();
  await academic.getByRole('button', { name: 'Cấu hình đánh giá', exact: true }).click();
  await academic.getByRole('dialog', { name: 'Cấu hình đánh giá môn học' }).getByRole('button', { name: 'Lịch sử cấu hình' }).click();
  const configHistory = academic.getByRole('dialog', { name: 'Lịch sử cấu hình' });
  await configHistory.getByText('D18 Art:', { exact: false }).waitFor();
  check('authorized academic affairs can inspect configuration audit with actor and before/after',
    await configHistory.getByText('d12-' + tag + '-ACADEMIC_AFFAIRS', { exact: true }).isVisible()
    && await configHistory.getByText('35 tiết/năm', { exact: false }).isVisible());
  await configHistory.getByRole('button', { name: 'Đóng', exact: true }).last().click();
  const reopenedConfig = academic.getByRole('dialog', { name: 'Cấu hình đánh giá môn học' });
  await reopenedConfig.getByRole('combobox', { name: 'D18 Art · Hình thức đánh giá' }).selectOption('');
  const remove = academic.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/gradebooks/config/'));
  await reopenedConfig.getByRole('button', { name: 'Lưu cấu hình' }).click();
  check('an unused accidental subject rule can be removed', (await remove).status() === 200);
  await academic.getByRole('button', { name: 'Cấu hình đánh giá', exact: true }).click();
  const protectedConfig = academic.getByRole('dialog', { name: 'Cấu hình đánh giá môn học' });
  const removedRule = protectedConfig.getByRole('combobox', { name: 'D18 Art · Hình thức đánh giá' });
  await removedRule.waitFor();
  check('removed subject stays unconfigured after reloading', await removedRule.inputValue() === '');
  await protectedConfig.getByRole('combobox', { name: 'D11 Other · Hình thức đánh giá' }).selectOption('');
  const protectedRemove = academic.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/api/gradebooks/config/'));
  await protectedConfig.getByRole('button', { name: 'Lưu cấu hình' }).click();
  check('removing a rule with recorded assessments is rejected with a clear message',
    (await protectedRemove).status() === 409
    && await protectedConfig.getByText('Không thể đổi hoặc xóa cấu hình khi môn đã có dữ liệu đánh giá.').isVisible());
  academic.once('dialog', prompt => prompt.accept());
  await protectedConfig.getByRole('button', { name: 'Đóng', exact: true }).last().click();

  const management = await login('d12-' + tag + '-MANAGEMENT', password);
  await management.goto(base + bookPath + '/summary');
  await management.getByRole('heading', { name: 'Thống kê tổng hợp' }).waitFor();
  check('management sees aggregate statistics without an individual student table',
    await management.getByText('Số học sinh', { exact: true }).isVisible()
    && await management.getByText('Fixture student', { exact: true }).count() === 0);
  await teacher.setViewportSize({ width: 390, height: 844 });
  check('mobile table scrolling stays inside its own region',
    await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    && await teacher.locator('.grade-summary-table-wrap').evaluate(el => el.scrollWidth > el.clientWidth));
  await teacher.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
  await teacher.getByRole('heading', { name: 'Learning results summary' }).waitFor();
  check('English translates the summary and provisional status',
    await teacher.getByText('Provisional', { exact: true }).isVisible()
    && await teacher.getByRole('columnheader', { name: 'Semester result', exact: true }).isVisible());
};
