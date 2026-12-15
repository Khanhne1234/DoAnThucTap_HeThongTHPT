<?php
declare(strict_types=1);
namespace App\Modules\Teachers;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;
use PDOException;

final class Teachers
{
    private const DETAILS = ['date_of_birth','gender','avatar_url','address','main_subject_id','department','qualification','training_school','training_major','degree','certificates','started_on','experience_years','achievements','professional_notes','position','status'];
    private const FIELDS = ['code','full_name','email','phone','account_username','date_of_birth','gender','avatar_url','address','main_subject_id','department','qualification','training_school','training_major','degree','certificates','started_on','experience_years','achievements','professional_notes','position','status'];

    public static function permissions(array $user): array
    {
        $s=Connection::open()->prepare("SELECT DISTINCT p.code FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id JOIN user_roles ur ON ur.role_id=rp.role_id WHERE ur.user_id=? AND p.code IN ('TEACHERS_READ','TEACHERS_WRITE','TEACHERS_SELF') ORDER BY p.code");
        $s->execute([$user['id']]); return $s->fetchAll(PDO::FETCH_COLUMN);
    }
    public static function requirePermission(array $user,string $permission): void
    {
        if (!in_array($permission,self::permissions($user),true)) throw new HttpException(403,'FORBIDDEN');
    }
    private static function select(): string
    {
        return "SELECT t.id,t.code,t.user_id,t.full_name,t.email,t.phone,t.is_active,t.created_at,t.updated_at,
            d.date_of_birth,d.gender,d.avatar_url,d.address,d.main_subject_id,s.name AS main_subject_name,
            d.department,d.qualification,d.training_school,d.training_major,d.degree,d.certificates,d.started_on,
            d.experience_years,d.achievements,d.professional_notes,d.position,COALESCE(d.status,IF(t.is_active=1,'active','inactive')) AS status,
            u.username AS account_username,
            (SELECT GROUP_CONCAT(r.code ORDER BY r.code SEPARATOR ',') FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=t.user_id AND r.code IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER')) AS role_codes
            FROM teachers t LEFT JOIN teacher_details d ON d.teacher_id=t.id LEFT JOIN subjects s ON s.id=d.main_subject_id LEFT JOIN users u ON u.id=t.user_id";
    }
    private static function clean(array $row): array
    {
        foreach (['id','user_id','main_subject_id','experience_years'] as $key) if ($row[$key]!==null) $row[$key]=(int)$row[$key];
        $row['is_active']=(bool)$row['is_active'];
        $row['roles']=$row['role_codes'] ? explode(',',$row['role_codes']) : [];
        unset($row['role_codes']); return $row;
    }
    public static function get(int $id,?PDO $pdo=null): array
    {
        $s=($pdo??Connection::open())->prepare('SELECT q.* FROM ('.self::select().') q WHERE q.id=?');$s->execute([$id]);
        $row=$s->fetch(PDO::FETCH_ASSOC); if (!$row) throw new HttpException(404,'NOT_FOUND');return self::clean($row);
    }
    public static function own(array $user): array
    {
        self::requirePermission($user,'TEACHERS_SELF');
        $s=Connection::open()->prepare('SELECT id FROM teachers WHERE user_id=?');$s->execute([$user['id']]);$id=$s->fetchColumn();
        if (!$id) throw new HttpException(404,'NOT_FOUND');return self::get((int)$id);
    }
    private static function positive(mixed $value,int $default,int $max): int
    {
        if ($value===null) return $default;$n=filter_var($value,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>$max]]);
        if ($n===false) throw new HttpException(400,'INVALID_FILTER');return $n;
    }
    public static function listing(array $input): array
    {
        if (array_diff(array_keys($input),['search','status','subject_id','department','sort','direction','page','per_page'])) throw new HttpException(400,'INVALID_FILTER');
        foreach ($input as $value) if (!is_string($value)||strlen($value)>200) throw new HttpException(400,'INVALID_FILTER');
        $page=self::positive($input['page']??null,1,100000);$per=self::positive($input['per_page']??null,20,100);
        $sort=$input['sort']??'id';$direction=strtolower($input['direction']??'asc');
        if (!in_array($sort,['id','code','full_name','main_subject_name','qualification','email','status','department'],true)||!in_array($direction,['asc','desc'],true)) throw new HttpException(400,'INVALID_FILTER');
        $conditions=[];$values=[];
        if (trim($input['search']??'')!=='') { $conditions[]='(q.code LIKE ? OR q.full_name LIKE ?)';$values[]='%'.trim($input['search']).'%';$values[]=end($values); }
        if (($input['status']??'')!=='') {if(!in_array($input['status'],['active','on_leave','inactive'],true)) throw new HttpException(400,'INVALID_FILTER');$conditions[]='q.status=?';$values[]=$input['status'];}
        if (($input['subject_id']??'')!=='') {$conditions[]='q.main_subject_id=?';$values[]=self::positive($input['subject_id'],1,PHP_INT_MAX);}
        if (trim($input['department']??'')!=='') {$conditions[]='q.department=?';$values[]=trim($input['department']);}
        $where=$conditions?' WHERE '.implode(' AND ',$conditions):'';$from=' FROM ('.self::select().') q'.$where;$pdo=Connection::open();
        $s=$pdo->prepare("SELECT COUNT(*) total,COALESCE(SUM(q.status='active'),0) active,COALESCE(SUM(q.status='on_leave'),0) on_leave,COALESCE(SUM(q.status='inactive'),0) inactive".$from);$s->execute($values);$summary=array_map('intval',$s->fetch(PDO::FETCH_ASSOC));
        $s=$pdo->prepare('SELECT q.id,q.code,q.full_name,q.avatar_url,q.main_subject_id,q.main_subject_name,q.qualification,q.email,q.status'.$from.' ORDER BY q.'.$sort.' '.strtoupper($direction).',q.id ASC LIMIT ? OFFSET ?');
        foreach($values as $i=>$v) $s->bindValue($i+1,$v,is_int($v)?PDO::PARAM_INT:PDO::PARAM_STR);
        $s->bindValue(count($values)+1,$per,PDO::PARAM_INT);$s->bindValue(count($values)+2,($page-1)*$per,PDO::PARAM_INT);$s->execute();
        $items=$s->fetchAll(PDO::FETCH_ASSOC);foreach($items as &$item) {$item['id']=(int)$item['id'];if($item['main_subject_id']!==null)$item['main_subject_id']=(int)$item['main_subject_id'];}unset($item);
        return ['items'=>$items,'pagination'=>['page'=>$page,'per_page'=>$per,'total'=>$summary['total'],'total_pages'=>(int)ceil($summary['total']/$per)],'summary'=>$summary];
    }
    public static function statistics(): array
    {
        return self::listing(['page'=>'1','per_page'=>'1'])['summary'];
    }
    private static function valueText(mixed $v,int $length): ?string
    {
        if ($v===null || $v==='') return null;if (!is_string($v)||!preg_match('//u',$v)) throw new HttpException(422,'VALIDATION_ERROR');
        $v=trim(preg_replace('/\s+/u',' ',$v));if ($v==='') return null;
        if ((function_exists('mb_strlen')?mb_strlen($v,'UTF-8'):strlen($v))>$length) throw new HttpException(422,'VALIDATION_ERROR');return $v;
    }
    private static function date(mixed $value): ?string
    {
        if ($value===null||$value==='') return null;if(!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$value)) throw new HttpException(422,'VALIDATION_ERROR');
        $d=\DateTimeImmutable::createFromFormat('!Y-m-d',$value);if(!$d||$d->format('Y-m-d')!==$value||$value>date('Y-m-d')) throw new HttpException(422,'VALIDATION_ERROR');return $value;
    }
    private static function normalized(array $input,?array $old): array
    {
        if (array_diff(array_keys($input),self::FIELDS)) throw new HttpException(400,'VALIDATION_ERROR');
        $v=[];$limits=['code'=>30,'full_name'=>150,'email'=>254,'phone'=>30,'account_username'=>100,'gender'=>20,'avatar_url'=>500,'address'=>500,'department'=>150,'qualification'=>150,'training_school'=>150,'training_major'=>150,'degree'=>150,'certificates'=>5000,'achievements'=>5000,'professional_notes'=>5000,'position'=>150,'status'=>20];
        foreach($limits as $key=>$limit) $v[$key]=self::valueText(array_key_exists($key,$input)?$input[$key]:($old[$key]??null),$limit);
        $v['code']=function_exists('mb_strtoupper')?mb_strtoupper($v['code']??'','UTF-8'):strtoupper($v['code']??'');if ($v['code']===''||!$v['full_name']) throw new HttpException(422,'VALIDATION_ERROR');
        if ($v['email']!==null && !filter_var($v['email'],FILTER_VALIDATE_EMAIL)) throw new HttpException(422,'VALIDATION_ERROR');
        if ($v['avatar_url']!==null && (!filter_var($v['avatar_url'],FILTER_VALIDATE_URL)||!in_array(strtolower((string)parse_url($v['avatar_url'],PHP_URL_SCHEME)),['http','https'],true))) throw new HttpException(422,'VALIDATION_ERROR');
        if ($v['gender']!==null&&!in_array($v['gender'],['male','female','other','undisclosed'],true)) throw new HttpException(422,'VALIDATION_ERROR');
        $v['status']=$v['status']??'active';if (!in_array($v['status'],['active','on_leave','inactive'],true)) throw new HttpException(422,'VALIDATION_ERROR');
        foreach(['date_of_birth','started_on'] as $key) $v[$key]=self::date(array_key_exists($key,$input)?$input[$key]:($old[$key]??null));
        if ($v['date_of_birth']!==null && $v['date_of_birth']>=date('Y-m-d')) throw new HttpException(422,'VALIDATION_ERROR');
        foreach(['main_subject_id','experience_years'] as $key) {
            $raw=array_key_exists($key,$input)?$input[$key]:($old[$key]??null);if ($raw===null||$raw==='') {$v[$key]=null;continue;}
            $n=filter_var($raw,FILTER_VALIDATE_INT,['options'=>['min_range'=>$key==='experience_years'?0:1,'max_range'=>$key==='experience_years'?100:PHP_INT_MAX]]);
            if ($n===false) throw new HttpException(422,'VALIDATION_ERROR');$v[$key]=$n;
        }
        return $v;
    }
    public static function save(?int $id,array $input): array
    {
        $pdo=Connection::open();$pdo->beginTransaction();
        try {
            if ($id) {$lock=$pdo->prepare('SELECT id FROM teachers WHERE id=? FOR UPDATE');$lock->execute([$id]);if(!$lock->fetchColumn())throw new HttpException(404,'NOT_FOUND');}
            $old=$id?self::get($id,$pdo):null;$v=self::normalized($input,$old);$userId=null;
            if ($v['account_username']!==null && $old && $v['account_username']===$old['account_username']) {
                $userId=$old['user_id'];
            } elseif ($v['account_username']!==null) {
                $s=$pdo->prepare("SELECT u.id FROM users u WHERE u.username=? AND u.is_active=1 AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.user_id=u.id AND r.code IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER')) FOR UPDATE");
                $s->execute([$v['account_username']]);$userId=$s->fetchColumn();if (!$userId) throw new HttpException(422,'ACCOUNT_INVALID');
                $s=$pdo->prepare('SELECT id FROM teachers WHERE user_id=? AND id<>?');$s->execute([$userId,$id??0]);if ($s->fetchColumn()) throw new HttpException(409,'ACCOUNT_ALREADY_LINKED');
            }
            if ($v['main_subject_id']!==null) {$s=$pdo->prepare('SELECT 1 FROM subjects WHERE id=?');$s->execute([$v['main_subject_id']]);if (!$s->fetchColumn()) throw new HttpException(422,'VALIDATION_ERROR');}
            $base=[$v['code'],$userId,$v['full_name'],$v['email'],$v['phone'],(int)($v['status']!=='inactive')];
            if ($id) {$s=$pdo->prepare('UPDATE teachers SET code=?,user_id=?,full_name=?,email=?,phone=?,is_active=? WHERE id=?');$s->execute([...$base,$id]);}
            else {$s=$pdo->prepare('INSERT INTO teachers(code,user_id,full_name,email,phone,is_active) VALUES(?,?,?,?,?,?)');$s->execute($base);$id=(int)$pdo->lastInsertId();}
            $cols=implode(',',self::DETAILS);$updates=implode(',',array_map(static fn($k)=>"$k=VALUES($k)",self::DETAILS));
            $s=$pdo->prepare('INSERT INTO teacher_details (teacher_id,'.$cols.') VALUES ('.implode(',',array_fill(0,count(self::DETAILS)+1,'?')).') ON DUPLICATE KEY UPDATE '.$updates);
            $s->execute([$id,...array_map(static fn($key)=>$v[$key],self::DETAILS)]);
            $result=self::get($id,$pdo);$pdo->commit();return $result;
        } catch (PDOException $e) {if($pdo->inTransaction())$pdo->rollBack();if(($e->errorInfo[1]??null)===1062) throw new HttpException(409,str_contains($e->getMessage(),'uq_user_id')?'ACCOUNT_ALREADY_LINKED':'DUPLICATE_CODE');if(($e->errorInfo[1]??null)===1452) throw new HttpException(422,'VALIDATION_ERROR');throw $e;
        } catch (\Throwable $e) {if($pdo->inTransaction())$pdo->rollBack();throw $e;}
    }
}
