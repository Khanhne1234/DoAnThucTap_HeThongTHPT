<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' || (getenv('APP_ENV') ?: 'development') !== 'development') {
    exit("Development CLI only.\n");
}
require_once dirname(__DIR__) . '/src/Database/Connection.php';

$directory = dirname(__DIR__) . '/storage/private';
$file = $directory . '/dev-users.local.json';
$lock = fopen($directory . '/dev-users.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) {
    exit("Cannot lock seed.\n");
}
$roles = [
    'demo.management' => ['MANAGEMENT'],
    'demo.academic' => ['ACADEMIC_AFFAIRS'],
    'demo.subject' => ['SUBJECT_TEACHER'],
    'demo.homeroom' => ['HOMEROOM_TEACHER'],
    'demo.student' => ['STUDENT'],
    'demo.guardian' => ['GUARDIAN'],
    'demo.teacher' => ['SUBJECT_TEACHER', 'HOMEROOM_TEACHER'],
];
try {
    $saved = is_file($file) ? json_decode(file_get_contents($file), true, 16, JSON_THROW_ON_ERROR) : [];
    $pdo = App\Database\Connection::open();
    if ((int) $pdo->query("SELECT GET_LOCK('thpt_dev_users', 10)")->fetchColumn() !== 1) {
        throw new RuntimeException('Seed busy');
    }
    $pdo->beginTransaction();
    foreach ($roles as $username => $codes) {
        $query = $pdo->prepare('SELECT id FROM users WHERE username=?');
        $query->execute([$username]);
        if ($query->fetchColumn()) {
            continue; // Never reset passwords or restore revoked roles on rerun.
        }
        $password = $saved[$username]['password'] ?? rtrim(strtr(base64_encode(random_bytes(24)), '+/', '-_'), '=');
        $saved[$username] = ['password' => $password, 'roles' => $codes];
        $pdo->prepare('INSERT INTO users(username,password_hash) VALUES (?,?)')->execute([$username, password_hash($password, PASSWORD_DEFAULT)]);
        $userId = $pdo->lastInsertId();
        foreach ($codes as $code) {
            $query = $pdo->prepare('SELECT id FROM roles WHERE code=?');
            $query->execute([$code]);
            $roleId = $query->fetchColumn();
            if (!$roleId) {
                throw new RuntimeException('Run migrations first');
            }
            $pdo->prepare('INSERT INTO user_roles(user_id,role_id) VALUES (?,?)')->execute([$userId, $roleId]);
        }
    }
    // Persist credentials before commit; reruns can reuse the file after a crash.
    $temp = $file . '.tmp';
    if (file_put_contents($temp, json_encode($saved, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX) === false ||
        !rename($temp, $file)) {
        throw new RuntimeException('Cannot save private credentials');
    }
    $pdo->commit();
    echo "Dev seed ready. Credentials: backend/storage/private/dev-users.local.json\n";
} catch (Throwable) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, "Seed failed; check database and private file permissions locally.\n");
    exit(1);
} finally {
    if (isset($pdo)) {
        $pdo->query("SELECT RELEASE_LOCK('thpt_dev_users')");
    }
    flock($lock, LOCK_UN);
    fclose($lock);
}
