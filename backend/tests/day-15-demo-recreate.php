<?php
declare(strict_types=1);

require __DIR__ . '/day-08-10-guard.php';
$db = day0810Database();
putenv('THPT_SEED_DEMO=1');

function runSeed(string $script): void
{
    $proc = proc_open([PHP_BINARY, $script], [0 => STDIN, 1 => ['pipe', 'w'], 2 => ['redirect', 1]], $pipes, dirname(__DIR__), null, ['bypass_shell' => true]);
    if (!is_resource($proc)) {
        throw new RuntimeException('Could not start: ' . $script);
    }
    echo stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    if (proc_close($proc) !== 0) {
        throw new RuntimeException('Failed: ' . $script);
    }
}

function ensure(bool $passed, string $label): void
{
    if (!$passed) throw new RuntimeException('Failed: ' . $label);
    echo 'PASS ' . $label . PHP_EOL;
}

function sizes(PDO $db, array $tables): array
{
    return array_map(static fn(string $table): int => (int) $db->query("SELECT COUNT(*) FROM $table")->fetchColumn(), $tables);
}

$roles = [
    'management' => ['MANAGEMENT'], 'academic' => ['ACADEMIC_AFFAIRS'], 'subject' => ['SUBJECT_TEACHER'],
    'homeroom' => ['HOMEROOM_TEACHER'], 'student' => ['STUDENT'], 'guardian' => ['GUARDIAN'],
    'teacher' => ['SUBJECT_TEACHER', 'HOMEROOM_TEACHER'],
];
$users = $db->prepare('INSERT INTO users(username,password_hash,is_active) VALUES (?,?,1)');
$grant = $db->prepare('INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code=?');
foreach ($roles as $name => $codes) {
    $users->execute(['demo.' . $name, password_hash(bin2hex(random_bytes(20)), PASSWORD_DEFAULT)]);
    $id = $db->lastInsertId();
    foreach ($codes as $code) $grant->execute([$id, $code]);
}
runSeed('database/seed-dev-catalogs.php');
$db->exec("UPDATE academic_catalog_current
    SET academic_year_id=(SELECT id FROM academic_years WHERE code='2026-2027'),
        semester_id=(SELECT s.id FROM semesters s JOIN academic_years y ON y.id=s.academic_year_id WHERE y.code='2026-2027' AND s.number=1)
    WHERE id=1");

$steps = [
    ['demo-profile-data.php', ['teachers', 'students', 'guardians']],
    ['demo-student-guardian-data.php', ['student_details', 'guardian_details', 'student_guardians']],
    ['demo-classes-day11.php', ['classes', 'class_enrollments', 'teaching_assignments']],
    ['demo-subject-teachers-day12.php', ['users', 'teacher_details', 'teaching_assignments']],
    ['demo-timetables-day12.php', ['lesson_periods', 'timetable_entries', 'timetable_change_history']],
    ['demo-schedule-requests-day13.php', ['teaching_schedule_requests', 'teaching_schedule_request_history']],
    ['demo-attendance-day15.php', ['attendance_registers', 'attendance_results', 'attendance_events']],
];
foreach ($steps as [$script, $tables]) {
    $before = sizes($db, $tables);
    runSeed('database/seeds/' . $script);
    $seeded = sizes($db, $tables);
    ensure($seeded[0] > $before[0] && min($seeded) > 0, "$script reconstructed needed tables: " . implode(', ', $seeded));
    runSeed('database/seeds/' . $script);
    ensure(sizes($db, $tables) === $seeded, "$script rerun is stable");
}
ensure(sizes($db, ['users'])[0] === 11, '11 synthetic accounts after full seed');
ensure((int) $db->query("SELECT COUNT(DISTINCT status) FROM attendance_results")->fetchColumn() === 4, 'all four attendance statuses');
ensure((int) $db->query("SELECT COUNT(*) FROM timetable_entries e LEFT JOIN attendance_registers r ON r.entry_id=e.id
    WHERE e.status='published' AND r.entry_id IS NULL")->fetchColumn() > 0, 'untouched published lesson remains');
