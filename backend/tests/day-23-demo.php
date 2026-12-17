<?php
declare(strict_types=1);

require __DIR__ . '/day-21-demo.php';
$protected = ['users','student_guardians','grade_values','grade_workflows','grade_workflow_snapshots','attendance_results','attendance_events','homeroom_tracking_records'];
$before = sizes($db, $protected);
$script = 'database/seeds/demo-documents-day23.php';
runSeed($script);
$tables = ['administrative_documents','administrative_document_versions','leave_form_versions','leave_requests','leave_request_events'];
$first = sizes($db, $tables);
ensure($first === [2,3,1,0,0], 'demo creates two documents, three versions, one template and no submissions');
runSeed($script);
ensure(sizes($db, $tables) === $first && sizes($db, $protected) === $before, 'rerun is idempotent and preserves previous domain counts');
$db->exec("UPDATE administrative_document_versions SET title='User edited draft',revision=revision+1 WHERE version=2 AND state='draft'");
$db->exec("UPDATE leave_form_versions SET title='User edited template' WHERE revision=1");
runSeed($script);
ensure((bool)$db->query("SELECT 1 FROM administrative_document_versions WHERE version=2 AND title='User edited draft' AND revision=2")->fetchColumn(), 'rerun preserves edited document');
ensure((bool)$db->query("SELECT 1 FROM leave_form_versions WHERE revision=1 AND title='User edited template'")->fetchColumn(), 'rerun preserves existing template');
ensure(sizes($db, $tables) === $first, 'rerun after edits does not duplicate');
