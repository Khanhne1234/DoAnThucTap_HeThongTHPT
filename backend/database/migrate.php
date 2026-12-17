<?php
declare(strict_types=1);

// CLI only: never register this script as an HTTP route.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once dirname(__DIR__) . '/src/Database/Connection.php';

function schemaDefinition(string $sql): array
{
    // Compare every column, key, FK, CHECK and table option, ignoring only
    // MariaDB's formatting, integer display widths and next auto-increment value.
    $sql = strtolower(str_replace(chr(96), '', trim($sql)));
    $sql = preg_replace('/auto_increment=\d+\s*/', '', $sql);
    $sql = preg_replace('/\b(bigint|int|smallint|tinyint)\(\d+\)/', '$1', $sql);
    $sql = str_replace(['if not exists ', 'default charset', 'current_timestamp()', ' on delete restrict', ' on update restrict', ' default null'], ['', 'default character set', 'current_timestamp', '', '', ''], $sql);
    $sql = preg_replace("/default '([0-9]+)'/", 'default $1', $sql);
    $sql = preg_replace('/(?<!not) null(?=,|\s*\))/', '', $sql);
    $sql = preg_replace('/\s+/', '', $sql);
    $sql = rtrim($sql, ';');
    $start = strpos($sql, '(');
    $end = strrpos($sql, ')');
    $definitions = [];
    $depth = 0;
    $part = '';
    foreach (str_split(substr($sql, $start + 1, $end - $start - 1)) as $char) {
        if ($char === ',' && $depth === 0) {
            $definitions[] = $part;
            $part = '';
            continue;
        }
        $depth += ($char === '(' ? 1 : ($char === ')' ? -1 : 0));
        $part .= $char;
    }
    $definitions[] = $part;
    sort($definitions);
    return [substr($sql, 0, $start), $definitions, substr($sql, $end + 1)];
}

function migrate(PDO $pdo): void
{
    $locked = $pdo->query("SELECT GET_LOCK('thpt_day02_schema', 10)")->fetchColumn();
    if ((int) $locked !== 1) {
        throw new RuntimeException('Cannot acquire migration lock');
    }
    try {
        foreach (array_merge(glob(__DIR__ . '/migrations/00[2-9]_*.sql'), glob(__DIR__ . '/migrations/01[0-9]_*.sql'), glob(__DIR__ . '/migrations/02[0-4]_*.sql')) as $file) {
            $statements = array_filter(array_map('trim', explode(';', file_get_contents($file))));
            foreach ($statements as $sql) {
                if (!preg_match('/CREATE TABLE IF NOT EXISTS ([a-z_]+)/', $sql, $match)) {
                    throw new RuntimeException('Unexpected DDL');
                }
                $table = $match[1];
                $exists = $pdo->prepare('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?');
                $exists->execute([$table]);
                if (!(int) $exists->fetchColumn()) {
                    $pdo->exec($sql);
                    echo "CREATED $table\n";
                }
                $actual = $pdo->query("SHOW CREATE TABLE $table")->fetch(PDO::FETCH_NUM)[1];
                if (schemaDefinition($sql) !== schemaDefinition($actual)) {
                    throw new RuntimeException("Schema conflict: $table. Preserve data; inspect SHOW CREATE TABLE before continuing.");
                }
                echo "VERIFIED $table\n";
            }
        }
        $pdo->beginTransaction();
        try {
            $pdo->exec(file_get_contents(__DIR__ . '/seeds/001_roles.sql'));
            $pdo->exec("INSERT IGNORE INTO academic_catalog_current (id) VALUES (1)");
            $pdo->exec("INSERT IGNORE INTO school_operation_lock (id) VALUES (1)");
            $pdo->exec("INSERT IGNORE INTO grade_levels (grade,code,name,is_active,display_order) VALUES (10,'K10','Khối 10',1,10),(11,'K11','Khối 11',1,11),(12,'K12','Khối 12',1,12)");
            if ($pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('grade_workflow_permissions_v1')") === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions(code,description) VALUES
                    ('GRADES_WORKFLOW_SUBMIT','Prepare and submit class semester grade results'),
                    ('GRADES_WORKFLOW_APPROVE','Review class semester grade results'),
                    ('GRADES_WORKFLOW_PUBLISH','Publish approved class semester grade results')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id)
                    SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE
                    (r.code='ACADEMIC_AFFAIRS' AND p.code IN ('GRADES_WORKFLOW_SUBMIT','GRADES_WORKFLOW_PUBLISH')) OR
                    (r.code='MANAGEMENT' AND p.code='GRADES_WORKFLOW_APPROVE')");
            }
            if ($pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('gradebook_permissions_v1')") === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions(code,description) VALUES
                    ('GRADES_SUMMARY','Read internal gradebook counts'), ('GRADES_READ','Read internal gradebooks'),
                    ('GRADES_OWN','Record grades for own teaching assignment'), ('GRADES_HOMEROOM','Read own homeroom gradebooks'),
                    ('GRADES_CORRECT','Correct other teachers’ draft grades'), ('GRADES_AUDIT','Read gradebook audit')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id)
                    SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE
                    (r.code='MANAGEMENT' AND p.code='GRADES_SUMMARY') OR
                    (r.code='ACADEMIC_AFFAIRS' AND p.code IN ('GRADES_READ','GRADES_AUDIT')) OR
                    (r.code='SUBJECT_TEACHER' AND p.code='GRADES_OWN') OR
                    (r.code='HOMEROOM_TEACHER' AND p.code='GRADES_HOMEROOM')");
            }
            if ($pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('attendance_permissions_v1')") === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions(code,description) VALUES
                    ('ATTENDANCE_REPORT','Read school attendance aggregates'), ('ATTENDANCE_ROSTER','Read school attendance registers'),
                    ('ATTENDANCE_WRITE_ANY','Correct attendance outside own assignment'), ('ATTENDANCE_INTERNAL','Read and edit internal attendance notes'),
                    ('ATTENDANCE_AUDIT','Read attendance changes'), ('ATTENDANCE_OWN','Record attendance on own assigned lessons'),
                    ('ATTENDANCE_HOMEROOM','Read registers for assigned homerooms'), ('ATTENDANCE_SELF','Read own attendance'),
                    ('ATTENDANCE_LINKED','Read attendance of currently linked children')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id)
                    SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE
                    (r.code='MANAGEMENT' AND p.code='ATTENDANCE_REPORT') OR
                    (r.code='ACADEMIC_AFFAIRS' AND p.code IN ('ATTENDANCE_REPORT','ATTENDANCE_ROSTER','ATTENDANCE_WRITE_ANY','ATTENDANCE_INTERNAL','ATTENDANCE_AUDIT')) OR
                    (r.code='SUBJECT_TEACHER' AND p.code='ATTENDANCE_OWN') OR
                    (r.code='HOMEROOM_TEACHER' AND p.code='ATTENDANCE_HOMEROOM') OR
                    (r.code='STUDENT' AND p.code='ATTENDANCE_SELF') OR (r.code='GUARDIAN' AND p.code='ATTENDANCE_LINKED')");
            }
            $inserted = $pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('schedule_request_permissions_v1')");
            if ($inserted === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions(code,description) VALUES ('SCHEDULE_REQUEST_OWN','Create own teaching requests'),('SCHEDULE_REQUEST_REVIEW','Review teaching requests'),('SCHEDULE_REQUEST_APPROVE','Approve teaching requests'),('SCHEDULE_REQUEST_PUBLISH','Publish approved teaching requests')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE (p.code='SCHEDULE_REQUEST_OWN' AND r.code='SUBJECT_TEACHER') OR (p.code IN ('SCHEDULE_REQUEST_REVIEW','SCHEDULE_REQUEST_PUBLISH') AND r.code='ACADEMIC_AFFAIRS') OR (p.code='SCHEDULE_REQUEST_APPROVE' AND r.code='MANAGEMENT')");
            }
            $inserted = $pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('class_permissions_v1')");
            if ($inserted === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions(code,description) VALUES ('CLASSES_READ','Read classes'),('CLASSES_WRITE','Manage classes'),('CLASSES_SCOPED','Read assigned classes'),('CLASSES_SELF','Read own classes')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE (p.code='CLASSES_READ' AND r.code IN ('MANAGEMENT','ACADEMIC_AFFAIRS')) OR (p.code='CLASSES_WRITE' AND r.code='ACADEMIC_AFFAIRS') OR (p.code='CLASSES_SCOPED' AND r.code IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER')) OR (p.code='CLASSES_SELF' AND r.code IN ('STUDENT','GUARDIAN'))");
            }
            $inserted = $pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('permissions_v1')");
            if ($inserted === 1) {
                $pdo->exec("INSERT INTO permissions (code, description) VALUES ('CATALOG_READ','Read academic catalogs'),('CATALOG_WRITE','Manage academic catalogs')");
                $pdo->exec("INSERT INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE (p.code='CATALOG_READ' AND r.code IN ('MANAGEMENT','ACADEMIC_AFFAIRS','SUBJECT_TEACHER','HOMEROOM_TEACHER','STUDENT','GUARDIAN')) OR (p.code='CATALOG_WRITE' AND r.code='ACADEMIC_AFFAIRS')");
            }
            $inserted = $pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('teacher_permissions_v1')");
            if ($inserted === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions (code, description) VALUES ('TEACHERS_READ','Read teacher profiles'),('TEACHERS_WRITE','Manage teacher profiles'),('TEACHERS_SELF','Read own teacher profile')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE (p.code='TEACHERS_READ' AND r.code IN ('MANAGEMENT','ACADEMIC_AFFAIRS')) OR (p.code='TEACHERS_WRITE' AND r.code='ACADEMIC_AFFAIRS') OR (p.code='TEACHERS_SELF' AND r.code IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER'))");
            }
            $inserted = $pdo->exec("INSERT IGNORE INTO catalog_seed_state (id) VALUES ('student_guardian_permissions_v1')");
            if ($inserted === 1) {
                $pdo->exec("INSERT IGNORE INTO permissions(code,description) VALUES ('STUDENTS_READ','Read student profiles'),('STUDENTS_WRITE','Manage student profiles'),('STUDENTS_SCOPED','Read assigned students'),('STUDENTS_SELF','Read own student profile'),('GUARDIANS_READ','Read guardian profiles'),('GUARDIANS_WRITE','Manage guardian profiles'),('GUARDIANS_SELF','Read own guardian profile')");
                $pdo->exec("INSERT IGNORE INTO role_permissions(role_id,permission_id) SELECT r.id,p.id FROM roles r CROSS JOIN permissions p WHERE (p.code IN ('STUDENTS_READ','GUARDIANS_READ') AND r.code IN ('MANAGEMENT','ACADEMIC_AFFAIRS')) OR (p.code IN ('STUDENTS_WRITE','GUARDIANS_WRITE') AND r.code='ACADEMIC_AFFAIRS') OR (p.code='STUDENTS_SCOPED' AND r.code IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER')) OR (p.code='STUDENTS_SELF' AND r.code='STUDENT') OR (p.code='GUARDIANS_SELF' AND r.code='GUARDIAN')");
            }
            $pdo->commit();
        } catch (Throwable $exception) {
            $pdo->rollBack();
            throw $exception;
        }
        echo "SEEDED roles\n";
    } finally {
        $pdo->query("SELECT RELEASE_LOCK('thpt_day02_schema')");
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    try {
        migrate(App\Database\Connection::open());
    } catch (Throwable $exception) {
        // Detailed PDO errors may include local connection information.
        fwrite(STDERR, $exception instanceof PDOException ? "Database operation failed; inspect configuration privately.\n" : $exception->getMessage() . "\n");
        exit(1);
    }
}
