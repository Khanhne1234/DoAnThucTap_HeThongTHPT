<?php
declare(strict_types=1);
namespace App\Modules\Profiles;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;

/** Internal tracking only: a recorded decision is not a signed or published decision. */
final class HomeroomTracking
{
    private const FIELDS = ['kind','status','event_date','title','content','follow_up','follow_up_date','follow_up_result','recognition_form','incident_reason','measure','decision_reference','decision_date'];
    private static function q(PDO $db,string $sql,array $args=[]): \PDOStatement { $s=$db->prepare($sql); $s->execute($args); return $s; }
    private static function permissions(PDO $db,array $user): array {
        return self::q($db,"SELECT DISTINCT p.code FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id JOIN user_roles ur ON ur.role_id=rp.role_id WHERE ur.user_id=? AND p.code IN ('STUDENTS_READ','STUDENTS_WRITE','STUDENTS_SCOPED')",[$user['id']])->fetchAll(PDO::FETCH_COLUMN);
    }
    private static function scope(PDO $db,array $user,int $class,?string $date=null): array {
        $p=self::permissions($db,$user); $global=in_array('STUDENTS_READ',$p,true); $write=in_array('STUDENTS_WRITE',$p,true);
        $homeroom=false;
        if (in_array('STUDENTS_SCOPED',$p,true)) {
            $sql="SELECT 1 FROM teachers t JOIN users u ON u.id=t.user_id AND u.is_active=1 JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id AND r.code='HOMEROOM_TEACHER' LEFT JOIN teacher_details td ON td.teacher_id=t.id JOIN homeroom_assignments h ON h.teacher_id=t.id JOIN classes c ON c.id=h.class_id JOIN academic_years y ON y.id=c.academic_year_id WHERE t.user_id=? AND t.is_active=1 AND COALESCE(td.status,'active')='active' AND c.id=? AND CURDATE() BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31') AND CURDATE() BETWEEN y.starts_on AND y.ends_on";
            $args=[$user['id'],$class]; if($date!==null){$sql.=" AND ? BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31')";$args[]=$date;}
            $homeroom=(bool)self::q($db,$sql,$args)->fetchColumn();
        }
        if(!$global&&!$homeroom) throw new HttpException(403,'FORBIDDEN');
        return ['can_write'=>$write||$homeroom,'can_decide'=>$write,'homeroom'=>$homeroom,'global'=>$global];
    }
    private static function enrolled(PDO $db,int $class,int $student,?string $date=null): void {
        $sql="SELECT 1 FROM class_enrollments e WHERE e.class_id=? AND e.student_id=? AND e.status<>'cancelled' AND e.starts_on<=CURDATE()"; $args=[$class,$student];
        if($date!==null){$sql.=" AND ? BETWEEN e.starts_on AND COALESCE(e.ends_on,'9999-12-31')"; $args[]=$date;}
        if(!self::q($db,$sql,$args)->fetchColumn()) throw new HttpException(404,'NOT_FOUND');
    }
    public static function classes(array $u): array {
        $db=Connection::open();$p=self::permissions($db,$u);$global=in_array('STUDENTS_READ',$p,true);
        if(!$global&&!in_array('STUDENTS_SCOPED',$p,true))throw new HttpException(403,'FORBIDDEN');
        $sql="SELECT DISTINCT c.id,c.code,c.name,c.academic_year_id,y.code AS year_name FROM classes c JOIN academic_years y ON y.id=c.academic_year_id"; $args=[];
        if(!$global){$sql.=" JOIN homeroom_assignments h ON h.class_id=c.id JOIN teachers t ON t.id=h.teacher_id JOIN users u ON u.id=t.user_id AND u.is_active=1 JOIN user_roles ur ON ur.user_id=u.id JOIN roles r ON r.id=ur.role_id AND r.code='HOMEROOM_TEACHER' LEFT JOIN teacher_details td ON td.teacher_id=t.id WHERE t.user_id=? AND t.is_active=1 AND COALESCE(td.status,'active')='active' AND CURDATE() BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31') AND CURDATE() BETWEEN y.starts_on AND y.ends_on"; $args[]=$u['id'];}
        $items=self::q($db,$sql.' ORDER BY y.starts_on DESC,c.code',$args)->fetchAll(PDO::FETCH_ASSOC); foreach($items as &$x){$x['id']=(int)$x['id'];$x['academic_year_id']=(int)$x['academic_year_id'];} return ['items'=>$items];
    }
    public static function students(array $u,int $class): array {
        $db=Connection::open();$scope=self::scope($db,$u,$class);
        $sql="SELECT DISTINCT s.id,s.code,s.full_name FROM class_enrollments e JOIN students s ON s.id=e.student_id WHERE e.class_id=? AND e.status<>'cancelled' AND e.starts_on<=CURDATE()"; $args=[$class];
        if(!$scope['global']){$sql.=" AND EXISTS(SELECT 1 FROM homeroom_assignments h JOIN teachers t ON t.id=h.teacher_id WHERE h.class_id=e.class_id AND t.user_id=? AND CURDATE() BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31') AND e.starts_on<=COALESCE(h.ends_on,'9999-12-31') AND COALESCE(e.ends_on,'9999-12-31')>=h.starts_on)";$args[]=$u['id'];}
        $rows=self::q($db,$sql.' ORDER BY s.full_name,s.id',$args)->fetchAll(PDO::FETCH_ASSOC);foreach($rows as &$x)$x['id']=(int)$x['id'];return ['items'=>$rows];
    }
    private static function cast(array $r): array { foreach(['id','class_id','student_id','version','created_by','updated_by'] as $k)if(isset($r[$k]))$r[$k]=(int)$r[$k]; unset($r['request_hash'],$r['request_key']);return $r; }
    private static function row(PDO $db,int $class,int $student,int $id,bool $lock=false): array {
        $row=self::q($db,'SELECT * FROM homeroom_tracking_records WHERE id=? AND class_id=? AND student_id=?'.($lock?' FOR UPDATE':''),[$id,$class,$student])->fetch(PDO::FETCH_ASSOC);
        if(!$row)throw new HttpException(404,'NOT_FOUND');return $row;
    }
    public static function listing(array $u,int $class,int $student): array {
        $db=Connection::open();$scope=self::scope($db,$u,$class);self::enrolled($db,$class,$student);
        $sql="SELECT r.* FROM homeroom_tracking_records r WHERE r.class_id=? AND r.student_id=? AND EXISTS(SELECT 1 FROM class_enrollments ce WHERE ce.class_id=r.class_id AND ce.student_id=r.student_id AND ce.status<>'cancelled' AND r.event_date BETWEEN ce.starts_on AND COALESCE(ce.ends_on,'9999-12-31'))";$args=[$class,$student];
        if(!$scope['global']){$sql.=" AND EXISTS(SELECT 1 FROM homeroom_assignments h JOIN teachers t ON t.id=h.teacher_id WHERE t.user_id=? AND h.class_id=r.class_id AND CURDATE() BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31') AND r.event_date BETWEEN h.starts_on AND COALESCE(h.ends_on,'9999-12-31'))";$args[]=$u['id'];}
        $rows=self::q($db,$sql.' ORDER BY r.event_date DESC,r.id DESC',$args)->fetchAll(PDO::FETCH_ASSOC);
        return ['items'=>array_map([self::class,'cast'],$rows),'can_write'=>$scope['can_write'],'can_decide'=>$scope['can_decide']];
    }
    public static function detail(array $u,int $class,int $student,int $id): array {
        $db=Connection::open();$row=self::row($db,$class,$student,$id);$scope=self::scope($db,$u,$class,$row['event_date']);self::enrolled($db,$class,$student,$row['event_date']);
        $history=self::q($db,"SELECT h.id,h.action,h.version,h.before_json,h.after_json,h.recorded_at,u.username AS actor FROM homeroom_tracking_history h JOIN users u ON u.id=h.actor_user_id WHERE h.record_id=? ORDER BY h.id DESC",[$id])->fetchAll(PDO::FETCH_ASSOC);
        foreach($history as &$event){$event['id']=(int)$event['id'];$event['version']=(int)$event['version'];$event['before']=$event['before_json']===null?null:json_decode($event['before_json'],true);$event['after']=json_decode($event['after_json'],true);unset($event['before_json'],$event['after_json']);}
        return ['item'=>self::cast($row),'history'=>$history,'can_write'=>$scope['can_write'],'can_decide'=>$scope['can_decide']];
    }
    private static function date(mixed $v,bool $required=false): ?string {
        if($v===null||$v===''){if($required)throw new HttpException(422,'VALIDATION_ERROR');return null;}
        if(!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v))throw new HttpException(422,'VALIDATION_ERROR');$d=\DateTimeImmutable::createFromFormat('!Y-m-d',$v);if(!$d||$d->format('Y-m-d')!==$v)throw new HttpException(422,'VALIDATION_ERROR');return $v;
    }
    private static function clean(array $input): array {
        if(array_diff(array_keys($input),array_merge(self::FIELDS,['request_key','version'])))throw new HttpException(422,'VALIDATION_ERROR');
        $out=[];foreach(self::FIELDS as $f){$v=$input[$f]??null;if(in_array($f,['event_date','follow_up_date','decision_date'],true)){$out[$f]=self::date($v,$f==='event_date');continue;}if($v!==null&&!is_string($v))throw new HttpException(422,'VALIDATION_ERROR');$v=trim($v??'');$max=in_array($f,['title'],true)?200:(in_array($f,['recognition_form','measure','decision_reference'],true)?500:4000);if(!preg_match('//u',$v)||(function_exists('mb_strlen')?mb_strlen($v,'UTF-8'):strlen($v))>$max)throw new HttpException(422,'VALIDATION_ERROR');$out[$f]=$v===''?null:$v;}
        if(!in_array($out['kind'],['note','reward','discipline'],true)||!in_array($out['status'],['internal','proposal','decision'],true)||!$out['title']||!$out['content'])throw new HttpException(422,'VALIDATION_ERROR');
        if($out['event_date']>(new \DateTimeImmutable('now',new \DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d'))throw new HttpException(422,'VALIDATION_ERROR');
        if($out['kind']==='note'&&$out['status']==='decision')throw new HttpException(422,'VALIDATION_ERROR');
        if($out['status']==='decision'&&(!$out['decision_reference']||!$out['decision_date']))throw new HttpException(422,'DECISION_REFERENCE_REQUIRED');
        if($out['status']==='decision'&&$out['kind']==='reward'&&!$out['recognition_form'])throw new HttpException(422,'DECISION_DETAILS_REQUIRED');
        if($out['status']==='decision'&&$out['kind']==='discipline'&&(!$out['incident_reason']||!$out['measure']))throw new HttpException(422,'DECISION_DETAILS_REQUIRED');
        return $out;
    }
    private static function audit(PDO $db,int $id,int $actor,string $action,int $version,?array $before,array $after): void {
        self::q($db,'INSERT INTO homeroom_tracking_history(record_id,actor_user_id,action,version,before_json,after_json) VALUES(?,?,?,?,?,?)',[$id,$actor,$action,$version,$before===null?null:json_encode(self::cast($before),JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),json_encode(self::cast($after),JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)]);
    }
    public static function save(array $u,int $class,int $student,array $input,?int $id=null): array {
        $data=self::clean($input);$db=Connection::open();$db->beginTransaction();
        try {
            self::q($db,'SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE');
            $scope=self::scope($db,$u,$class,$data['event_date']);if(!$scope['can_write']||($data['status']==='decision'&&!$scope['can_decide']))throw new HttpException(403,'FORBIDDEN');self::enrolled($db,$class,$student,$data['event_date']);
            if($id===null){
                $key=$input['request_key']??null;if(!is_string($key)||!preg_match('/^[A-Za-z0-9_-]{8,80}$/D',$key))throw new HttpException(422,'VALIDATION_ERROR');
                $hash=hash('sha256',json_encode([$class,$student,$data],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR));
                $old=self::q($db,'SELECT * FROM homeroom_tracking_records WHERE created_by=? AND request_key=? FOR UPDATE',[$u['id'],$key])->fetch(PDO::FETCH_ASSOC);
                if($old){if(!hash_equals($old['request_hash'],$hash))throw new HttpException(409,'DUPLICATE_REQUEST');$db->commit();return ['item'=>self::cast($old),'replayed'=>true];}
                $fields=implode(',',self::FIELDS);$marks=implode(',',array_fill(0,count(self::FIELDS),'?'));
                self::q($db,"INSERT INTO homeroom_tracking_records(class_id,student_id,$fields,request_key,request_hash,created_by,updated_by) VALUES(?,?,{$marks},?,?,?,?)",array_merge([$class,$student],array_values($data),[$key,$hash,$u['id'],$u['id']]));
                $id=(int)$db->lastInsertId();$new=self::row($db,$class,$student,$id);self::audit($db,$id,(int)$u['id'],'create',1,null,$new);
            }else{
                $old=self::row($db,$class,$student,$id,true);self::scope($db,$u,$class,$old['event_date']);self::enrolled($db,$class,$student,$old['event_date']);
                if($old['status']==='decision'&&!$scope['can_decide'])throw new HttpException(403,'FORBIDDEN');
                $version=filter_var($input['version']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);if($version===false||$version===null)throw new HttpException(422,'VALIDATION_ERROR');if((int)$old['version']!==$version)throw new HttpException(409,'VERSION_CONFLICT');
                $sets=implode(',',array_map(static fn($f)=>$f.'=?',self::FIELDS));self::q($db,"UPDATE homeroom_tracking_records SET $sets,version=version+1,updated_by=? WHERE id=?",array_merge(array_values($data),[$u['id'],$id]));
                $new=self::row($db,$class,$student,$id);self::audit($db,$id,(int)$u['id'],'update',$version+1,$old,$new);
            }
            $db->commit();return ['item'=>self::cast($new),'replayed'=>false];
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
}
