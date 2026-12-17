<?php
declare(strict_types=1);

require __DIR__ . '/day-20-demo.php';
$protected = ['users','student_guardians','grade_values','grade_comments','grade_workflows','grade_workflow_snapshots','grade_workflow_events','timetable_entries','attendance_results'];
$before = sizes($db, $protected);
$script = 'database/seeds/demo-homeroom-tracking-day21.php';
runSeed($script);
$tables = ['homeroom_tracking_records','homeroom_tracking_history'];
$first = sizes($db, $tables);
ensure($first === [3,3], 'three demo records and creation history');
runSeed($script);
ensure(sizes($db, $tables) === $first, 'rerun does not duplicate records or history');
ensure(sizes($db, $protected) === $before, 'previous demo records and accounts remain unchanged');
$db->exec("UPDATE homeroom_tracking_records SET title='Edited by user',version=version+1 WHERE request_key='day21-demo-note-hs001'");
runSeed($script);
ensure((bool)$db->query("SELECT 1 FROM homeroom_tracking_records WHERE request_key='day21-demo-note-hs001' AND title='Edited by user' AND version=2")->fetchColumn(), 'rerun preserves user edits');
ensure(sizes($db, $tables) === $first, 'rerun after edit does not duplicate audit history');
