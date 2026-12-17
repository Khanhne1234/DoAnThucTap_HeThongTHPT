<?php
declare(strict_types=1);

// This fixture may change passwords only in a utility-owned temporary database.
require dirname(__DIR__, 2) . '/backend/tests/day-08-10-guard.php';
$db = day0810Database();
$input = json_decode(stream_get_contents(STDIN), true, 8, JSON_THROW_ON_ERROR);
$password = $input['password'] ?? null;
if (!is_string($password) || strlen($password) < 24) throw new RuntimeException('Random test password required');

$db->beginTransaction();
try {
    $update = $db->prepare("UPDATE users SET password_hash=? WHERE username IN ('demo.academic','demo.management','demo.subject')");
    $update->execute([password_hash($password, PASSWORD_DEFAULT)]);
    if ($update->rowCount() !== 3) throw new RuntimeException('Expected demo accounts missing');
    $context = $db->query("SELECT ac.semester_id,
        (SELECT id FROM classes WHERE academic_year_id=ac.academic_year_id AND code='10A1') AS missing_class,
        (SELECT id FROM classes WHERE academic_year_id=ac.academic_year_id AND code='D19-READY') AS ready_class,
        (SELECT id FROM subjects WHERE code='TOAN') AS math_subject
        FROM academic_catalog_current ac WHERE ac.id=1")->fetch(PDO::FETCH_ASSOC);
    if (!$context || in_array(null, $context, true)) throw new RuntimeException('Expected demo contexts missing');
    $db->commit();
    echo json_encode(array_map('intval', $context), JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    $db->rollBack();
    throw $error;
}
