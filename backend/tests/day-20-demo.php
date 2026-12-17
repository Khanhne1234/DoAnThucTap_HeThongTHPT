<?php
declare(strict_types=1);

require __DIR__ . '/day-19-demo.php';
$protected = ['users','user_roles','student_guardians','grade_comments','grade_comment_history','timetable_entries','attendance_results'];
$before = sizes($db, $protected);
$script = 'database/seeds/demo-learning-results-day20.php';
runSeed($script);
$tables = ['classes','class_enrollments','teaching_assignments','grade_books','grade_values','grade_qualitative_values',
    'grade_workflows','grade_workflow_snapshots','grade_workflow_events','student_guardians'];
$first = sizes($db, $tables);
ensure((bool) $db->query("SELECT 1 FROM grade_workflows w JOIN classes c ON c.id=w.class_id
    WHERE c.code='D20-FAMILY' AND w.status='published' AND w.published_snapshot_id IS NOT NULL")->fetchColumn(),
    'historical family class published through workflow');
ensure((int) $db->query("SELECT COUNT(*) FROM grade_workflow_events e JOIN grade_workflows w ON w.id=e.workflow_id
    JOIN classes c ON c.id=w.class_id WHERE c.code='D20-FAMILY' AND e.action='publish'")->fetchColumn() === 1,
    'only one publish event');
runSeed($script);
ensure(sizes($db, $tables) === $first, 'family demo rerun preserves relationships, results and workflow history');
ensure(sizes($db, $protected) === $before && $before[0] === 11, 'eleven demo accounts and previous relationships and records preserved');
ensure((bool) $db->query("SELECT 1 FROM grade_workflows w JOIN classes c ON c.id=w.class_id
    WHERE c.code='D19-READY' AND w.status='returned' AND w.version=2")->fetchColumn(),
    'family seed never resets the existing day 19 example');
