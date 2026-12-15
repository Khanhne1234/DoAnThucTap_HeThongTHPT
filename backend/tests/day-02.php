<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/database/migrate.php';
$pdo = App\Database\Connection::open();
// A temporary database must have the runner's live ownership marker and lock.
// Legacy development use remains unchanged; the per-run workflow never selects it.
if (str_starts_with((string)getenv('THPT_DB_DATABASE'), 'thpt_tmp_')) {
    require_once __DIR__ . '/auth-test-guard.php';
    requireAuthTestDatabase($pdo, []);
}
function expect(bool $condition, string $label): void
{
    if (!$condition) {
        throw new RuntimeException("FAIL $label");
    }
    echo "PASS $label\n";
}
function rejected(PDO $pdo, string $sql, int $error, string $label): void
{
    try {
        $pdo->exec($sql);
    } catch (PDOException $exception) {
        expect((int) $exception->errorInfo[1] === $error, $label);
        return;
    }
    throw new RuntimeException("FAIL accepted invalid data: $label");
}
function insertRow(PDO $pdo, string $table, array $values): int
{
    $columns = implode(', ', array_keys($values));
    $placeholders = implode(', ', array_fill(0, count($values), '?'));
    $pdo->prepare("INSERT INTO $table ($columns) VALUES ($placeholders)")->execute(array_values($values));
    return (int) $pdo->lastInsertId();
}
function snapshot(PDO $pdo): array
{
    $rows = [];
    foreach ($pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $table) {
        $data = $pdo->query("SELECT * FROM $table")->fetchAll(PDO::FETCH_ASSOC);
        $encoded = array_map(fn($row) => json_encode($row), $data);
        sort($encoded);
        $rows[$table] = $encoded;
    }
    return $rows;
}

$before = snapshot($pdo);
try {
    $pdo->beginTransaction();
    $tag = 'test_' . bin2hex(random_bytes(6));
    $user = insertRow($pdo, 'users', ['username' => $tag, 'password_hash' => password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT)]);
    $roles = $pdo->query("SELECT id FROM roles WHERE code IN ('SUBJECT_TEACHER', 'HOMEROOM_TEACHER')")->fetchAll(PDO::FETCH_COLUMN);
    expect(count($roles) === 2, 'teacher role codes');
    foreach ($roles as $role) {
        insertRow($pdo, 'user_roles', ['user_id' => $user, 'role_id' => $role]);
    }
    expect((int) $pdo->query("SELECT COUNT(*) FROM user_roles WHERE user_id=$user")->fetchColumn() === 2, 'one user has two teacher roles');
    $teacher = insertRow($pdo, 'teachers', ['code' => $tag, 'user_id' => $user, 'full_name' => 'Giáo viên giả lập']);
    $guardian = insertRow($pdo, 'guardians', ['code' => $tag, 'full_name' => 'Người giám hộ giả lập']);
    $students = [];
    foreach ([1, 2] as $number) {
        $student = insertRow($pdo, 'students', ['code' => $tag . $number, 'full_name' => 'Học sinh giả lập', 'date_of_birth' => '2010-01-01', 'gender' => 'undisclosed']);
        $students[] = $student;
        insertRow($pdo, 'student_guardians', ['student_id' => $student, 'guardian_id' => $guardian, 'relationship' => 'guardian', 'starts_on' => '2026-09-01']);
    }
    expect((int) $pdo->query("SELECT COUNT(*) FROM student_guardians WHERE guardian_id=$guardian")->fetchColumn() === 2, 'two students share guardian');
    $year = insertRow($pdo, 'academic_years', ['code' => $tag, 'starts_on' => '2026-09-01', 'ends_on' => '2027-05-31']);
    $semester = insertRow($pdo, 'semesters', ['academic_year_id' => $year, 'number' => 1, 'starts_on' => '2026-09-01', 'ends_on' => '2027-01-15']);
    $classes = [];
    foreach (['10A1', '10A2'] as $code) {
        $classes[] = insertRow($pdo, 'classes', ['academic_year_id' => $year, 'code' => $code, 'name' => $code, 'grade' => 10]);
    }
    [$student] = $students;
    [$class1, $class2] = $classes;
    insertRow($pdo, 'class_enrollments', ['student_id' => $student, 'class_id' => $class1, 'starts_on' => '2026-09-01', 'ends_on' => '2026-10-31', 'status' => 'ended']);
    insertRow($pdo, 'class_enrollments', ['student_id' => $student, 'class_id' => $class2, 'starts_on' => '2026-11-01']);
    expect((int) $pdo->query("SELECT COUNT(*) FROM class_enrollments WHERE student_id=$student")->fetchColumn() === 2, 'transfer retains two enrollment periods');
    $subject = insertRow($pdo, 'subjects', ['code' => $tag, 'name' => 'Toán thử nghiệm']);
    insertRow($pdo, 'homeroom_assignments', ['teacher_id' => $teacher, 'class_id' => $class1, 'starts_on' => '2026-09-01']);
    insertRow($pdo, 'teaching_assignments', ['teacher_id' => $teacher, 'class_id' => $class2, 'subject_id' => $subject, 'semester_id' => $semester]);
    expect((int) $pdo->query("SELECT COUNT(*) FROM homeroom_assignments WHERE teacher_id=$teacher")->fetchColumn() === 1 &&
        (int) $pdo->query("SELECT COUNT(*) FROM teaching_assignments WHERE teacher_id=$teacher")->fetchColumn() === 1, 'homeroom 10A1 and subject teacher 10A2');

    rejected($pdo, "INSERT INTO users(username,password_hash) VALUES ('$tag','not-a-login')", 1062, 'duplicate username rejected');
    rejected($pdo, "INSERT INTO user_roles VALUES ($user, {$roles[0]})", 1062, 'duplicate user role rejected');
    rejected($pdo, "INSERT INTO user_roles VALUES ($user, 18446744073709551615)", 1452, 'invalid FK rejected');
    rejected($pdo, "INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id) VALUES ($teacher,$class2,$subject,$semester)", 1062, 'duplicate assignment rejected');
    rejected($pdo, "INSERT INTO student_guardians(student_id,guardian_id,relationship,starts_on) VALUES ($student,$guardian,'test','2026-09-01')", 1062, 'duplicate guardian link rejected');
    rejected($pdo, "INSERT INTO classes(academic_year_id,code,name,grade) VALUES ($year,'invalid','invalid',9)", 4025, 'grade CHECK enforced');
    rejected($pdo, "INSERT INTO academic_years(code,starts_on,ends_on) VALUES ('bad_$tag','2027-01-01','2026-01-01')", 4025, 'date CHECK enforced');
    rejected($pdo, "DELETE FROM users WHERE id=$user", 1451, 'referenced user deletion restricted');
} finally {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
}
expect(snapshot($pdo) === $before, 'rollback preserves all existing rows');
migrate($pdo);
migrate($pdo);
expect(snapshot($pdo) === $before, 'migration and seed rerun preserve all rows');
$sql = file_get_contents(dirname(__DIR__) . '/database/migrations/002_accounts.sql');
$roleSql = explode(';', $sql)[0];
$actual = $pdo->query('SHOW CREATE TABLE roles')->fetch(PDO::FETCH_NUM)[1];
expect(schemaDefinition($roleSql) === schemaDefinition($actual), 'schema formatting comparison');
expect(schemaDefinition(str_replace('VARCHAR(40)', 'VARCHAR(41)', $roleSql)) !== schemaDefinition($actual), 'schema drift detection');
echo "DEFERRED: cross-year assignments and overlapping time ranges need module transactions/locks.\n";
