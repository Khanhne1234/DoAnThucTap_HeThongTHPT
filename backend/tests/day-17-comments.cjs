
const assert = require('node:assert/strict');

module.exports = async function testComments({ clients, fixture, attendance, modify, day, route, read, check }) {
  const [teacher, second, homeroom, academic, manager, student, guardian, outsider] = clients;
  const book = route(fixture.classes.A);
  const otherBook = route(fixture.classes.B);
  const person = fixture.student;
  const note = text => ({ student_id: person, text });
  const cell = score => ({ student_id: person, slot: 'regular-1', score });
  const put = (client, version, comments, changes = [], date = day(-2), endpoint = book) =>
    client.request(endpoint, 'PUT', { version, as_of: date, comments, changes });
  const row = response => response.data.students.find(item => item.id === person);
  const open = await read(teacher);
  check('blank draft comment is editable and roster size comes from placements',
    row(open).comment.text === null && row(open).comment.editable && open.data.roster_count === 2);

  const invalid = await put(teacher, 0, [note('ắ'.repeat(1001))], [cell(0)]);
  check('comment length failure names student and atomically rejects valid score',
    invalid.http === 422 && invalid.data.comments[0].student_id === person && invalid.data.comments[0].code === 'COMMENT_LENGTH'
    && (await read(teacher)).data.book.id === null);
  const invalidBoth = await put(teacher, 0, [note(true), note('duplicate'), { student_id: fixture.unassigned[1], text: 'outside' }], [cell('10.01')]);
  check('one batch returns score, malformed comment, duplicate and out-of-roster errors',
    invalidBoth.data.cells[0].code === 'GRADE_SCORE'
    && invalidBoth.data.comments.map(item => item.code).join(',') === 'COMMENT_INVALID,GRADE_DUPLICATE,GRADE_ROSTER');

  const literal = '<b>Nhận xét</b>\nDòng hai.';
  const saved = await put(teacher, 0, [note(literal)], [cell(0)]);
  check('mixed first save commits literal text, zero and counts under one version',
    saved.http === 200 && saved.data.book.version === 1 && saved.data.saved.cells === 1 && saved.data.saved.comments === 1
    && row(saved).comment.text === literal && row(saved).cells['regular-1'].score === '0.00');
  const repeat = await put(teacher, 1, [note(literal)]);
  check('unchanged comment does not add an event or increment version',
    repeat.data.book.version === 1 && repeat.data.saved.comments === 0);

  check('homeroom gets draft comments for own class but not permission to write them',
    row(await read(homeroom)).comment.text === literal && !row(await read(homeroom)).comment.editable
    && (await put(homeroom, 1, [note('not allowed')])).http === 403 && (await read(outsider)).http === 404);
  const summary = await read(manager);
  check('management gets counts and no comment bodies, students, or audit',
    summary.data.book.commented_students === 1 && summary.data.roster_count === null && summary.data.students.length === 0
    && (await manager.request(book + '/history?kind=comments')).http === 403);
  check('draft comments are never exposed to students and linked guardians',
    (await read(student)).http === 403 && (await read(guardian)).http === 403
    && (await guardian.request(book + '/history?kind=comments')).http === 403);
  check('academic affairs can read comments but must have correction permission to write',
    row(await read(academic)).comment.text === literal && (await put(academic, 1, [note('not allowed')])).http === 403);
  check('subject teacher cannot read another assignment or the comment audit without permission',
    (await read(teacher, otherBook)).http === 404 && (await teacher.request(book + '/history?kind=comments')).http === 403);
  const earlier = await read(teacher, book, day(-3));
  check('a comment assessed later is not leaked or overwritten through an earlier date',
    row(earlier).comment.text === null && row(earlier).comment.after_date
    && (await put(teacher, 1, [note('not allowed')], [], day(-3))).http === 422);

  const result = await Promise.all([put(teacher, 1, [note('Bản mới')]), put(second, 1, [], [cell('9.25')])]);
  check('score and comment writes compete for the same version', result.map(item => item.http).sort().join(',') === '200,409');
  const latest = await read(teacher);
  assert.equal(latest.data.book.version, 2);
  modify('correction');
  const cleared = await put(academic, 2, [note(null)]);
  check('explicit correction permits clearing a comment without clearing scores',
    cleared.data.saved.comments === 1 && cleared.data.saved.cells === 0 && row(cleared).comment.text === null
    && row(cleared).cells['regular-1'].score === row(latest).cells['regular-1'].score);
  const audit = await academic.request(book + '/history?kind=comments');
  check('comment audit has actor, date, old/new values and valid cursor',
    audit.data.items[0].old_comment === row(latest).comment.text && audit.data.items[0].new_comment === null
    && audit.data.items[0].assessed_on === day(-2) && audit.data.items[0].actor_user_id > 0 && audit.data.items[0].recorded_at
    && (await academic.request(book + '/history?kind=comments&before=' + audit.data.items[0].id)).data.items.length === audit.data.items.length - 1);
  check('grades history remains the default event stream',
    (await academic.request(book + '/history')).data.items.every(event => Object.hasOwn(event, 'old_score') && !Object.hasOwn(event, 'old_comment')));

  const restored = await put(teacher, 3, [note('Lưu tại lớp cũ')]);
  attendance('transfer', { oldEnd: day(-1), transfer: day(0) });
  const former = await read(teacher, book, day(0));
  check('transfer keeps a read-only comment in the old class and does not copy it to the new class',
    former.data.roster_count === 1 && !row(former).enrolled && row(former).comment.text === 'Lưu tại lớp cũ'
    && !row(former).comment.editable && row(await read(homeroom, otherBook, day(0))).comment.text === null);
  check('attempt to write a former student comment on current date is rejected',
    (await put(teacher, restored.data.book.version, [note('not allowed')], [], day(0))).http === 422);
  modify('lock');
  check('a locked book rejects comment writes, even with correction permission',
    (await put(academic, restored.data.book.version, [note('not allowed')])).http === 409);
};
