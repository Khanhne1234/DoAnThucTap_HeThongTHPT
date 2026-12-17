const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { isTemporary, startServers } = require('./day-11-13-isolation.cjs');

if (!isTemporary()) throw Error('Run with test-db-run.php');
const tag = randomBytes(6).toString('hex'), password = randomBytes(18).toString('hex');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const day = offset => new Date(Date.parse(localDate + 'T12:00:00Z') + offset * 86400000).toISOString().slice(0, 10);
let count = 0;

function cli(file, data) {
  const result = spawnSync(php, [path.join(__dirname, file)], { input: JSON.stringify(data), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

function check(message, condition) {
  assert.ok(condition, message);
  console.log('PASS ' + message);
  count++;
}

class Client {
  constructor(port) { this.base = 'http://127.0.0.1:' + port; this.cookie = ''; }
  async request(url, method = 'GET', body, csrf = true) {
    let token;
    if (method !== 'GET' && csrf) token = (await this.request('/api/auth/csrf')).data.csrf_token;
    const headers = this.cookie ? { Cookie: this.cookie } : {};
    if (token) headers['X-CSRF-Token'] = token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(this.base + url, { method, headers, body: JSON.stringify(body) });
    const cookie = response.headers.get('set-cookie');
    if (cookie) this.cookie = cookie.split(';')[0];
    return { http: response.status, ...(await response.json()) };
  }
  async login(role) {
    assert.equal((await this.request('/api/auth/login', 'POST', { username: 'd12-' + tag + '-' + role, password })).http, 200, role);
  }
}

async function run() {
  const servers = await startServers(process.env, 2);
  try {
    const fixture = cli('day-12-fixture.php', { action: 'create', tag, password });
    const attendance = (action, extra) => cli('day-15-fixture.php', { action, fixture, ...extra });
    const modify = (action, extra) => cli('day-16-grade-fixture.php', { action, fixture, ...extra });
    attendance('prepare', { past: day(-5), future: day(2) });
    modify('prepare');
    const clients = Array.from({ length: 8 }, (_, i) => new Client(servers[i % 2].testPort));
    const [teacher, second, homeroom, academic, manager, student, guardian, outsider] = clients;
    const roles = ['SUBJECT_TEACHER', 'SUBJECT_TEACHER', 'HOMEROOM_TEACHER', 'ACADEMIC_AFFAIRS',
      'MANAGEMENT', 'STUDENT', 'GUARDIAN', 'HOMEROOM2'];
    for (const [index, role] of roles.entries()) await clients[index].login(role);
    const root = '/api/gradebooks';
    const route = (klass, semester = fixture.semester, subject = fixture.subject) => [root, semester, klass, subject].join('/');
    const book = route(fixture.classes.A), other = route(fixture.classes.B);
    const read = (client, endpoint = book, date = day(-2)) => client.request(endpoint + '?as_of=' + date);
    if (process.argv.includes('--management-report')) {
      await require('./day-22-report-http.cjs')({clients, fixture, attendance, day, check, cli});
      console.log('TOTAL ' + count + ' management report HTTP checks PASS');
      return;
    }
    if (process.argv.includes('--leave')) {
      await require('./day-23-leave-http.cjs')({ clients, fixture, day, check, cli });
      console.log('TOTAL ' + count + ' leave request HTTP checks PASS');
      return;
    }
    if (process.argv.includes('--homeroom-tracking')) {
      await require('./day-21-tracking-http.cjs')({clients, fixture, attendance, modify, day, check, cli});
      console.log('TOTAL ' + count + ' homeroom tracking HTTP checks PASS');
      return;
    }
    if (process.argv.includes('--comments')) {
      await require('./day-17-comments.cjs')({ clients, fixture, attendance, modify, day, route, read, check });
      console.log('TOTAL ' + count + ' gradebook comment HTTP checks PASS');
      return;
    }
    if (process.argv.includes('--summary')) {
      await require('./day-18-http.cjs')({ clients, fixture, attendance, modify, day, route, read, check });
      console.log('TOTAL ' + count + ' grade summary HTTP checks PASS');
      return;
    }
    if (process.argv.includes('--workflow')) {
      await require('./day-19-workflow-http.cjs')({ clients, fixture, attendance, modify, day, route, read, check, cli });
      console.log('TOTAL ' + count + ' grade workflow HTTP checks PASS');
      return;
    }
    if (process.argv.includes('--portal')) {
      await require('./day-20-results-http.cjs')({ clients, fixture, attendance, day, route, read, check, cli });
      console.log('TOTAL ' + count + ' family results HTTP checks PASS');
      return;
    }
    const change = (slot, score, id = fixture.student) => ({ student_id: id, slot, score });
    const put = (client, version, changes, date = day(-2), endpoint = book, withCsrf = true) =>
      client.request(endpoint, 'PUT', { version, as_of: date, changes }, withCsrf);
    const value = (result, slot, id = fixture.student) => result.data.students.find(row => row.id === id).cells[slot].score;
    const actual = await read(teacher);
    check('published workflow is not required to open a draft worksheet', actual.http === 200 && actual.data.book.status === 'draft');
    check('new worksheet has no database id yet and uses enrollment on selected day',
      actual.data.book.id === null && actual.data.book.version === 0 && actual.data.students.length === 2 && actual.data.slots.length === 6);
    check('an unused cell is null, never zero', value(actual, 'regular-1') === null);
    check('year / semester / class / subject in single worksheet context', actual.data.book.academic_year_id === fixture.year
      && actual.data.book.class_id === fixture.classes.A && actual.data.book.semester_id === fixture.semester && actual.data.book.subject_id === fixture.subject);
    check('anonymous access denied', (await new Client(servers[0].testPort).request(root)).http === 401);
    check('subject teacher lists only assigned class and subject', (await teacher.request(root)).data.items.every(row => row.class_id === fixture.classes.A));
    check('subject teacher cannot retrieve another assignment via URL', (await read(teacher, other)).http === 404);
    check('semester belongs to the class year', (await read(academic, route(fixture.classes.A, fixture.semester2))).http === 404);
    check('nonexistent class or subject not exposed', (await read(academic, route(999999))).http === 404);
    check('homeroom scope permits reading but not editing other subject assignments', (await read(homeroom)).http === 200
      && (await read(homeroom)).data.can_edit === false && (await put(homeroom, 0, [change('regular-1', '5')])).http === 403);
    check('hybrid teacher can write only own subject assignment', (await read(homeroom, other)).data.can_edit === true);
    check('unrelated homeroom teacher denied', (await read(outsider)).http === 404);
    check('academic affairs defaults to read-only', (await read(academic)).data.can_edit === false
      && (await put(academic, 0, [change('regular-1', '8')])).http === 403);
    const aggregate = await read(manager);
    check('management sees counts but no roster', aggregate.http === 200 && aggregate.data.students.length === 0
      && aggregate.data.slots.length === 0 && aggregate.data.book.can_view_roster === false);
    check('management cannot edit draft', (await put(manager, 0, [change('regular-1', '1')])).http === 403);
    check('student and linked guardian cannot read unpublished scores', (await read(student)).http === 403 && (await read(guardian)).http === 403
      && (await guardian.request(root + '?student_id=' + fixture.student)).http !== 200);
    check('CSRF required', (await put(teacher, 0, [change('regular-1', '1')], day(-2), book, false)).http === 403);
    check('invalid date and out of semester rejected', (await read(teacher, book, '2026-02-31')).http === 422
      && (await put(teacher, 0, [change('regular-1', '5')], fixture.semester2 + '-01-01')).http === 422);
    check('future draft date is read-only', (await put(teacher, 0, [change('regular-1', '5')], day(1))).http === 403);
    const invalid = await put(teacher, 0, [
      change('regular-1','0'), change('regular-2','10.01'), change('regular-3','-1'), change('regular-4','1.234'),
      change('exam-1','7'), change('midterm-1','6',fixture.unassigned[1]), change('regular-1','9'), change('final-1',true),
    ]);
    check('validation names offending student and slot without committing a partial batch', invalid.http === 422
      && invalid.data.cells.length === 7 && invalid.data.cells[0].slot === 'regular-2' && invalid.data.cells[0].student_id === fixture.student
      && (await read(teacher)).data.book.id === null);
    const saved = await put(teacher, 0, [change('regular-1',0), change('regular-2','8.75'), change('midterm-1','10.0')]);
    check('atomic first save creates one book and preserves zero, decimals and missing cells', saved.http === 200
      && value(saved,'regular-1') === '0.00' && value(saved,'regular-2') === '8.75'
      && value(saved,'midterm-1') === '10.00' && value(saved,'final-1') === null && saved.data.book.version === 1);
    const id = saved.data.book.id;
    check('identical save does not increment revision nor add events', (await put(teacher, 1, [change('regular-1','0.0')])).data.book.version === 1);
    check('earlier effective date hides later score and cannot overwrite it',
      value(await read(teacher, book, day(-3)), 'regular-1') === null
      && (await put(teacher, 1, [change('regular-1','6')], day(-3))).http === 422);
    const parallel = await Promise.all([put(teacher, 1, [change('regular-2','9.25')]), put(second, 1, [change('regular-2','9.25')])]);
    check('concurrent PUTs on separate PHP servers reject one stale version',
      parallel.map(result => result.http).sort().join(',') === '200,409' && value(await read(teacher), 'regular-2') === '9.25');
    const audit = await academic.request(book + '/history');
    check('history records actor, old/new scores and assessment date exactly once', audit.http === 200 && audit.data.items.length === 4
      && audit.data.items[0].old_score === '8.75' && audit.data.items[0].new_score === '9.25'
      && audit.data.items[0].assessed_on === day(-2) && audit.data.items[0].actor_user_id > 0 && audit.data.items[0].recorded_at);
    check('audit cursor can retrieve older events', (await academic.request(book + '/history?before=' + audit.data.items[0].id)).data.items.length === 3);
    check('audit is not returned to other roles', (await teacher.request(book + '/history')).http === 403 && (await manager.request(book + '/history')).http === 403);
    modify('correction');
    check('explicit correction permission allows academic user to clear a score', value(await put(academic, 2, [change('midterm-1',null)]), 'midterm-1') === null);
    check('summary counts only recorded cells', (await read(manager)).data.book.recorded === 2 && (await read(manager)).data.book.graded_students === 1);

    attendance('transfer', { oldEnd: day(-1), transfer: day(0) });
    const former = await read(teacher, book, day(0));
    check('former student retains original grade in old worksheet, marked read-only on current day', value(former,'regular-1') === '0.00'
      && former.data.students.find(row => row.id === fixture.student).enrolled === false
      && !former.data.students.find(row => row.id === fixture.student).cells['regular-1'].editable);
    check('cannot enter new score for transferred student in old class on current day', (await put(teacher, 3, [change('final-1','9')], day(0))).http === 422);
    check('old effective date still uses historical enrollment', (await read(teacher)).data.students.find(row => row.id === fixture.student).enrolled === true);
    const newClass = await read(homeroom, other, day(0));
    check('new class does not copy old class scores', newClass.http === 200 && value(newClass, 'regular-1') === null);
    check('new teacher can record a distinct grade in new class', (await put(homeroom, 0, [change('regular-1','6')], day(0), other)).http === 200);
    modify('handover', { today: day(0) });
    const handover = await read(homeroom, book, day(0));
    check('replacement teacher uses same gradebook and does not inherit write access to earlier component dates',
      handover.data.book.id === id && !handover.data.students.find(row => row.id === fixture.student).cells['regular-1'].editable);
    check('revoked subject assignment can no longer open old draft', (await read(teacher)).http === 404);
    modify('lock');
    check('locked gradebook rejects writes even with explicit correction permission', (await put(academic, 3, [change('regular-1','8')])).http === 409);
    console.log('TOTAL ' + count + ' gradebook HTTP checks PASS');
  } finally {
    servers.forEach(server => server.kill());
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
