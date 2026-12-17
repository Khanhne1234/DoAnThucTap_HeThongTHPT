<?php
declare(strict_types=1);
require __DIR__.'/day-08-10-guard.php';
$db=day0810Database();$input=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);$f=$input['fixture'];
if($input['action']==='change_enrollment'){
    $db->prepare('UPDATE class_enrollments SET ends_on=? WHERE class_id=? AND student_id=?')->execute([$input['date'],$f['classes']['A'],$f['student']]);
}elseif($input['action']==='dual_role'){
    $db->prepare("INSERT IGNORE INTO user_roles(user_id,role_id) SELECT t.user_id,r.id FROM teachers t JOIN roles r ON r.code='HOMEROOM_TEACHER' WHERE t.id=?")->execute([$f['teachers']['SUBJECT_TEACHER']]);
    $db->prepare('INSERT INTO homeroom_assignments(teacher_id,class_id,starts_on) VALUES(?,?,?)')->execute([$f['teachers']['SUBJECT_TEACHER'],$f['classes']['B'],$input['date']]);
}else{exit(2);}echo '{}';
