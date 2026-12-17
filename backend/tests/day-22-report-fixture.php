<?php
declare(strict_types=1);
require __DIR__.'/day-08-10-guard.php';
$db=day0810Database();$i=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);$f=$i['fixture'];
function q(PDO $db,string $sql,array $args=[]): PDOStatement {$s=$db->prepare($sql);$s->execute($args);return $s;}
$actor=(int)q($db,'SELECT user_id FROM teachers WHERE id=?',[$f['teachers']['HOMEROOM_TEACHER']])->fetchColumn();
if($i['action']==='prepare'){
    q($db,"INSERT INTO classes(academic_year_id,code,name,grade,is_active) VALUES(?,?,?,10,1)",[$f['year'],'D22-C-'.bin2hex(random_bytes(5)),'Unstarted class']);
    q($db,"INSERT INTO class_enrollments(student_id,class_id,starts_on,status) VALUES(?,?,?,'active')",[$f['unassigned'][1],$f['classes']['B'],$i['past']]);
    q($db,"INSERT INTO grade_workflows(class_id,semester_id,status,version) VALUES(?,?,'published',4)",[$f['classes']['A'],$f['semester']]);$w=(int)$db->lastInsertId();
    $payload=['scope'=>['class_id'=>$f['classes']['A'],'academic_year_id'=>$f['year'],'semester_id'=>$f['semester']],
        'preflight'=>['students'=>[['student_id'=>$f['student'],'learning'=>['status'=>'complete','level'=>'pass']],['student_id'=>$f['unassigned'][0],'learning'=>['status'=>'complete','level'=>'good']]]]];
    $raw=json_encode($payload,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    q($db,'INSERT INTO grade_workflow_snapshots(workflow_id,revision,payload,payload_hash,submitted_by) VALUES(?,2,?,?,?)',[$w,$raw,hash('sha256',$raw),$actor]);$sid=(int)$db->lastInsertId();
    q($db,'UPDATE grade_workflows SET published_snapshot_id=? WHERE id=?',[$sid,$w]);
    q($db,"INSERT INTO grade_workflow_events(workflow_id,snapshot_id,actor_user_id,action,from_status,to_status,version) VALUES(?,?,?,'publish','approved','published',4)",[$w,$sid,$actor]);
    q($db,"INSERT INTO grade_workflows(class_id,semester_id,status,version) VALUES(?,?,'pending',2)",[$f['classes']['B'],$f['semester']]);
    q($db,"INSERT INTO lesson_periods(code,name,display_order,session,start_time,end_time) VALUES(?,'Sample',1,'morning','07:00','07:45')",['D22-'.bin2hex(random_bytes(5))]);$period=(int)$db->lastInsertId();
    $entries=[];foreach(['published','published','cancelled'] as $index=>$state){q($db,'INSERT INTO timetable_entries(assignment_id,lesson_date,period_id,start_time,end_time,room_id,status,created_by) VALUES(?,?,?,?,?,?,?,?)',[$f['assignment'],$i['past'],$period,'07:00','07:45',$f['rooms']['A'],$state,$actor]);$entries[]=(int)$db->lastInsertId();}
    foreach([$entries[0],$entries[2]] as $entry)q($db,'INSERT INTO attendance_registers(entry_id,revision) VALUES(?,1)',[$entry]);
    foreach([[$entries[0],$f['student'],'present'],[$entries[0],$f['unassigned'][0],'unexcused_absence'],[$entries[2],$f['student'],'unexcused_absence']] as [$entry,$student,$status])q($db,'INSERT INTO attendance_results(entry_id,student_id,status) VALUES(?,?,?)',[$entry,$student,$status]);
    foreach([['discipline','decision'],['reward','proposal'],['note','internal']] as $index=>[$kind,$status])q($db,'INSERT INTO homeroom_tracking_records(class_id,student_id,kind,status,event_date,title,content,decision_date,request_key,request_hash,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',[$f['classes']['A'],$f['student'],$kind,$status,$i['past'],'private tracking text','private detail',$status==='decision'?$i['past']:null,'test-day22-'.($index+1),str_repeat('a',64),$actor,$actor]);
    echo '{}';
}elseif($i['action']==='pending_new_version'){
    q($db,"UPDATE grade_workflows SET status='pending',version=version+1 WHERE class_id=? AND semester_id=?",[$f['classes']['A'],$f['semester']]);echo '{}';
}elseif($i['action']==='invalid_hash'){
    q($db,"UPDATE grade_workflow_snapshots s JOIN grade_workflows w ON w.published_snapshot_id=s.id SET s.payload_hash=? WHERE w.class_id=? AND w.semester_id=?",[str_repeat('0',64),$f['classes']['A'],$f['semester']]);echo '{}';
}elseif($i['action']==='repair_hash'){
    q($db,"UPDATE grade_workflow_snapshots s JOIN grade_workflows w ON w.published_snapshot_id=s.id SET s.payload_hash=SHA2(s.payload,256) WHERE w.class_id=? AND w.semester_id=?",[$f['classes']['A'],$f['semester']]);echo '{}';
}elseif($i['action']==='remove_publish_event'){
    q($db,"DELETE e FROM grade_workflow_events e JOIN grade_workflows w ON w.id=e.workflow_id WHERE w.class_id=? AND w.semester_id=? AND e.action='publish'",[$f['classes']['A'],$f['semester']]);echo '{}';
}elseif($i['action']==='revoke_permission'){
    q($db,"DELETE rp FROM role_permissions rp JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id WHERE r.code='MANAGEMENT' AND p.code='STUDENTS_READ'");echo '{}';
}else exit(2);
