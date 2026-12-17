const assert = require('node:assert/strict');

module.exports = async function portalChecks({ clients, fixture: f, attendance, day, route, check, cli }) {
  const [teacher, , , academic, manager, student, guardian] = clients;
  const modify = (action, extra = {}) => cli('day-19-workflow-fixture.php', { action, fixture: f, ...extra });
  const edit = (action, extra = {}) => cli('day-20-results-fixture.php', { action, fixture: f, ...extra });
  const setup = modify('prepare', { date: day(-2) });
  const root = '/api/learning-results';
  const studentList = () => student.request(root + '/me/periods');
  const childList = id => guardian.request(root + '/children/' + id + '/periods');
  const childSnapshot = (id, snapshot) => guardian.request(root + '/children/' + id + '/snapshots/' + snapshot);
  const studentSnapshot = snapshot => student.request(root + '/me/snapshots/' + snapshot);
  const base = '/api/grade-workflows/' + f.semester + '/' + f.classes.A;
  const action = (client, name, version, reason) => client.request(base + '/' + name, 'POST', { version, ...(reason ? {reason} : {}) });
  const plans = await academic.request(base + '/individual-plans', 'PUT', {version:0, students:setup.students.map(id => ({student_id:id,plan:'standard'}))});
  assert.equal(plans.http, 200);
  check('guardian sees only current valid linked children', (await guardian.request(root + '/children')).data.items.length === 2);
  check('student and internal staff cannot use guardian route', (await student.request(root + '/children')).http === 403
    && (await academic.request(root + '/children')).http === 403);
  check('guardian cannot use another child URL', (await childList(f.unassigned[1])).http === 404);
  check('draft semester is unpublished and has no snapshot', (await studentList()).data.items.some(p => p.class_id === f.classes.A && p.status === 'unpublished' && p.snapshot_id === null));
  assert.equal((await teacher.request(route(f.classes.A), 'PUT', {as_of:day(-2),version:0,changes:[{student_id:f.student,slot:'final-1',score:'8'}]})).http, 200);
  edit('zeroSubject', {subject:setup.subject});
  const sent = await action(academic,'submit',1);
  assert.equal(sent.http,200,JSON.stringify(sent.data));
  const first = sent.data.current_snapshot.id;
  check('pending snapshot cannot be read', (await studentSnapshot(first)).http === 404 && (await childSnapshot(f.student,first)).http === 404);
  const returned = await action(manager,'return',2,'Internal reason');
  assert.equal(returned.http,200);
  check('returned snapshot cannot be read', (await studentSnapshot(first)).http === 404);
  const resent = await action(academic,'submit',3);
  assert.equal(resent.http,200,JSON.stringify(resent.data));
  const second = resent.data.current_snapshot.id;
  const approved = await action(manager,'approve',4);
  assert.equal(approved.http,200);
  check('approved but unpublished cannot be read', (await studentSnapshot(second)).http === 404);
  const published = await action(academic,'publish',5);
  assert.equal(published.http,200,JSON.stringify(published.data));
  const list = await studentList(), own = await studentSnapshot(second), family = await childSnapshot(f.student, second);
  check('published period appears and detail matches student and parent', list.http === 200
    && list.data.items.some(p => p.snapshot_id === second && p.status === 'published')
    && own.http === 200 && family.http === 200 && JSON.stringify(own.data) === JSON.stringify(family.data));
  const expected = resent.data.current_snapshot.students.find(row => row.student_id === f.student);
  check('published values and qualitative result match approved snapshot', own.data.subjects.every(subject =>
    subject.value === expected.subjects.find(item => item.subject_id === subject.subject_id).result.value)
    && own.data.subjects.some(subject => subject.mode === 'qualitative' && subject.value === 'pass'));
  check('published numeric zero remains zero rather than a missing value', own.data.subjects.some(subject =>
    subject.subject_id === setup.subject && subject.value !== null && Number(subject.value) === 0));
  const raw = JSON.stringify(own.data);
  check('response whitelist excludes classmates, comments, source data, plans and review reasons',
    !raw.includes('Fixture unassigned') && !raw.includes('Internal reason')
    && !raw.includes('comment') && !raw.includes('source_entries') && !raw.includes('plan') && !raw.includes('history'));
  const other = await childSnapshot(f.unassigned[0],second);
  check('guardian may select second linked child without leaking first pupil', other.http === 200
    && other.data.student.id === f.unassigned[0] && !JSON.stringify(other.data).includes('Fixture student'));
  check('guardian cannot open unlinked classmate snapshot even knowing its ID', (await childSnapshot(f.unassigned[1],second)).http === 404);
  check('teacher cannot access family portal', (await teacher.request(root + '/me/periods')).http === 403);
  edit('eventSnapshot', {snapshot:first});
  check('published pointer without matching publication event is not readable', (await studentSnapshot(second)).http === 404);
  edit('eventSnapshot', {snapshot:second});
  edit('source');
  check('source score and class rename do not change published snapshot', JSON.stringify((await studentSnapshot(second)).data) === JSON.stringify(own.data));
  attendance('transfer', {oldEnd:day(-1),transfer:day(0)});
  check('transfer preserves historical published class and also provides new class empty period',
    (await studentList()).data.items.some(p => p.snapshot_id === second && p.class_name === own.data.period.class_name)
    && (await studentList()).data.items.some(p => p.class_id === f.classes.B && p.status === 'unpublished'));
  edit('pending', {newSnapshot:first});
  check('published pointer still wins while a different snapshot is pending', (await studentSnapshot(second)).http === 200
    && (await studentSnapshot(first)).http === 404);
  edit('link',{student:f.student,active:0});
  check('revoking link blocks previously saved periods and snapshot URLs', (await childList(f.student)).http === 404
    && (await childSnapshot(f.student,second)).http === 404);
  edit('link',{student:f.student,active:1});
  edit('dates',{student:f.student,start:day(-5),end:day(-1)});
  check('expired link rejected on both routes', (await childList(f.student)).http === 404 && (await childSnapshot(f.student,second)).http === 404);
  edit('dates',{student:f.student,start:day(1),end:null});
  check('future link rejected', (await childList(f.student)).http === 404);
  edit('dates',{student:f.student,start:day(-5),end:null});
  edit('guardian',{active:0});
  check('inactive guardian rejected', (await guardian.request(root + '/children')).data.items.length === 0 && (await childList(f.student)).http === 404);
  edit('guardian',{active:1});
  edit('guardianDetails',{status:'inactive'});
  check('inactive guardian profile rejected', (await childSnapshot(f.student,second)).http === 404);
};
