const assert = require('node:assert/strict');

module.exports = async function workflowChecks({ clients, fixture, day, route, read, check, cli }) {
  const [teacher, second, homeroom, academic, manager, student, guardian, outsider] = clients;
  const modify = (action, extra = {}) => cli('day-19-workflow-fixture.php', { action, fixture, ...extra });
  const setup = modify('prepare', { date: day(-2) });
  const crossSource = modify('crossSource', { start: day(-10), end: day(-6) });
  const base = '/api/grade-workflows/' + fixture.semester + '/' + fixture.classes.A;
  const other = '/api/grade-workflows/' + fixture.semester + '/' + fixture.classes.B;
  const get = (client, suffix = '') => client.request(base + suffix);
  const action = (client, operation, version, reason) => client.request(base + '/' + operation, 'POST',
    { version, ...(reason === undefined ? {} : { reason }) });
  const plans = (version, entries) => academic.request(base + '/individual-plans', 'PUT', { version, students: entries });
  const book = route(fixture.classes.A);
  const gradeSave = (version, score) => teacher.request(book, 'PUT', { as_of: day(-2), version,
    changes: [{ student_id: fixture.student, slot: 'final-1', score }] });
  const initial = await get(academic, '/check');
  check('preflight shows missing final per student and subject, zero is not missing',
    initial.http === 200 && initial.data.total === 2 && initial.data.incomplete === 1
    && initial.data.issues.some(item => item.student_id === fixture.student && item.subject_id === setup.subject && item.missing.includes('final'))
    && initial.data.students.find(item => item.student_id === fixture.student).subjects.find(item => item.subject_id === setup.subject)
      .result.components['regular-1'] === '0.00');
  check('term one does not require a second-term-only subject or annual scores',
    !initial.data.issues.some(item => item.subject_name === 'D19 term two only')
    && initial.data.students.every(person => person.subjects.length === 7));
  check('unreviewed individual plan is warning, never assumed standard',
    initial.data.students.every(person => person.plan === 'unknown')
    && initial.data.warnings.some(item => item.code === 'individual_plan_unreviewed'));
  check('student and guardian cannot view internal workflow and outsider is out of scope',
    (await get(student)).http === 403 && (await get(guardian)).http === 403 && (await get(outsider)).http === 404);
  check('teacher and homeroom can see scope, but not class roster or check',
    (await get(teacher)).http === 200 && (await get(homeroom)).http === 200
    && (await get(teacher)).data.preflight === null && (await get(teacher, '/check')).http === 403);
  modify('teacherStatus', { status: 'inactive' });
  check('inactive teacher profile immediately loses scoped workflow visibility', (await get(teacher)).http === 404);
  modify('teacherStatus', { status: 'active' });
  check('not-ready submission does not create pending workflow or snapshot',
    (await action(academic,'submit',0)).data.code === 'GRADE_WORKFLOW_INCOMPLETE'
    && (await get(academic)).data.status === 'draft' && (await get(academic)).data.version === 0);
  const flagged = await plans(0, [{ student_id: fixture.unassigned[0], plan: 'individual' }]);
  check('individual plan flag causes explicit block and version update',
    flagged.http === 200 && flagged.data.version === 1
    && flagged.data.preflight.issues.some(item => item.missing.includes('individual_plan_required')));
  const standard = await plans(1, setup.students.map(id => ({ student_id: id, plan: 'standard' })));
  check('academic can confirm plans only for roster; unknown no longer assumed',
    standard.http === 200 && standard.data.version === 2 && standard.data.preflight.students.every(row => row.plan === 'standard')
    && (await plans(2, [{ student_id: fixture.unassigned[1], plan: 'standard' }])).data.code === 'GRADE_WORKFLOW_STUDENT');
  check('publish before approval is rejected', (await action(academic,'publish',2)).data.code === 'GRADE_WORKFLOW_STATE');
  check('saving missing final makes every eligible pupil ready',
    (await gradeSave(0,'8.0')).http === 200 && (await get(academic,'/check')).data.ready === 2);
  second.cookie = academic.cookie;
  const competing = await Promise.all([action(academic,'submit',2), action(second,'submit',2)]);
  const sent = competing.find(response => response.http === 200);
  check('simultaneous submissions create exactly one snapshot and reject the stale request',
    competing.map(response => response.http).sort().join(',') === '200,409' && sent.data.snapshots.length === 1);
  const firstSnapshot = sent.data.current_snapshot;
  check('submission captures immutable first revision and locks scope',
    sent.data.status === 'pending' && sent.data.version === 3 && firstSnapshot.students.length === 2
    && firstSnapshot.students.find(row => row.student_id === fixture.student).subjects.some(row =>
      row.subject_id === setup.subject && row.source_entries.some(entry => Number(entry.class_id) === fixture.classes.B
        && entry.enrollment_id && entry.assessed_on && entry.book_id)));
  check('locked worksheet is read-only and rejects point/comment/qualitative writes even with correct version',
    !(await read(teacher)).data.can_edit && (await read(teacher)).data.workflow_locked
    && (await gradeSave(1,'6.0')).data.code === 'GRADE_WORKFLOW_LOCKED'
    && (await teacher.request(book,'PUT',{ version:1, as_of:day(-2), comments:[{student_id:fixture.student,text:'x'}]})).data.code === 'GRADE_WORKFLOW_LOCKED'
    && (await teacher.request(route(fixture.classes.A,fixture.semester,setup.qualitative) + '/qualitative','PUT',
      {version:0,as_of:day(-2),changes:[{student_id:fixture.student,slot:'final-1',result:'fail'}]})).data.code === 'GRADE_WORKFLOW_LOCKED');
  const configDuringLock = await academic.request('/api/gradebooks/config/' + fixture.classes.A, 'PUT',
    {version:0,complete:true,rules:[{subject_id:setup.subject,mode:'numeric',annual_periods:70}]});
  check('class curriculum configuration is locked while review is pending', configDuringLock.data.code === 'GRADE_WORKFLOW_LOCKED');
  const extra = modify('extraAssignment', { subject: setup.term2Subject });
  const virtual = route(fixture.classes.A,fixture.semester,setup.term2Subject);
  check('a newly introduced virtual book cannot bypass the class-semester lock',
    (await teacher.request(virtual,'PUT',{version:0,as_of:day(-2),
      changes:[{student_id:fixture.student,slot:'regular-1',score:'8'}]})).data.code === 'GRADE_WORKFLOW_LOCKED');
  modify('removeExtraAssignment', extra);
  check('management sees snapshot aggregate without student names, scores or private comments',
    (await get(manager)).data.current_snapshot.students.length === 0 && (await get(manager)).data.preflight === null
    && !JSON.stringify((await get(manager)).data.current_snapshot).includes('Fixture student'));
  check('wrong role cannot approve or publish, rejected reason is mandatory',
    (await action(teacher,'approve',3)).http === 403 && (await action(teacher,'publish',3)).http === 403
    && (await action(manager,'return',3,'  ')).data.code === 'GRADE_WORKFLOW_REASON');
  modify('rename', { name: 'Fixture student changed' });
  check('source drift invalidates a pending approval even when workflow version matches',
    (await action(manager,'approve',3)).data.code === 'GRADE_WORKFLOW_SOURCE_CHANGED');
  modify('rename', { name: 'Fixture student' });
  modify('sourceScore', { item: crossSource.item, score: '1.0' });
  check('cross-class score changes invalidate approval without exposing source values to management',
    (await action(manager,'approve',3)).data.code === 'GRADE_WORKFLOW_SOURCE_CHANGED'
    && (await get(manager)).data.current_snapshot.students.length === 0);
  modify('sourceScore', { item: crossSource.item, score: '0.0' });
  const returned = await action(manager,'return',3,'Cần kiểm tra lại điểm cuối kỳ');
  check('management can return with reason and teacher sees it within assigned class',
    returned.http === 200 && returned.data.status === 'returned' && returned.data.version === 4
    && (await get(teacher)).data.history.some(event => event.action === 'return' && event.reason === 'Cần kiểm tra lại điểm cuối kỳ'));
  check('returned scope is editable; unrelated scope was not locked',
    (await read(teacher)).data.can_edit && (await gradeSave(1,'9.0')).http === 200
    && (await get(homeroom)).http === 200 && (await academic.request(other)).http === 200);
  const resent = await action(academic,'submit',4);
  assert.equal(resent.http, 200, JSON.stringify(resent.data));
  const secondSnapshot = resent.data.current_snapshot;
  const oldSnapshot = await get(academic, '/snapshots/' + firstSnapshot.id);
  check('resubmission retains both snapshots and first values unchanged',
    resent.data.status === 'pending' && resent.data.version === 5 && resent.data.snapshots.length === 2
    && oldSnapshot.data.students.find(row => row.student_id === fixture.student).subjects.find(row => row.subject_id === setup.subject).result.value
      !== secondSnapshot.students.find(row => row.student_id === fixture.student).subjects.find(row => row.subject_id === setup.subject).result.value);
  check('stale review tab cannot approve replacement snapshot',
    (await action(manager,'approve',3)).data.code === 'GRADE_WORKFLOW_CONFLICT');
  const approved = await action(manager,'approve',5);
  check('only management approves current version', approved.http === 200 && approved.data.status === 'approved'
    && approved.data.version === 6 && (await action(academic,'approve',6)).http === 403);
  modify('sourceScore', { item: crossSource.item, score: '2.0' });
  check('changed source after approval prevents publication of a stale review',
    (await action(academic,'publish',6)).data.code === 'GRADE_WORKFLOW_SOURCE_CHANGED');
  modify('sourceScore', { item: crossSource.item, score: '0.0' });
  const published = await action(academic,'publish',6);
  const replay = await action(academic,'publish',6);
  check('publishing is separate and replay is idempotent',
    published.http === 200 && published.data.status === 'published' && published.data.version === 7
    && replay.http === 200 && replay.data.version === 7
    && replay.data.history.filter(event => event.action === 'publish').length === 1);
  const stable = JSON.stringify((await get(academic, '/snapshots/' + secondSnapshot.id)).data);
  const config = await academic.request('/api/gradebooks/config/' + fixture.classes.A);
  const changed = await academic.request('/api/gradebooks/config/' + fixture.classes.A, 'PUT', {
    version: config.data.version, complete: true,
    rules: [{ subject_id: setup.subject, mode: 'numeric', annual_periods: 70 }],
  });
  check('published snapshot remains exactly the same after source configuration changes',
    changed.http === 200 && stable === JSON.stringify((await get(academic, '/snapshots/' + secondSnapshot.id)).data));
  check('published gradebook remains locked after configuration changes',
    (await gradeSave(2,'1.0')).data.code === 'GRADE_WORKFLOW_LOCKED');
  check('published snapshot belongs to the scope and cannot be fetched from another class',
    (await academic.request(other + '/snapshots/' + secondSnapshot.id)).http === 404);
};
