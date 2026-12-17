<?php
declare(strict_types=1);

require __DIR__ . '/day-18-demo.php';
$protected = ['users', 'grade_comments', 'grade_comment_history', 'timetable_entries', 'attendance_results'];
$before = sizes($db, $protected);
$script = 'database/seeds/demo-grade-workflow-day19.php';
runSeed($script);
$tables = ['classes', 'students', 'teaching_assignments', 'grade_books', 'grade_values', 'grade_qualitative_values',
    'grade_workflows', 'grade_individual_plan_checks', 'grade_workflow_events'];
$first = sizes($db, $tables);
ensure((int) $db->query("SELECT COUNT(*) FROM classes WHERE code='D19-READY'")->fetchColumn() === 1, 'one complete fictional class');
ensure((int) $db->query("SELECT COUNT(*) FROM students WHERE code LIKE 'D19-DEMO-%'")->fetchColumn() === 2, 'two new fictional students');
runSeed($script);
ensure(sizes($db, $tables) === $first, 'workflow demo rerun preserves every fixture');
ensure(sizes($db, $protected) === $before && $before[0] === 11, 'demo accounts, old comments, timetable and attendance preserved');
$db->exec("UPDATE grade_workflows w JOIN classes c ON c.id=w.class_id
    SET w.status='returned',w.version=2 WHERE c.code='D19-READY'");
$db->exec("UPDATE grade_values v JOIN grade_items i ON i.id=v.grade_item_id
    JOIN grade_books b ON b.id=i.grade_book_id JOIN classes c ON c.id=b.class_id
    JOIN subjects s ON s.id=b.subject_id JOIN students st ON st.id=v.student_id
    SET v.score=9.00 WHERE c.code='D19-READY' AND s.code='TOAN'
      AND st.code='D19-DEMO-01' AND i.category='midterm' AND i.sequence_number=1");
runSeed($script);
ensure((bool) $db->query("SELECT 1 FROM grade_workflows w JOIN classes c ON c.id=w.class_id
    WHERE c.code='D19-READY' AND w.status='returned' AND w.version=2")->fetchColumn(),
    'seed does not reset a workflow that has been returned');
ensure((bool) $db->query("SELECT 1 FROM grade_values v JOIN grade_items i ON i.id=v.grade_item_id
    JOIN grade_books b ON b.id=i.grade_book_id JOIN classes c ON c.id=b.class_id
    JOIN subjects s ON s.id=b.subject_id JOIN students st ON st.id=v.student_id
    WHERE c.code='D19-READY' AND s.code='TOAN' AND st.code='D19-DEMO-01'
      AND i.category='midterm' AND v.score=9.00")->fetchColumn(),
    'seed does not overwrite a user-edited demonstration grade');
