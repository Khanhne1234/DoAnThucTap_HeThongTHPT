const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { isTemporary, startServers } = require('./day-11-13-isolation.cjs');

if (!isTemporary()) throw Error('Run with test-db-run.php');
const tag = randomBytes(6).toString('hex');
const password = randomBytes(18).toString('hex');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
const schoolDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const day = offset => new Date(Date.parse(schoolDate + 'T12:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
let count = 0;

function cli(file, input) {
  const result = spawnSync(php, [path.join(__dirname, file)], { input: JSON.stringify(input), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

function check(description, condition) {
  assert.ok(condition, description);
  console.log('PASS ' + description);
  count++;
}

class Client {
  constructor(port) { this.port = port; this.cookie = ''; }
  async request(url, method = 'GET', body, csrf = true) {
    const headers = this.cookie ? { Cookie: this.cookie } : {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (csrf && method !== 'GET') {
      const token = await this.request('/api/auth/csrf');
      headers['X-CSRF-Token'] = token.data.csrf_token;
      if (this.cookie) headers.Cookie = this.cookie;
    }
    const res = await fetch('http://127.0.0.1:' + this.port + url, { method, headers, body: JSON.stringify(body) });
    const cookie = res.headers.get('set-cookie');
    if (cookie) this.cookie = cookie.split(';')[0];
    return { http: res.status, ...(await res.json()) };
  }
  async login(role) {
    assert.equal((await this.request('/api/auth/login', 'POST', { username: 'd12-' + tag + '-' + role, password })).http, 200, role);
  }
}

async function run() {
  const servers = await startServers(process.env, 2);
  try {
    const fixture = cli('day-12-fixture.php', { tag, password, action: 'create' });
    const modify = (action, extra = {}) => cli('day-15-fixture.php', { action, fixture, ...extra });
    modify('prepare', { past: day(-4), future: day(2) });
    const clients = Array.from({ length: 8 }, (_, i) => new Client(servers[i % 2].testPort));
    const [academic, second, teacher, home, outsider, manager, student, guardian] = clients;
    const roles = ['ACADEMIC_AFFAIRS', 'ACADEMIC_AFFAIRS', 'SUBJECT_TEACHER', 'HOMEROOM_TEACHER', 'HOMEROOM2', 'MANAGEMENT', 'STUDENT', 'GUARDIAN'];
    for (const [index, role] of roles.entries()) await clients[index].login(role);
    const anon = new Client(servers[0].testPort);
    const period = await academic.request('/api/lesson-periods', 'POST', {
      code: 'D15-P1', name: 'Attendance period', display_order: 1, session: 'morning', start_time: '07:00', end_time: '07:45', is_active: true,
    });
    assert.equal(period.http, 201);
    async function create(date, assignment = fixture.assignment, publish = true) {
      const created = await academic.request('/api/timetables', 'POST', {
        lesson_date: date, assignment_id: assignment, period_id: period.data.item.id, room_id: fixture.rooms.A,
      });
      assert.equal(created.http, 201, JSON.stringify(created));
      const id = created.data.item.id;
      if (publish) assert.equal((await academic.request('/api/timetables/' + id + '/publish', 'POST', {})).http, 200);
      return id;
    }
    const old = await create(day(-4)), untouched = await create(day(-3)), cancelled = await create(day(-2));
    const otherClass = await create(day(-1), fixture.extraAssignments.SUBJECT_TEACHERB);
    const future = await create(day(1)), draft = await create(day(2), fixture.assignment, false);
    const route = id => '/api/timetables/' + id + '/attendance';
    const report = '/api/attendance/report?from=' + day(-4) + '&to=' + day(2);
    const own = '/api/students/me/attendance?from=' + day(-4) + '&to=' + day(2);
    const linked = id => '/api/guardians/me/students/' + id + '/attendance?from=' + day(-4) + '&to=' + day(2);
    const changes = (status, id = fixture.student) => [{ student_id: id, status }];
    const read = await teacher.request(route(old));
    check('published roster starts with two unrecorded students', read.http === 200 && read.data.headcount === 2 && read.data.counts.unrecorded === 2 && read.data.revision === 0);
    check('anonymous denied', (await anon.request(route(old))).http === 401);
    check('draft register hidden', (await academic.request(route(draft))).http === 404);
    const futureWrite = await teacher.request(route(future), 'PUT', { revision: 0, changes: changes('present') });
    check('future register rejects writing (HTTP ' + futureWrite.http + ' ' + (futureWrite.data?.code || '') + ')', futureWrite.http === 403);
    check('CSRF is required', (await teacher.request(route(old), 'PUT', { revision: 0, changes: changes('present') }, false)).http === 403);
    check('unrelated teacher cannot read the register', (await outsider.request(route(old))).http !== 200);
    check('homeroom read-only for assigned class', (await home.request(route(old))).data.can_write === false);
    check('homeroom outside class denied', (await home.request(route(otherClass))).http === 404);
    check('homeroom cannot correct without permission', (await home.request(route(old), 'PUT', { revision: 0, changes: changes('late') })).http === 403);
    check('management reads aggregate but not roster', (await manager.request(report)).http === 200 && (await manager.request(route(old))).http === 403);
    check('student and guardian cannot read the class roster', (await student.request(route(old))).http === 403 && (await guardian.request(route(old))).http === 403);
    check('unrelated guardian student denied', (await guardian.request(linked(fixture.unassigned[1]))).http === 403);
    check('student cannot use staff reports', (await student.request(report)).http === 403);
    check('duplicate or outsider in batch rejects entire batch',
      (await teacher.request(route(old), 'PUT', { revision: 0, changes: [...changes('present'), ...changes('late')] })).http === 422
      && (await teacher.request(route(old), 'PUT', { revision: 0, changes: [...changes('present'), ...changes('late', fixture.unassigned[1])] })).http === 422
      && (await teacher.request(route(old))).data.counts.unrecorded === 2);
    const save = await teacher.request(route(old), 'PUT', { revision: 0, changes: changes('present') });
    check('teacher saves a partial register', save.http === 200 && save.data.revision === 1 && save.data.counts.unrecorded === 1);
    check('teacher cannot write internal notes', (await teacher.request(route(old), 'PUT', {
      revision: 1, changes: [{ student_id: fixture.student, status: 'present', internal_note: 'Private' }],
    })).http === 403);
    const revisions = await Promise.all([
      academic.request(route(old), 'PUT', { revision: 1, changes: [{ student_id: fixture.student, status: 'late', internal_note: 'Internal only' }] }),
      second.request(route(old), 'PUT', { revision: 1, changes: [{ student_id: fixture.student, status: 'late', internal_note: 'Internal only' }] }),
    ]);
    check('concurrent edits: one winner and one conflict on two servers', revisions.map(res => res.http).sort().join(',') === '200,409');
    const audited = (await academic.request(route(old))).data;
    check('audit retains actor, time, previous and next statuses', audited.history.length === 2 && audited.history[0].actor_user_id
      && audited.history[0].recorded_at && audited.history[0].old_status === 'present' && audited.history[0].new_status === 'late');
    check('older audit changes are accessible by cursor', (await academic.request(route(old) + '?history_before=' + audited.history[0].id))
      .data.history.map(event => event.id).join(',') === String(audited.history[1].id));
    const unchanged = await teacher.request(route(old), 'PUT', { revision: 2, changes: changes('late') });
    check('resaving an unchanged result preserves revision and hidden note', unchanged.http === 200 && unchanged.data.revision === 2
      && (await academic.request(route(old))).data.rows.find(row => row.student_id === fixture.student).internal_note === 'Internal only');
    check('teacher and homeroom payloads omit notes and audit', !(await teacher.request(route(old))).data.rows.some(row => 'internal_note' in row)
      && !('history' in (await home.request(route(old))).data));
    check('student period history contains status but no internal fields',
      (await student.request(own)).data.items.find(row => row.id === old).result === 'late'
      && !(JSON.stringify((await student.request(own)).data).includes('Internal only')));
    check('guardian can switch between two linked children', (await guardian.request(linked(fixture.student))).data.items.some(row => row.result === 'late')
      && (await guardian.request(linked(fixture.unassigned[0]))).data.items.find(row => row.id === old).result === null);
    modify('end_link', { oldEnd: day(-1) });
    check('expired guardian link is revoked immediately', (await guardian.request(linked(fixture.unassigned[0]))).http === 403);
    check('late counts as attendance; partial and untouched are distinct', (await academic.request(report)).data.totals.rate === 100
      && (await academic.request(report)).data.totals.lessons_partial === 1
      && (await academic.request(report)).data.items.some(row => row.id === untouched));
    modify('grant');
    check('granted write permission allows correction of another teacher', (await home.request(route(old), 'PUT', {
      revision: 2, changes: changes('excused_absence', fixture.unassigned[0]),
    })).http === 200);
    check('second recorded absence lowers rate to 50%', (await academic.request(report)).data.totals.rate === 50);
    check('academic records unexcused absence', (await academic.request(route(cancelled), 'PUT', {
      revision: 0, changes: changes('unexcused_absence'),
    })).http === 200);
    modify('transfer', { oldEnd: day(-2), transfer: day(-1) });
    check('ended enrollment still counts on historical lesson date', (await teacher.request(route(old))).data.headcount === 2);
    check('transferred student appears in new class and keeps historical lessons',
      (await teacher.request(route(otherClass))).data.rows.some(row => row.student_id === fixture.student)
      && (await student.request(own)).data.items.some(row => row.id === old)
      && (await student.request(own)).data.items.some(row => row.id === otherClass));
    const edit = await academic.request('/api/timetables/' + old, 'PATCH', { lesson_date: day(0) });
    assert.equal(edit.http, 200, JSON.stringify(edit));
    const replacement = edit.data.item.id;
    check('draft successor does not archive the original prematurely', (await teacher.request(route(old))).data.lesson.status === 'published');
    check('publishing moved lesson succeeds', (await academic.request('/api/timetables/' + replacement + '/publish', 'POST', {})).http === 200);
    check('moved lesson keeps old evidence, new version starts empty', (await academic.request(route(old))).data.lesson.status === 'replaced'
      && (await academic.request(route(replacement))).data.revision === 0
      && (await academic.request(route(old))).data.history.length === 3);
    check('cannot edit moved original', (await academic.request(route(old), 'PUT', { revision: 3, changes: changes('present') })).http === 409);
    check('cancellation keeps historical outcomes', (await academic.request('/api/timetables/' + cancelled, 'PATCH', { status: 'cancelled' })).http === 200
      && (await academic.request(route(cancelled))).data.rows.some(row => row.status === 'unexcused_absence'));
    const final = (await manager.request(report + '&group=grade')).data;
    check('replaced and cancelled entries excluded from denominator, grade rollup accurate',
      final.totals.lessons_archived === 2 && final.totals.entries_recorded === 0 && final.totals.rate === null && final.groups[0].id === 11);
    check('student history distinguishes archived versions', (await student.request(own)).data.items.some(row => row.id === old && row.status === 'replaced')
      && (await student.request(own)).data.items.some(row => row.id === cancelled && row.status === 'cancelled'));
    check('invalid ranges rejected and semester supported', (await manager.request('/api/attendance/report?from=2026-02-31&to=2026-03-01')).http === 422
      && (await manager.request('/api/attendance/report?semester_id=' + fixture.semester)).http === 200);
    console.log('TOTAL ' + count + ' attendance HTTP checks PASS');
  } finally {
    servers.forEach(server => server.kill());
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
