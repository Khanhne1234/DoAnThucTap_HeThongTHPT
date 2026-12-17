<?php
declare(strict_types=1);
require __DIR__.'/day-08-10-guard.php';
$db=day0810Database();$input=json_decode(stream_get_contents(STDIN),true,12,JSON_THROW_ON_ERROR);
$f=$input['fixture'];
if($input['action']==='link'){
    $q=$db->prepare('UPDATE student_guardians SET is_active=? WHERE student_id=? AND guardian_id=?');$q->execute([$input['active'],$input['student'],$f['guardian']]);echo '{}';
}elseif($input['action']==='counts'){
    $s=$db->query("SELECT (SELECT COUNT(*) FROM leave_requests) requests,(SELECT COUNT(*) FROM leave_request_events) events,(SELECT COUNT(*) FROM attendance_results) attendance,(SELECT COALESCE(BIT_XOR(CRC32(CONCAT_WS('|',entry_id,student_id,status))),0) FROM attendance_results) attendance_hash");
    echo json_encode($s->fetch(PDO::FETCH_ASSOC),JSON_THROW_ON_ERROR);
}else exit(2);
