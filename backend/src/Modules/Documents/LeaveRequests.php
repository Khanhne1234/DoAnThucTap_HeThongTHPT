<?php
declare(strict_types=1);
namespace App\Modules\Documents;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;

/** Leave requests are submissions and receipts, not approvals or attendance changes. */
final class LeaveRequests
{
    private static function q(PDO $db,string $sql,array $args=[]): \PDOStatement { $q=$db->prepare($sql);$q->execute($args);return $q; }
    private static function hasRole(array $u,string $role): bool {return in_array($role,array_column($u['roles'],'code'),true);}
    private static function academic(PDO $db,array $u): bool {
        return self::hasRole($u,'ACADEMIC_AFFAIRS') && (bool)self::q($db,"SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.user_id=? AND p.code='STUDENTS_WRITE'",[$u['id']])->fetchColumn();
    }
    private static function family(array $u): bool {return self::hasRole($u,'STUDENT')||self::hasRole($u,'GUARDIAN');}
    private static function requireAudience(PDO $db,array $u): void {if(!self::family($u)&&!self::academic($db,$u))throw new HttpException(403,'FORBIDDEN');}
    private static function linked(PDO $db,array $u): array {
        if(!self::family($u))throw new HttpException(403,'FORBIDDEN');
        $out=[];
        if(self::hasRole($u,'STUDENT')) {
            $rows=self::q($db,'SELECT id,code,full_name FROM students WHERE user_id=?',[$u['id']])->fetchAll(PDO::FETCH_ASSOC);
            foreach($rows as $r)$out[(int)$r['id']]=$r;
        }
        if(self::hasRole($u,'GUARDIAN')) {
            $today=(new \DateTimeImmutable('now',new \DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');
            $rows=self::q($db,"SELECT s.id,s.code,s.full_name FROM students s JOIN student_guardians sg ON sg.student_id=s.id JOIN guardians g ON g.id=sg.guardian_id LEFT JOIN guardian_details gd ON gd.guardian_id=g.id WHERE g.user_id=? AND g.is_active=1 AND COALESCE(gd.status,'active')='active' AND sg.is_active=1 AND sg.starts_on<=? AND (sg.ends_on IS NULL OR sg.ends_on>=?)",[$u['id'],$today,$today])->fetchAll(PDO::FETCH_ASSOC);
            foreach($rows as $r)$out[(int)$r['id']]=$r;
        }
        $items=array_values($out);foreach($items as &$r)$r['id']=(int)$r['id'];unset($r);
        usort($items,static fn($a,$b)=>strcmp($a['full_name'],$b['full_name'])?:($a['id']<=>$b['id']));return $items;
    }
    private static function student(PDO $db,array $u,int $id): array {foreach(self::linked($db,$u) as $r)if($r['id']===$id)return $r;throw new HttpException(404,'NOT_FOUND');}
    private static function id(mixed $v,string $field): int {
        if((!is_int($v)&&!is_string($v))||!preg_match('/^[1-9][0-9]{0,17}$/D',(string)$v))throw new HttpException(422,'VALIDATION_ERROR',['fields'=>[$field=>'required']]);
        return (int)$v;
    }
    private static function value(mixed $v,int $max): ?string {
        if(!is_string($v)||!preg_match('//u',$v))return null;$v=trim($v);if($v===''||(function_exists('mb_strlen')?mb_strlen($v,'UTF-8'):strlen($v))>$max)return null;return $v;
    }
    private static function date(mixed $v): ?string {
        if(!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v))return null;$d=\DateTimeImmutable::createFromFormat('!Y-m-d',$v);return $d&&$d->format('Y-m-d')===$v?$v:null;
    }
    private static function current(PDO $db): ?array {
        $r=self::q($db,'SELECT id,revision,title,instructions,created_at FROM leave_form_versions ORDER BY revision DESC LIMIT 1')->fetch(PDO::FETCH_ASSOC);
        if(!$r)return null;$r['id']=(int)$r['id'];$r['revision']=(int)$r['revision'];return $r;
    }
    public static function template(array $u): array {$db=Connection::open();self::requireAudience($db,$u);return ['item'=>self::current($db)];}
    public static function saveTemplate(array $u,array $input): array {
        $db=Connection::open();if(!self::academic($db,$u))throw new HttpException(403,'FORBIDDEN');
        if(array_diff(array_keys($input),['version_id','title','instructions']))throw new HttpException(422,'VALIDATION_ERROR');
        $title=self::value($input['title']??null,200);$instructions=self::value($input['instructions']??null,4000);$fields=[];
        if(!$title)$fields['title']='required';if(!$instructions)$fields['instructions']='required';if($fields)throw new HttpException(422,'VALIDATION_ERROR',['fields'=>$fields]);
        $version=isset($input['version_id'])&&$input['version_id']!==null?self::id($input['version_id'],'version_id'):null;
        $db->beginTransaction();try{
            self::q($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE');$old=self::current($db);
            if(($old['id']??null)!==$version)throw new HttpException(409,'FORM_VERSION_CONFLICT',['current'=>$old]);
            if($old&&$old['title']===$title&&$old['instructions']===$instructions){$db->commit();return ['item'=>$old];}
            self::q($db,'INSERT INTO leave_form_versions(revision,title,instructions,created_by) VALUES(?,?,?,?)',[($old['revision']??0)+1,$title,$instructions,$u['id']]);
            $new=self::current($db);$db->commit();return ['item'=>$new];
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
    public static function students(array $u): array {return ['items'=>self::linked(Connection::open(),$u)];}
    private static function visible(array $r): array {
        foreach(['id','student_id','form_version_id'] as $k)$r[$k]=(int)$r[$k];
        $r['form']=json_decode($r['form_snapshot'],true);unset($r['form_snapshot']);return $r;
    }
    private static function columns(): string {return 'id,code,student_id,student_name,student_code,form_version_id,form_snapshot,starts_on,ends_on,reason,status,submitted_at,received_at';}
    public static function listing(array $u,array $filter): array {
        if(array_diff(array_keys($filter),['student_id','search']))throw new HttpException(422,'VALIDATION_ERROR');
        $db=Connection::open();$academic=self::academic($db,$u);if(!$academic&&!self::family($u))throw new HttpException(403,'FORBIDDEN');$params=[];$where=[];
        if(!$academic){$id=self::id($filter['student_id']??null,'student_id');self::student($db,$u,$id);$where[]='student_id=?';$params[]=$id;$where[]='submitted_by=?';$params[]=$u['id'];}
        elseif(isset($filter['student_id'])){$where[]='student_id=?';$params[]=self::id($filter['student_id'],'student_id');}
        if(isset($filter['search'])){if(!is_string($filter['search'])||strlen($filter['search'])>100)throw new HttpException(422,'VALIDATION_ERROR');$where[]='code=?';$params[]=trim($filter['search']);}
        $rows=self::q($db,'SELECT '.self::columns().' FROM leave_requests'.($where?' WHERE '.implode(' AND ',$where):'').' ORDER BY id DESC LIMIT 500',$params)->fetchAll(PDO::FETCH_ASSOC);
        return ['items'=>array_map([self::class,'visible'],$rows)];
    }
    public static function detail(array $u,int $id,array $filter): array {
        if(array_diff(array_keys($filter),['student_id']))throw new HttpException(422,'VALIDATION_ERROR');
        $db=Connection::open();$academic=self::academic($db,$u);if(!$academic&&!self::family($u))throw new HttpException(403,'FORBIDDEN');
        if(!$academic){$sid=self::id($filter['student_id']??null,'student_id');self::student($db,$u,$sid);}
        $r=self::q($db,'SELECT '.self::columns().',submitted_by FROM leave_requests WHERE id=?',[$id])->fetch(PDO::FETCH_ASSOC);if(!$r)throw new HttpException(404,'NOT_FOUND');
        if(!$academic&&($sid!==(int)$r['student_id']||(int)$r['submitted_by']!==(int)$u['id']))throw new HttpException(404,'NOT_FOUND');
        unset($r['submitted_by']);return ['item'=>self::visible($r)];
    }
    public static function submit(array $u,array $input): array {
        if(!self::family($u))throw new HttpException(403,'FORBIDDEN');
        if(array_diff(array_keys($input),['student_id','template_version_id','starts_on','ends_on','reason','request_key']))throw new HttpException(422,'VALIDATION_ERROR');
        $sid=self::id($input['student_id']??null,'student_id');$version=self::id($input['template_version_id']??null,'template_version_id');
        $start=self::date($input['starts_on']??null);$end=self::date($input['ends_on']??null);$reason=self::value($input['reason']??null,4000);$key=$input['request_key']??null;$fields=[];
        if(!$start)$fields['starts_on']='required';if(!$end)$fields['ends_on']='required';if($start&&$end&&$end<$start)$fields['ends_on']='before_start';if(!$reason)$fields['reason']='required';
        if(!is_string($key)||!preg_match('/^[A-Za-z0-9_-]{8,80}$/D',$key))$fields['request_key']='required';if($fields)throw new HttpException(422,'VALIDATION_ERROR',['fields'=>$fields]);
        $db=Connection::open();$db->beginTransaction();try{
            self::q($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE');$student=self::student($db,$u,$sid);
            $hash=hash('sha256',json_encode([$sid,$version,$start,$end,$reason],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR));
            $old=self::q($db,'SELECT '.self::columns().',request_hash FROM leave_requests WHERE submitted_by=? AND request_key=? FOR UPDATE',[$u['id'],$key])->fetch(PDO::FETCH_ASSOC);
            if($old){if(!hash_equals($old['request_hash'],$hash))throw new HttpException(409,'DUPLICATE_REQUEST');unset($old['request_hash']);$db->commit();return ['item'=>self::visible($old),'replayed'=>true];}
            $form=self::current($db);if(!$form||$form['id']!==$version)throw new HttpException(409,'FORM_VERSION_CONFLICT',['current'=>$form]);
            self::q($db,'INSERT INTO leave_requests(student_id,submitted_by,form_version_id,form_snapshot,student_name,student_code,starts_on,ends_on,reason,request_key,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[$sid,$u['id'],$version,json_encode($form,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$student['full_name'],$student['code'],$start,$end,$reason,$key,$hash]);
            $id=(int)$db->lastInsertId();$code='LN-'.str_pad((string)$id,8,'0',STR_PAD_LEFT);self::q($db,'UPDATE leave_requests SET code=? WHERE id=?',[$code,$id]);
            self::q($db,"INSERT INTO leave_request_events(request_id,actor_user_id,action) VALUES(?,?,'submit')",[$id,$u['id']]);
            $r=self::q($db,'SELECT '.self::columns().' FROM leave_requests WHERE id=?',[$id])->fetch(PDO::FETCH_ASSOC);$db->commit();return ['item'=>self::visible($r),'replayed'=>false];
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
    public static function receive(array $u,int $id): array {
        $db=Connection::open();if(!self::academic($db,$u))throw new HttpException(403,'FORBIDDEN');$db->beginTransaction();try{
            self::q($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE');$r=self::q($db,'SELECT '.self::columns().' FROM leave_requests WHERE id=? FOR UPDATE',[$id])->fetch(PDO::FETCH_ASSOC);if(!$r)throw new HttpException(404,'NOT_FOUND');
            if($r['status']==='received'){$db->commit();return ['item'=>self::visible($r),'replayed'=>true];}
            self::q($db,"UPDATE leave_requests SET status='received',received_by=?,received_at=NOW() WHERE id=?",[$u['id'],$id]);
            self::q($db,"INSERT INTO leave_request_events(request_id,actor_user_id,action) VALUES(?,?,'receive')",[$id,$u['id']]);
            $r=self::q($db,'SELECT '.self::columns().' FROM leave_requests WHERE id=?',[$id])->fetch(PDO::FETCH_ASSOC);$db->commit();return ['item'=>self::visible($r),'replayed'=>false];
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
}
