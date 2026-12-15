<?php
declare(strict_types=1);

// Run against the dedicated test API, never the development database.
require_once dirname(__DIR__) . '/src/Database/Connection.php';
require_once __DIR__ . '/auth-test-guard.php';
$pdo = App\Database\Connection::open();
requireAuthTestDatabase($pdo, ['thpt_day03_test']);
$port = filter_var(getenv('THPT_AUTH_TEST_PORT') ?: '18003', FILTER_VALIDATE_INT, ['options'=>['min_range'=>1,'max_range'=>65535]]);
if ($port === false) throw new RuntimeException('Invalid test port');
requireAuthTestServer($port);
$base = 'http://127.0.0.1:' . $port;
$private = dirname(__DIR__) . '/storage/private';
$sessionDirectory = authTestSessionDirectory($private . '/test-sessions');
$rows = [];
$passed = 0;
function expect(bool $ok, string $message): void
{
    global $passed;
    if (!$ok) throw new RuntimeException("FAIL $message");
    $passed++;
    echo "PASS $message\n";
}
function add(string $table, array $values): int
{
    global $pdo, $rows;
    $sql = 'INSERT INTO ' . $table . '(' . implode(',', array_keys($values)) . ') VALUES (' . implode(',', array_fill(0, count($values), '?')) . ')';
    $pdo->prepare($sql)->execute(array_values($values));
    $id = (int) $pdo->lastInsertId();
    $rows[] = [$table, $id, $values];
    return $id;
}
function client(): CurlHandle
{
    $curl = curl_init();
    curl_setopt_array($curl, [CURLOPT_COOKIEFILE => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
    return $curl;
}
function request(CurlHandle $curl, string $path, string $method = 'GET', ?array $body = null, ?string $csrf = null): array
{
    global $base;
    $headers = ['Content-Type: application/json'];
    if ($csrf !== null) $headers[] = 'X-CSRF-Token: ' . $csrf;
    curl_setopt_array($curl, [
        CURLOPT_URL => $base . $path, CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_POSTFIELDS => $body === null ? null : json_encode($body),
        CURLOPT_HTTPHEADER => $headers,
    ]);
    $raw = curl_exec($curl);
    if ($raw === false) throw new RuntimeException('HTTP transport failed');
    $json = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
    expect(!str_contains($raw, 'password_hash') && !str_contains($raw, 'session_id') && !str_contains($raw, 'Stack trace'), 'response contains no secrets');
    return [(int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE), $json];
}
function token(CurlHandle $curl): string
{
    [$status, $json] = request($curl, '/api/auth/csrf');
    expect($status === 200, 'CSRF token available');
    return $json['data']['csrf_token'];
}
function login(CurlHandle $curl, string $username, string $password): array
{
    return request($curl, '/api/auth/login', 'POST', compact('username', 'password'), token($curl));
}
function sessionId(CurlHandle $curl): string
{
    foreach (curl_getinfo($curl, CURLINFO_COOKIELIST) as $cookie) {
        $parts = explode("\t", $cookie);
        if ($parts[5] === 'THPTSESSID') return $parts[6];
    }
    throw new RuntimeException('No session cookie');
}

$tag = 'd03_' . bin2hex(random_bytes(4));
$password = bin2hex(random_bytes(20));
$accounts = [];
try {
    $codes = ['MANAGEMENT', 'ACADEMIC_AFFAIRS', 'SUBJECT_TEACHER', 'HOMEROOM_TEACHER', 'STUDENT', 'GUARDIAN'];
    foreach (array_merge($codes, ['MULTI', 'DISABLED', 'THROTTLE']) as $code) {
        $username = $tag . '_' . $code;
        $id = add('users', ['username' => $username, 'password_hash' => password_hash($password, PASSWORD_DEFAULT), 'is_active' => $code === 'DISABLED' ? 0 : 1]);
        $accounts[$code] = ['id' => $id, 'username' => $username];
        $assigned = $code === 'MULTI' ? ['SUBJECT_TEACHER', 'HOMEROOM_TEACHER'] : (in_array($code, $codes, true) ? [$code] : []);
        foreach ($assigned as $role) {
            $query = $pdo->prepare('SELECT id FROM roles WHERE code=?');
            $query->execute([$role]);
            add('user_roles', ['user_id' => $id, 'role_id' => (int) $query->fetchColumn()]);
        }
    }
    $teacher = add('teachers', ['code' => $tag, 'user_id' => $accounts['MULTI']['id'], 'full_name' => 'Giáo viên fixture']);
    $student1 = add('students', ['code' => $tag.'1', 'user_id' => $accounts['STUDENT']['id'], 'full_name' => 'Học sinh fixture 1', 'date_of_birth' => '2010-01-01', 'gender' => 'undisclosed']);
    $student2 = add('students', ['code' => $tag.'2', 'full_name' => 'Học sinh fixture 2', 'date_of_birth' => '2010-01-01', 'gender' => 'undisclosed']);
    $guardian = add('guardians', ['code' => $tag, 'user_id' => $accounts['GUARDIAN']['id'], 'full_name' => 'Phụ huynh fixture']);
    add('student_guardians', ['student_id' => $student1, 'guardian_id' => $guardian, 'relationship' => 'guardian', 'starts_on' => '2026-01-01']);
    $today = new DateTimeImmutable('now', new DateTimeZone('Asia/Bangkok'));
    $start = $today->modify('-30 days')->format('Y-m-d');
    $end = $today->modify('+30 days')->format('Y-m-d');
    $year = add('academic_years', ['code' => $tag, 'starts_on' => $start, 'ends_on' => $end]);
    $sem = add('semesters', ['academic_year_id' => $year, 'number' => 1, 'starts_on' => $start, 'ends_on' => $end]);
    $class1 = add('classes', ['code' => '10A1', 'name' => '10A1', 'grade' => 10, 'academic_year_id' => $year]);
    $class2 = add('classes', ['code' => '10A2', 'name' => '10A2', 'grade' => 10, 'academic_year_id' => $year]);
    add('class_enrollments', ['student_id' => $student1, 'class_id' => $class1, 'starts_on' => $start]);
    add('class_enrollments', ['student_id' => $student2, 'class_id' => $class2, 'starts_on' => $start]);
    add('homeroom_assignments', ['teacher_id' => $teacher, 'class_id' => $class1, 'starts_on' => $start]);
    $math = add('subjects', ['code' => $tag.'M', 'name' => 'Toán fixture']);
    $literature = add('subjects', ['code' => $tag.'L', 'name' => 'Văn fixture']);
    $assignment = add('teaching_assignments', ['teacher_id' => $teacher, 'class_id' => $class2, 'subject_id' => $math, 'semester_id' => $sem]);
    $otherTeacher = add('teachers', ['code' => $tag.'other', 'full_name' => 'Giáo viên khác']);
    $otherAssignment = add('teaching_assignments', ['teacher_id' => $otherTeacher, 'class_id' => $class1, 'subject_id' => $literature, 'semester_id' => $sem]);

    $anon = client();
    expect(request($anon, '/api/auth/me')[0] === 401, 'anonymous me is 401');
    expect(request($anon, '/api/auth/access?action=approve_grades')[0] === 401, 'anonymous permission probe is 401');
    expect(request($anon, '/api/auth/login', 'POST', [])[0] === 403, 'missing CSRF rejected');
    expect(request($anon, '/api/auth/login', 'POST', [], 'bad')[0] === 403, 'invalid CSRF rejected');
    expect(request($anon, '/api/auth/login', 'POST', [], token($anon))[0] === 422, 'missing login data rejected');
    expect(login($anon, $tag.'_unknown', $password)[0] === 401, 'unknown username rejected');
    expect(login($anon, $accounts['STUDENT']['username'], 'incorrect')[0] === 401, 'wrong password rejected');
    expect(login($anon, $accounts['DISABLED']['username'], $password)[0] === 401, 'disabled account rejected');

    $clients = [];
    foreach (array_merge($codes, ['MULTI']) as $code) {
        $client = client();
        $oldToken = token($client);
        $oldId = sessionId($client);
        [$status, $result] = login($client, $accounts[$code]['username'], $password);
        expect($status === 200, "login $code");
        expect($oldId !== sessionId($client), 'session ID rotated');
        expect(count($result['data']['user']['roles']) === ($code === 'MULTI' ? 2 : 1), "role count $code");
        expect(request($client, '/api/auth/me')[0] === 200, 'session restored by me');
        expect(request($client, '/api/auth/logout', 'POST', null, $oldToken)[0] === 403, 'old CSRF invalid after login');
        $clients[$code] = $client;
    }
    $student = $clients['STUDENT'];
    $multi = $clients['MULTI'];
    $parent = $clients['GUARDIAN'];
    expect(request($clients['MANAGEMENT'], '/api/auth/access?action=approve_grades')[0] === 200, 'management role allowed');
    expect(request($student, '/api/auth/access?action=approve_grades')[0] === 403, 'student wrong role denied');
    expect(request($student, "/api/auth/access?action=read_student&id=$student1")[0] === 200, 'student own profile allowed');
    expect(request($student, "/api/auth/access?action=read_student&id=$student2")[0] === 403, 'student other profile denied');
    expect(request($parent, "/api/auth/access?action=read_student&id=$student1")[0] === 200, 'valid guardian link allowed');
    expect(request($parent, "/api/auth/access?action=read_student&id=$student2")[0] === 403, 'unlinked guardian denied');
    $pdo->exec("UPDATE student_guardians SET ends_on='2026-01-02' WHERE student_id=$student1 AND guardian_id=$guardian");
    expect(request($parent, "/api/auth/access?action=read_student&id=$student1")[0] === 403, 'expired guardian denied');
    expect(request($multi, "/api/auth/access?action=manage_student&id=$student1")[0] === 200, 'homeroom 10A1 profile allowed');
    expect(request($multi, "/api/auth/access?action=manage_student&id=$student2")[0] === 403, 'homeroom 10A2 profile denied');
    expect(request($multi, "/api/auth/access?action=teaching_assignment&id=$assignment")[0] === 200, 'math 10A2 assignment allowed');
    expect(request($multi, "/api/auth/access?action=teaching_assignment&id=$otherAssignment")[0] === 403, 'other subject/class denied');

    $pdo->exec("DELETE ur FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id={$accounts['MULTI']['id']} AND r.code='SUBJECT_TEACHER'");
    expect(request($multi, "/api/auth/access?action=teaching_assignment&id=$assignment")[0] === 403, 'role revocation effective in existing session');
    expect(count(request($multi, '/api/auth/me')[1]['data']['user']['roles']) === 1, 'me reloads roles');
    expect(request($multi, "/api/auth/access?action=manage_student&id=$student1")[0] === 200, 'remaining homeroom role still scoped');
    $pdo->exec("UPDATE users SET is_active=0 WHERE id={$accounts['ACADEMIC_AFFAIRS']['id']}");
    expect(request($clients['ACADEMIC_AFFAIRS'], '/api/auth/me')[0] === 401, 'deactivation invalidates existing session');
    expect(request($clients['MANAGEMENT'], '/api/auth/me')[1]['data']['user']['id'] !== request($student, '/api/auth/me')[1]['data']['user']['id'], 'two independent authenticated users');

    $id = sessionId($student);
    $sessionFile = $sessionDirectory . '/sess_' . $id;
    $contents = file_get_contents($sessionFile);
    $contents = preg_replace('/last_activity\\|i:\\d+;/', 'last_activity|i:' . (time() - 1801) . ';', $contents);
    file_put_contents($sessionFile, $contents);
    expect(request($student, '/api/auth/me')[0] === 401, 'session inactive over 30 minutes expires');

    $manager = $clients['MANAGEMENT'];
    expect(request($manager, '/api/auth/logout', 'POST', null, token($manager))[0] === 200, 'logout succeeds');
    expect(request($manager, '/api/auth/me')[0] === 401, 'me after logout is 401');

    for ($i = 0; $i < 5; $i++) {
        expect(login(client(), $accounts['THROTTLE']['username'], 'wrong')[0] === 401, 'wrong login counted across fresh sessions');
    }
    expect(login(client(), strtoupper($accounts['THROTTLE']['username']), $password)[0] === 429, 'sixth login blocked across new session and case alias');
    echo "TOTAL $passed assertions PASS\n";
} finally {
    // Only delete fixture rows by recorded PK, children first. No reset/truncate.
    foreach (array_reverse($rows) as [$table, $id, $values]) {
        if ($table === 'user_roles' || $table === 'student_guardians') {
            $keys = $table === 'user_roles' ? ['user_id', 'role_id'] : ['student_id', 'guardian_id'];
            $pdo->prepare("DELETE FROM $table WHERE {$keys[0]}=? AND {$keys[1]}=?")->execute([$values[$keys[0]], $values[$keys[1]]]);
        } else {
            $pdo->prepare("DELETE FROM $table WHERE id=?")->execute([$id]);
        }
    }
    // The database is dedicated to these tests; throttle buckets contain no production data.
    $pdo->exec('DELETE FROM login_limits');
    foreach (glob($sessionDirectory . '/sess_*') as $sessionFile) {
        unlink($sessionFile);
    }
    echo "CLEANUP fixture rows complete\n";
}
