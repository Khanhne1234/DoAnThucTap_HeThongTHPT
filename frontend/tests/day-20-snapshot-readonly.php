<?php
declare(strict_types=1);

// Read only: compare the original published snapshot with the family API/UI.
require __DIR__ . '/../../backend/src/Database/Connection.php';
$db = \App\Database\Connection::open();
$stmt = $db->query("SELECT s.payload FROM grade_workflows w
  JOIN classes c ON c.id=w.class_id
  JOIN grade_workflow_snapshots s ON s.id=w.published_snapshot_id AND s.workflow_id=w.id
  WHERE c.code='D20-FAMILY' AND EXISTS (SELECT 1 FROM grade_workflow_events e
    WHERE e.workflow_id=w.id AND e.snapshot_id=s.id AND e.action='publish')");
$payload = $stmt->fetchColumn();
if (!$payload) throw new RuntimeException('Published snapshot not found');
$snapshot = json_decode($payload, true, 512, JSON_THROW_ON_ERROR);
$math = (int)$db->query("SELECT id FROM subjects WHERE code='TOAN'")->fetchColumn();
$values = [];
foreach ($snapshot['preflight']['students'] as $student) {
    foreach ($student['subjects'] as $subject) {
        if ((int)$subject['subject_id'] === $math) $values[(int)$student['student_id']] = $subject['result']['value'];
    }
}
echo json_encode($values, JSON_THROW_ON_ERROR), PHP_EOL;
