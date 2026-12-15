<?php
declare(strict_types=1);
require __DIR__.'/day-08-10-guard.php';
try {$db=day0810Database(['thpt_day06_test']);} catch (Throwable) {exit(2);}
spl_autoload_register(static function ($class) {
    if (str_starts_with($class,'App\\')) {
        $file=dirname(__DIR__).'/src/'.str_replace('\\','/',substr($class,4)).'.php';
        if(is_file($file)) require_once $file;
    }
});
$in=json_decode(stream_get_contents(STDIN),true,16,JSON_THROW_ON_ERROR);
if (!preg_match('/^[a-f0-9]{12}$/D',$in['tag']??'')) exit(2);
$tag=$in['tag'];
function run(PDO $db,string $sql,array $args=[]): PDOStatement { $s=$db->prepare($sql);$s->execute($args);return $s; }
switch ($in['action']??'') {
case 'create':
    foreach (['ACADEMIC_AFFAIRS','MANAGEMENT','STUDENT'] as $role) {
        $username='d8-'.$tag.'-'.$role;
        run($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',[$username,password_hash($in['password'],PASSWORD_DEFAULT)]);
        $uid=$db->lastInsertId();
        run($db,'INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code=?',[$uid,$role]);
    }
    $custom='D8ROLE'.strtoupper($tag);
    run($db,'INSERT INTO roles(code,name) VALUES (?,?)',[$custom,'Day 8 fixture']);
    $roleId=$db->lastInsertId();
    run($db,"INSERT INTO role_permissions(role_id,permission_id) SELECT ?,id FROM permissions WHERE code='CATALOG_READ'",[$roleId]);
    run($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',['d8-'.$tag.'-CUSTOM',password_hash($in['password'],PASSWORD_DEFAULT)]);
    run($db,'INSERT INTO user_roles(user_id,role_id) VALUES(?,?)',[$db->lastInsertId(),$roleId]);
    run($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',['d8-'.$tag.'-PENDING',password_hash($in['password'],PASSWORD_DEFAULT)]);
    $pending=$db->lastInsertId();
    run($db,"INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='STUDENT'",[$pending]);
    run($db,'INSERT INTO user_security_settings(user_id,email,email_verified_at,email_otp_enabled) VALUES(?,?,NOW(),1)',[$pending,'d6-'.$tag.'@example.invalid']);
    break;
case 'revoke':
    run($db,"DELETE rp FROM role_permissions rp JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id WHERE r.code=? AND p.code='CATALOG_READ'",['D8ROLE'.strtoupper($tag)]);
    break;
case 'activate':
    $row=App\Modules\Catalog\Catalog::activate('academic-years',(int)$in['id']);
    if (!$row['is_current']) exit(3);
    break;
case 'add-class':
    run($db,'INSERT INTO classes(academic_year_id,code,name,grade,is_active) VALUES(?,?,?,?,1)',[(int)$in['year'],'D8-'.$tag,'D8 fixture',10]);
    break;
case 'cleanup':
    $prefix='D8-'.$tag;
    $years=run($db,'SELECT id FROM academic_years WHERE code LIKE ?',[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);
    $db->beginTransaction();
    try {
        foreach($years as $id) {
            run($db,'UPDATE academic_catalog_current SET semester_id=NULL,academic_year_id=NULL WHERE academic_year_id=?',[$id]);
            run($db,'DELETE FROM classes WHERE academic_year_id=? AND code=?',[$id,$prefix]);
            run($db,'DELETE sd FROM semester_details sd JOIN semesters s ON s.id=sd.semester_id WHERE s.academic_year_id=?',[$id]);
            run($db,'DELETE FROM semesters WHERE academic_year_id=?',[$id]);
            run($db,'DELETE FROM academic_year_details WHERE academic_year_id=?',[$id]);
            run($db,'DELETE FROM academic_years WHERE id=?',[$id]);
        }
        foreach(['subjects','rooms'] as $table) {
            $ids=run($db,"SELECT id FROM $table WHERE code LIKE ?",[$prefix.'%'])->fetchAll(PDO::FETCH_COLUMN);
            foreach($ids as $id) {
                $details=$table==='subjects'?'subject_details':'room_details';
                $fk=$table==='subjects'?'subject_id':'room_id';
                run($db,"DELETE FROM $details WHERE $fk=?",[$id]);
                run($db,"DELETE FROM $table WHERE id=?",[$id]);
            }
        }
        $uids=run($db,'SELECT id FROM users WHERE username LIKE ?', ['d8-'.$tag.'-%'])->fetchAll(PDO::FETCH_COLUMN);
        foreach($uids as $uid) {
            run($db,'DELETE FROM auth_otp_challenges WHERE user_id=?',[$uid]);
            run($db,'DELETE FROM user_security_settings WHERE user_id=?',[$uid]);
            run($db,'DELETE FROM user_roles WHERE user_id=?',[$uid]);
            run($db,'DELETE FROM users WHERE id=?',[$uid]);
            run($db,'DELETE FROM login_limits WHERE bucket_key=?',[hash('sha256','account:'.$uid)]);
        }
        run($db,'DELETE FROM roles WHERE code=?',['D8ROLE'.strtoupper($tag)]);
        $db->commit();
    } catch(Throwable $e) { if($db->inTransaction())$db->rollBack();exit(1); }
    break;
default: exit(2);
}
