const assert = require('node:assert/strict');

module.exports = async function summaryChecks({ clients, fixture, attendance, modify, day, route, read, check }) {
  const [teacher, second, homeroom, academic, manager, student, guardian, outsider] = clients;
  const { term } = modify('summary', { assessedOn: day(-2) });
  const firstBook = route(fixture.classes.A);
  const secondBook = route(fixture.classes.A, term);
  const person = fixture.student;
  const get = (client, book = firstBook, date = day(-2)) => client.request(book + '/summary?as_of=' + date);
  const configRoute = '/api/gradebooks/config/' + fixture.classes.B;
  const configure = (client, version, complete, rules) => client.request(configRoute, 'PUT', { version, complete, rules });
  const configuredRule = periods => ({ subject_id: fixture.subject, mode: 'numeric', annual_periods: periods });
  const save = (client, book, version, changes) => client.request(book, 'PUT', { as_of: day(-2), version,
    changes: Object.entries(changes).map(([slot, score]) => ({ student_id: person, slot, score })) });
  const row = data => data.data.students.find(item => item.id === person);
  const currentConfig = await academic.request(configRoute);
  check('configuration is readable only by authorized academic staff',
    currentConfig.http === 200 && currentConfig.data.version === 0 && !currentConfig.data.complete
    && (await teacher.request(configRoute)).http === 403 && (await manager.request(configRoute)).http === 403
    && (await guardian.request(configRoute)).http === 403);
  check('configuration validates period and does not partially apply invalid rules',
    (await configure(academic, 0, false, [configuredRule(34)])).data.code === 'GRADE_RULE_INVALID'
    && (await academic.request(configRoute)).data.version === 0);
  const changedConfig = await configure(academic, 0, false, [configuredRule(70)]);
  check('configuration update increments version without automatically completing curriculum',
    changedConfig.http === 200 && changedConfig.data.version === 1 && changedConfig.data.complete === false
    && changedConfig.data.rules.find(rule => rule.subject_id === fixture.subject).annual_periods === 70);
  check('stale configuration is rejected',
    (await configure(academic, 0, false, [configuredRule(35)])).data.code === 'GRADE_CONFIG_CONFLICT');
  const restored = await configure(academic, 1, false, [configuredRule(35)]);
  check('configuration restores periods in an audited version', restored.http === 200 && restored.data.version === 2
    && (await academic.request(configRoute + '/history')).data.items.length === 2);
  check('invalid subject cannot be added or mark curriculum complete',
    (await configure(academic, 2, true, [{ subject_id: 999999, mode: 'qualitative', annual_periods: null }])).data.code === 'GRADE_RULE_SUBJECT'
    && !(await academic.request(configRoute)).data.complete);
  const confirmScope = await configure(academic, 2, true, []);
  check('curriculum completeness changes only on explicit confirmation',
    confirmScope.http === 200 && confirmScope.data.version === 3 && confirmScope.data.complete === true);
  const resetScope = await configure(academic, 3, false, []);
  assert.equal(resetScope.data.version, 4);
  const academic2 = new academic.constructor(new URL(second.base).port);
  await academic2.login('ACADEMIC_AFFAIRS');
  const configRace = await Promise.all([
    configure(academic, 4, false, [configuredRule(36)]),
    configure(academic2, 4, false, [configuredRule(70)]),
  ]);
  check('concurrent config updates on separate servers admit one writer and one stale-version conflict',
    configRace.map(item => item.http).sort().join(',') === '200,409');
  assert.equal((await configure(academic, 5, false, [configuredRule(35)])).data.version, 6);
  assert.equal((await configure(academic, 6, false,
    [{ subject_id: fixture.otherSubject, mode: 'qualitative', annual_periods: null }])).data.version, 7);
  const removeBoth = await academic.request(configRoute, 'PUT', { version: 7, complete: true, rules: [],
    remove_subject_ids: [fixture.otherSubject, fixture.subject] });
  const retained = await academic.request(configRoute);
  check('removing an assigned rule while confirming completeness rolls back every deletion',
    removeBoth.data.code === 'GRADE_SCOPE_INCOMPLETE' && retained.data.version === 7 && retained.data.rules.length === 2);
  const removed = await academic.request(configRoute, 'PUT', { version: 7, complete: false, rules: [],
    remove_subject_ids: [fixture.otherSubject] });
  check('an unused erroneous rule may be removed and audited', removed.http === 200 && removed.data.version === 8
    && removed.data.rules.length === 1 && (await academic.request(configRoute + '/history')).data.items.length === 8);
  const initial = await get(teacher);
  check('summary begins with incomplete missing components, unconfigured ranking and no cross-subject learning',
    initial.http === 200 && row(initial).semester.status === 'incomplete'
    && row(initial).semester.missing.join(',') === 'regular,midterm,final'
    && row(initial).learning === null && initial.data.ranking.status === 'unconfigured');
  check('outside assignment, student and guardian cannot view provisional summary',
    (await get(teacher, route(fixture.classes.B))).http === 404 && (await get(outsider)).http === 404
    && (await get(student)).http === 403 && (await get(guardian)).http === 403);
  const qualitativeBook = route(fixture.classes.A, fixture.semester, fixture.otherSubject);
  check('qualitative subject uses four official component results, not a free-text comment',
    row(await get(teacher, qualitativeBook)).semester.value === 'pass');
  const qualitativeChange = (slot, result) => ({ student_id: person, slot, result });
  const putQualitative = (client, version, changes, comments = []) => client.request(qualitativeBook + '/qualitative', 'PUT',
    { as_of: day(-2), version, changes, comments });
  const invalidQualitative = await putQualitative(teacher, 0,
    [qualitativeChange('final-1', 'fail'), qualitativeChange('regular-1', 'invalid')],
    [{ student_id: person, text: 'Not saved' }]);
  check('invalid qualitative component rejects entire assessment and comment batch',
    invalidQualitative.http === 422 && invalidQualitative.data.cells[0].code === 'GRADE_RESULT'
    && row(await get(teacher, qualitativeBook)).semester.value === 'pass');
  const savedQualitative = await putQualitative(teacher, 0, [qualitativeChange('final-1', 'fail')],
    [{ student_id: person, text: 'Evidence' }]);
  check('teacher atomically saves official result and free-text comment under one version',
    savedQualitative.http === 200 && savedQualitative.data.book.version === 1
    && savedQualitative.data.saved.qualitative === 1 && savedQualitative.data.saved.comments === 1
    && savedQualitative.data.students.find(item => item.id === person).qualitative_cells['final-1'].result === 'fail');
  check('a saved failed qualitative component makes the subject not achieved',
    row(await get(teacher, qualitativeBook)).semester.value === 'fail');
  check('stale qualitative version and unassigned writer are rejected',
    (await putQualitative(second, 0, [qualitativeChange('midterm-1', 'fail')])).http === 409
    && (await putQualitative(homeroom, 1, [qualitativeChange('midterm-1', 'fail')])).http === 403);
  const qualAudit = await academic.request(qualitativeBook + '/history?kind=qualitative');
  check('qualitative audit preserves actor, date and prior/new official result',
    qualAudit.http === 200 && qualAudit.data.items.length === 1 && qualAudit.data.items[0].old_result === 'pass'
    && qualAudit.data.items[0].new_result === 'fail' && qualAudit.data.items[0].actor_user_id > 0
    && qualAudit.data.items[0].recorded_at && qualAudit.data.items[0].assessed_on === day(-2)
    && (await teacher.request(qualitativeBook + '/history?kind=qualitative')).http === 403);
  check('qualitative endpoint cannot be used on a numeric subject',
    (await teacher.request(firstBook + '/qualitative', 'PUT', { as_of: day(-2), version: 0,
      changes: [qualitativeChange('final-1', 'pass')] })).data.code === 'GRADE_MODE');
  check('identical official assessment is a no-op',
    (await putQualitative(teacher, 1, [qualitativeChange('final-1', 'fail')])).data.book.version === 1);
  const racing = await Promise.all([
    putQualitative(teacher, 1, [qualitativeChange('final-1', null)]),
    putQualitative(second, 1, [qualitativeChange('final-1', 'pass')]),
  ]);
  check('concurrent qualitative saves on separate servers admit only one writer',
    racing.map(item => item.http).sort().join(',') === '200,409');
  const first = await save(teacher, firstBook, 0, { 'regular-1': '0', 'regular-2': '10', 'midterm-1': '8' });
  assert.equal(first.http, 200);
  const missing = await get(teacher);
  check('missing final explicitly identified and zero preserved in components',
    row(missing).semester.missing.join(',') === 'final' && row(missing).semester.components['regular-1'] === '0.00');
  assert.equal((await save(teacher, firstBook, 1, { 'final-1': '10' })).http, 200);
  check('changing mode on a subject with saved grades cannot hide existing data',
    (await academic.request('/api/gradebooks/config/' + fixture.classes.A, 'PUT', { version: 0, complete: false,
      rules: [{ subject_id: fixture.subject, mode: 'qualitative', annual_periods: null }] })).data.code === 'GRADE_RULE_IN_USE');
  check('removing a rule with saved grades is rejected and leaves all rules intact',
    (await academic.request('/api/gradebooks/config/' + fixture.classes.A, 'PUT', { version: 0, complete: false,
      rules: [], remove_subject_ids: [fixture.subject] })).data.code === 'GRADE_RULE_IN_USE'
    && (await academic.request('/api/gradebooks/config/' + fixture.classes.A)).data.rules.length === 2);
  const complete = await get(teacher);
  check('saved final triggers exact term result (0+10+2*8+3*10)/7 = 8.0',
    row(complete).semester.value === '8.0' && row(complete).semester.status === 'complete'
    && row(complete).annual.missing.includes('semester_2'));
  assert.equal((await save(teacher, secondBook, 0, { 'regular-1': '8', 'regular-2': '9', 'midterm-1': '7', 'final-1': '6' })).http, 200);
  const annual = await get(teacher);
  check('annual uses weighted term results 8.0 and 7.0 to give 7.3', row(annual).annual.value === '7.3');
  assert.equal((await save(teacher, firstBook, 2, { 'final-1': '8' })).http, 200);
  check('next calculation reads the new saved value, not cached output', row(await get(teacher)).semester.value === '7.1');
  const homeroomView = await get(homeroom);
  check('homeroom sees learning incomplete where curriculum not configured', row(homeroomView).learning.status === 'incomplete'
    && row(homeroomView).learning.reasons.includes('curriculum_unconfigured'));
  const management = await get(manager);
  check('management receives totals only and no individual scores or names', management.http === 200
    && management.data.students.length === 0 && management.data.statistics.total === 2
    && management.data.statistics.complete === 1);
  check('academic affairs sees details and yearly learning status', row(await get(academic)).annual_learning.status === 'incomplete');
  const classConfig = '/api/gradebooks/config/' + fixture.classes.A;
  const configA = (version, complete, rules) => academic.request(classConfig, 'PUT', { version, complete, rules });
  assert.equal((await configA(0, false, [configuredRule(70)])).http, 200);
  assert.equal((await save(teacher, firstBook, 3, { 'regular-3': '7' })).http, 200);
  check('three regular scores become valid when rule is changed to 70 annual periods',
    row(await get(teacher)).semester.status === 'complete');
  assert.equal((await configA(1, false, [configuredRule(35)])).http, 200);
  const excess = row(await get(teacher));
  check('reducing periods flags excess regular scores without deleting the saved value',
    excess.semester.missing.includes('regular_excess') && excess.semester.components['regular-3'] === '7.00');
  assert.equal((await save(teacher, firstBook, 4, { 'regular-3': null })).http, 200);
  assert.equal((await configA(2, true, [])).http, 200);
  check('explicitly complete curriculum can be evaluated when its assignments are all covered',
    row(await get(homeroom)).learning.reasons[0] !== 'curriculum_unconfigured');
  modify('unconfiguredAssignment');
  check('new assignment invalidates stale curriculum completeness instead of silently ignoring its subject',
    row(await get(homeroom)).learning.reasons[0] === 'curriculum_unconfigured');
  attendance('transfer', { oldEnd: day(-1), transfer: day(0) });
  const old = await get(teacher, firstBook, day(0));
  check('transferred student retained as historical detail and excluded from current class statistics',
    row(old).enrolled === false && old.data.statistics.total === 1 && row(old).semester.value === '7.1');
  const newBook = route(fixture.classes.B);
  const newSave = await homeroom.request(newBook, 'PUT', { as_of: day(0), version: 0,
    changes: [{ student_id: person, slot: 'regular-1', score: '6' }] });
  assert.equal(newSave.http, 200);
  const restricted = await get(homeroom, newBook, day(0));
  check('teacher in new class sees no earlier class components and is told of limited transfer scope',
    row(restricted).semester.missing.includes('transfer_scope') && !Object.keys(row(restricted).semester.components).length);
  const duplicate = await get(academic, newBook, day(0));
  check('duplicate transferred score column is detected and not double-counted',
    row(duplicate).semester.missing.includes('transfer_conflict') && row(duplicate).semester.value === null);
  assert.equal((await configure(academic, 8, false, [configuredRule(70)])).http, 200);
  const mixedRules = await get(academic, newBook, day(0));
  check('transfer with incompatible assessment rules is incomplete rather than combining under the wrong rule',
    row(mixedRules).semester.missing.includes('transfer_rule_conflict'));
};
