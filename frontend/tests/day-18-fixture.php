<?php
declare(strict_types=1);

require __DIR__ . '/../../backend/tests/day-08-10-guard.php';
$db = day0810Database();
$fixture = json_decode(stream_get_contents(STDIN), true, 16, JSON_THROW_ON_ERROR)['fixture'];
$insert = $db->prepare("INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'numeric',70)");
$insert->execute([$fixture['classes']['A'], $fixture['subject']]);
$insert = $db->prepare("INSERT INTO grade_subject_rules(class_id,subject_id,mode,annual_periods) VALUES (?,?,'qualitative',NULL)");
$insert->execute([$fixture['classes']['A'], $fixture['otherSubject']]);
$insert = $db->prepare('INSERT INTO teaching_assignments(teacher_id,class_id,subject_id,semester_id,is_active) VALUES (?,?,?,?,1)');
$insert->execute([$fixture['teachers']['SUBJECT_TEACHER'], $fixture['classes']['A'], $fixture['otherSubject'], $fixture['semester']]);
$insert = $db->prepare('INSERT INTO subjects(code,name,is_active) VALUES (?,?,1)');
$insert->execute(['D18-ART-' . $fixture['classes']['A'], 'D18 Art']);
echo '{}';
