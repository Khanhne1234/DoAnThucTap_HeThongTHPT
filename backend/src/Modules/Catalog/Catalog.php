<?php
declare(strict_types=1);
namespace App\Modules\Catalog;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;
use PDOException;

final class Catalog
{
    private const CONFIG = [
        'academic-years' => [
            'table'=>'academic_years','details'=>'academic_year_details','fk'=>'academic_year_id',
            'fields'=>['code','name','starts_on','ends_on','status'],
            'sort'=>['id'=>'id','code'=>'code','name'=>'name','starts_on'=>'starts_on','ends_on'=>'ends_on','status'=>'status'],
        ],
        'semesters' => [
            'table'=>'semesters','details'=>'semester_details','fk'=>'semester_id',
            'fields'=>['academic_year_id','number','name','starts_on','ends_on','status'],
            'sort'=>['id'=>'id','number'=>'number','name'=>'name','starts_on'=>'starts_on','ends_on'=>'ends_on','status'=>'status'],
        ],
        'subjects' => [
            'table'=>'subjects','details'=>'subject_details','fk'=>'subject_id',
            'fields'=>['code','name','name_en','description','is_active'],
            'sort'=>['id'=>'id','code'=>'code','name'=>'name','is_active'=>'is_active'],
        ],
        'rooms' => [
            'table'=>'rooms','details'=>'room_details','fk'=>'room_id',
            'fields'=>['code','name','description','building','floor','capacity','room_type','status','is_active'],
            'sort'=>['id'=>'id','code'=>'code','name'=>'name','room_type'=>'room_type','status'=>'status','capacity'=>'capacity'],
        ],
    ];

    public static function available(string $resource): bool
    {
        return isset(self::CONFIG[$resource]);
    }

    public static function permissions(array $user): array
    {
        $stmt=Connection::open()->prepare("SELECT DISTINCT p.code FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id
            JOIN user_roles ur ON ur.role_id=rp.role_id WHERE ur.user_id=? AND p.code IN ('CATALOG_READ','CATALOG_WRITE') ORDER BY p.code");
        $stmt->execute([$user['id']]);
        return $stmt->fetchAll(PDO::FETCH_COLUMN);
    }

    public static function authorize(array $user, bool $write): bool
    {
        $stmt=Connection::open()->prepare('SELECT r.code FROM roles r JOIN user_roles ur ON ur.role_id=r.id
            JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id
            WHERE ur.user_id=? AND p.code=?');
        $stmt->execute([$user['id'],$write ? 'CATALOG_WRITE' : 'CATALOG_READ']);
        $roles=$stmt->fetchAll(PDO::FETCH_COLUMN);
        if (!$roles) throw new HttpException(403, 'FORBIDDEN');
        return (bool)array_intersect($roles, ['MANAGEMENT','ACADEMIC_AFFAIRS']);
    }

    private static function select(string $resource): string
    {
        return match($resource) {
            'academic-years'=>"SELECT b.id,b.code,COALESCE(d.name,b.code) AS name,b.starts_on,b.ends_on,
                COALESCE(d.status,'active') AS status,IF(c.academic_year_id=b.id,1,0) AS is_current,
                d.created_at,d.updated_at FROM academic_years b LEFT JOIN academic_year_details d ON d.academic_year_id=b.id
                LEFT JOIN academic_catalog_current c ON c.id=1",
            'semesters'=>"SELECT b.id,b.academic_year_id,b.number,COALESCE(d.name,CONCAT('Học kỳ ',b.number)) AS name,
                b.starts_on,b.ends_on,COALESCE(d.status,'active') AS status,IF(c.semester_id=b.id,1,0) AS is_current,
                d.created_at,d.updated_at FROM semesters b LEFT JOIN semester_details d ON d.semester_id=b.id
                LEFT JOIN academic_catalog_current c ON c.id=1",
            'subjects'=>"SELECT b.id,b.code,b.name,d.name_en,d.description,b.is_active,d.created_at,d.updated_at
                FROM subjects b LEFT JOIN subject_details d ON d.subject_id=b.id",
            'rooms'=>"SELECT b.id,b.code,b.name,b.description,d.building,d.floor,d.capacity,COALESCE(d.room_type,'general') AS room_type,
                COALESCE(d.status,IF(b.is_active=1,'active','inactive')) AS status,b.is_active,d.created_at,d.updated_at
                FROM rooms b LEFT JOIN room_details d ON d.room_id=b.id",
        };
    }

    private static function clean(array $row): array
    {
        foreach (['id','academic_year_id','number','floor','capacity'] as $key) {
            if (array_key_exists($key,$row) && $row[$key] !== null) $row[$key] = (int)$row[$key];
        }
        foreach (['is_current','is_active'] as $key) if (array_key_exists($key,$row)) $row[$key]=(bool)$row[$key];
        return $row;
    }

    private static function positive(mixed $value, int $default, int $max): int
    {
        if ($value === null) return $default;
        $n=filter_var($value,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>$max]]);
        if ($n===false) throw new HttpException(400,'INVALID_FILTER');
        return $n;
    }

    public static function current(bool $full): array
    {
        $pdo=Connection::open();
        $pdo->beginTransaction();
        try {
            // Writers take this same row's exclusive lock before changing catalog data.
            $selection=$pdo->query('SELECT academic_year_id,semester_id FROM academic_catalog_current WHERE id=1 LOCK IN SHARE MODE')->fetch(PDO::FETCH_ASSOC);
            $current=[
                'year'=>!empty($selection['academic_year_id']) ? self::get('academic-years',(int)$selection['academic_year_id'],$full,$pdo) : null,
                'semester'=>!empty($selection['semester_id']) ? self::get('semesters',(int)$selection['semester_id'],$full,$pdo) : null,
            ];
            $pdo->commit();
            return $current;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public static function listing(string $resource, array $input, bool $full): array
    {
        $config=self::CONFIG[$resource];
        $allowed=['search','status','room_type','academic_year_id','page','per_page','sort','direction'];
        if (array_diff(array_keys($input),$allowed)) throw new HttpException(400,'INVALID_FILTER');
        foreach ($input as $value) if (!is_string($value) || strlen($value)>200) throw new HttpException(400,'INVALID_FILTER');
        if (isset($input['room_type']) && $resource!=='rooms') throw new HttpException(400,'INVALID_FILTER');
        if (isset($input['academic_year_id']) && $resource!=='semesters') throw new HttpException(400,'INVALID_FILTER');
        $page=self::positive($input['page']??null,1,100000);
        $per=self::positive($input['per_page']??null,20,100);
        $sort=$input['sort']??'id';
        $direction=strtolower($input['direction']??'asc');
        if (!isset($config['sort'][$sort]) || !in_array($direction,['asc','desc'],true)) throw new HttpException(400,'INVALID_FILTER');
        $conditions=[]; $params=[];
        if (!$full) {
            $conditions[] = $resource==='subjects' ? 'q.is_active=1' : "q.status='active'";
            if ($resource==='semesters') {
                $conditions[] = "EXISTS (SELECT 1 FROM academic_years y LEFT JOIN academic_year_details yd ON yd.academic_year_id=y.id
                    WHERE y.id=q.academic_year_id AND COALESCE(yd.status,'active')='active')";
            }
        }
        if (isset($input['search']) && trim($input['search'])!=='') {
            $search=trim($input['search']);
            $conditions[] = $resource==='semesters' ? 'q.name LIKE ?' : '(q.code LIKE ? OR q.name LIKE ?)';
            $params[]='%'.$search.'%';
            if ($resource!=='semesters') $params[]='%'.$search.'%';
        }
        if (isset($input['status']) && $input['status']!=='') {
            $states=match($resource) {
                'academic-years','semesters'=>['active','ended','archived'],
                'rooms'=>['active','maintenance','inactive'],
                default=>['active','inactive'],
            };
            if (!in_array($input['status'],$states,true)) throw new HttpException(400,'INVALID_FILTER');
            if ($resource==='subjects') { $conditions[]='q.is_active=?'; $params[]=(int)($input['status']==='active'); }
            else { $conditions[]='q.status=?'; $params[]=$input['status']; }
        }
        if (isset($input['room_type']) && $input['room_type']!=='') {
            if (!in_array($input['room_type'],['general','computer','laboratory','specialized','multipurpose'],true)) throw new HttpException(400,'INVALID_FILTER');
            $conditions[]='q.room_type=?'; $params[]=$input['room_type'];
        }
        if (isset($input['academic_year_id']) && $input['academic_year_id']!=='') {
            $conditions[]='q.academic_year_id=?'; $params[]=self::positive($input['academic_year_id'],1,PHP_INT_MAX);
        }
        $where=$conditions ? ' WHERE '.implode(' AND ',$conditions) : '';
        $select=' FROM ('.self::select($resource).') q'.$where;
        $pdo=Connection::open();
        $active=$resource==='subjects' ? 'q.is_active=1' : "q.status='active'";
        $count=$pdo->prepare("SELECT COUNT(*) AS total,COALESCE(SUM($active),0) AS active".$select);
        $count->execute($params);
        $summary=$count->fetch(PDO::FETCH_ASSOC);
        $total=(int)$summary['total']; $activeCount=(int)$summary['active'];
        $stmt=$pdo->prepare('SELECT q.*'.$select.' ORDER BY q.'.$config['sort'][$sort].' '.strtoupper($direction).',q.id ASC LIMIT ? OFFSET ?');
        foreach($params as $i=>$value) $stmt->bindValue($i+1,$value,is_int($value)?PDO::PARAM_INT:PDO::PARAM_STR);
        $stmt->bindValue(count($params)+1,$per,PDO::PARAM_INT);
        $stmt->bindValue(count($params)+2,($page-1)*$per,PDO::PARAM_INT);
        $stmt->execute();
        return ['items'=>array_map([self::class,'clean'],$stmt->fetchAll(PDO::FETCH_ASSOC)),
            'pagination'=>['page'=>$page,'per_page'=>$per,'total'=>$total,'total_pages'=>(int)ceil($total/$per)],
            'summary'=>['total'=>$total,'active'=>$activeCount,'inactive'=>$total-$activeCount]];
    }

    public static function get(string $resource, int $id, bool $full, ?PDO $pdo=null): array
    {
        $pdo ??= Connection::open();
        $stmt=$pdo->prepare('SELECT q.* FROM ('.self::select($resource).') q WHERE q.id=?');
        $stmt->execute([$id]);
        $row=$stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row || (!$full && (($row['status']??null)!==null ? $row['status']!=='active' : !(bool)$row['is_active']))) {
            throw new HttpException(404,'NOT_FOUND');
        }
        if (!$full && $resource==='semesters') self::get('academic-years',(int)$row['academic_year_id'],false,$pdo);
        return self::clean($row);
    }

    private static function text(mixed $value, int $max, bool $optional=false): ?string
    {
        if ($value===null && $optional) return null;
        if (!is_string($value)) throw new HttpException(422,'VALIDATION_ERROR');
        $value=preg_replace('/\s+/u',' ',trim($value));
        if ($value===null || (!$optional && $value==='') || mb_strlen($value)>$max) throw new HttpException(422,'VALIDATION_ERROR');
        return $value==='' ? null : $value;
    }

    private static function date(mixed $value): string
    {
        if (!is_string($value)) throw new HttpException(422,'VALIDATION_ERROR');
        $date=\DateTimeImmutable::createFromFormat('!Y-m-d',$value);
        if (!$date || $date->format('Y-m-d')!==$value) throw new HttpException(422,'VALIDATION_ERROR');
        return $value;
    }

    private static function boolean(mixed $value): bool
    {
        if (!in_array($value,[true,false,0,1,'0','1'],true)) throw new HttpException(422,'VALIDATION_ERROR');
        return (bool)$value;
    }

    private static function normalized(string $resource, array $data, ?array $old): array
    {
        if (array_diff(array_keys($data),self::CONFIG[$resource]['fields'])) throw new HttpException(422,'VALIDATION_ERROR');
        $v=$old ? array_merge(array_intersect_key($old,array_flip(self::CONFIG[$resource]['fields'])),$data) : $data;
        if ($resource!=='semesters') {
            $limit=$resource==='academic-years'?20:30;
            $v['code']=mb_strtoupper(self::text($v['code']??null, $limit));
            if (mb_strlen($v['code'])>$limit) throw new HttpException(422,'VALIDATION_ERROR');
        }
        if ($resource==='academic-years') $v['name']=self::text($v['name']??$v['code'],150);
        if ($resource==='subjects' || $resource==='rooms') $v['name']=self::text($v['name']??null,150);
        if (in_array($resource,['academic-years','semesters'],true)) {
            $v['starts_on']=self::date($v['starts_on']??null);
            $v['ends_on']=self::date($v['ends_on']??null);
            if ($v['starts_on'] >= $v['ends_on']) throw new HttpException(422,'DATE_RANGE');
            $v['status']=$v['status']??'active';
            if (!in_array($v['status'],['active','ended','archived'],true)) throw new HttpException(422,'VALIDATION_ERROR');
        }
        if ($resource==='semesters') {
            $v['academic_year_id']=filter_var($v['academic_year_id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
            $v['number']=filter_var($v['number']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>2]]);
            if (!$v['academic_year_id'] || !$v['number']) throw new HttpException(422,'VALIDATION_ERROR');
            $v['name']=self::text($v['name']??('Học kỳ '.$v['number']),150);
            if ($old && $old['academic_year_id']!==$v['academic_year_id']) throw new HttpException(409,'RELATED_DATA');
        }
        if ($resource==='subjects') {
            $v['is_active']=(int)self::boolean($v['is_active']??true);
            $v['name_en']=self::text($v['name_en']??null,150,true);
            $v['description']=self::text($v['description']??null,3000,true);
        }
        if ($resource==='rooms') {
            $v['building']=self::text($v['building']??null,100,true);
            $v['description']=self::text($v['description']??null,3000,true);
            $v['room_type']=$v['room_type']??'general';
            if (!in_array($v['room_type'],['general','computer','laboratory','specialized','multipurpose'],true)) throw new HttpException(422,'VALIDATION_ERROR');
            if (array_key_exists('status',$data)) $v['status']=$data['status'];
            elseif (array_key_exists('is_active',$data)) $v['status']=self::boolean($data['is_active'])?'active':'inactive';
            else $v['status']=$v['status']??'active';
            if (!in_array($v['status'],['active','maintenance','inactive'],true)) throw new HttpException(422,'VALIDATION_ERROR');
            if (isset($v['floor']) && $v['floor']!=='') {
                $floor=filter_var($v['floor'],FILTER_VALIDATE_INT,['options'=>['min_range'=>-32768,'max_range'=>32767]]);
                if ($floor===false) throw new HttpException(422,'VALIDATION_ERROR');
                $v['floor']=$floor;
            } else $v['floor']=null;
            if (isset($v['capacity']) && $v['capacity']!=='') {
                $capacity=filter_var($v['capacity'],FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>4294967295]]);
                if ($capacity===false) throw new HttpException(422,'VALIDATION_ERROR');
                $v['capacity']=$capacity;
            } elseif (!$old) throw new HttpException(422,'VALIDATION_ERROR');
            else $v['capacity']=null;
            $v['is_active']=(int)($v['status']==='active');
        }
        return $v;
    }

    private static function verifyDates(PDO $pdo, string $resource, array $v, ?int $id): void
    {
        if (!in_array($resource,['academic-years','semesters'],true)) return;
        $sql="SELECT 1 FROM ".self::CONFIG[$resource]['table']." b WHERE b.id<>? AND b.starts_on<=? AND b.ends_on>=?";
        $params=[$id??0,$v['ends_on'],$v['starts_on']];
        if ($resource==='semesters') {
            try { $year=self::get('academic-years',$v['academic_year_id'],true,$pdo); }
            catch (HttpException $e) { if ($e->status===404) throw new HttpException(422,'VALIDATION_ERROR'); throw $e; }
            if ($year['status']!=='active' && $v['status']==='active') throw new HttpException(409,'CURRENT_CONFLICT');
            if ($v['starts_on']<$year['starts_on'] || $v['ends_on']>$year['ends_on']) throw new HttpException(422,'DATE_RANGE');
            $sql.=' AND b.academic_year_id=?'; $params[]=$v['academic_year_id'];
        } elseif ($id) {
            $stmt=$pdo->prepare('SELECT 1 FROM semesters WHERE academic_year_id=? AND (starts_on<? OR ends_on>?) LIMIT 1');
            $stmt->execute([$id,$v['starts_on'],$v['ends_on']]);
            if ($stmt->fetchColumn()) throw new HttpException(409,'RELATED_DATA');
        }
        $stmt=$pdo->prepare($sql.' LIMIT 1'); $stmt->execute($params);
        if ($stmt->fetchColumn()) throw new HttpException(409,'DATE_OVERLAP');
    }

    private static function execute(PDO $pdo, string $sql, array $values): void
    {
        $stmt=$pdo->prepare($sql);$stmt->execute($values);
    }

    private static function withLock(callable $work): mixed
    {
        $pdo=Connection::open();
        $pdo->beginTransaction();
        try {
            if (!$pdo->query('SELECT id FROM academic_catalog_current WHERE id=1 FOR UPDATE')->fetchColumn()) {
                throw new HttpException(503,'CATALOG_UNAVAILABLE');
            }
            $result=$work($pdo);
            $pdo->commit();
            return $result;
        } catch (PDOException $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            if (($e->errorInfo[1]??null)===1062) throw new HttpException(409,'DUPLICATE_CODE');
            if (($e->errorInfo[1]??null)===1452) throw new HttpException(422,'VALIDATION_ERROR');
            throw $e;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public static function save(string $resource, ?int $id, array $input): array
    {
        return self::withLock(static function(PDO $pdo) use($resource,$id,$input): array {
            $old=$id ? self::get($resource,$id,true,$pdo) : null;
            $v=self::normalized($resource,$input,$old);
            self::verifyDates($pdo,$resource,$v,$id);
            $table=self::CONFIG[$resource]['table'];
            $details=self::CONFIG[$resource]['details'];
            $fk=self::CONFIG[$resource]['fk'];
            $base=match($resource) {
                'academic-years'=>['code','starts_on','ends_on'],
                'semesters'=>['academic_year_id','number','starts_on','ends_on'],
                'subjects'=>['code','name','is_active'],
                'rooms'=>['code','name','description','is_active'],
            };
            $extra=array_values(array_diff(self::CONFIG[$resource]['fields'],$base));
            if (!$id) {
                $columns=implode(',',$base);
                self::execute($pdo,"INSERT INTO $table ($columns) VALUES (".implode(',',array_fill(0,count($base),'?')).')',array_map(static fn($key)=>$v[$key],$base));
                $id=(int)$pdo->lastInsertId();
            } else {
                $set=implode(',',array_map(static fn($key)=>"$key=?",$base));
                self::execute($pdo,"UPDATE $table SET $set WHERE id=?",array_merge(array_map(static fn($key)=>$v[$key],$base),[$id]));
            }
            $columns=implode(',',$extra);
            $updates=implode(',',array_map(static fn($key)=>"$key=VALUES($key)",$extra));
            self::execute($pdo,"INSERT INTO $details ($fk,$columns) VALUES (".implode(',',array_fill(0,count($extra)+1,'?')).") ON DUPLICATE KEY UPDATE $updates",
                array_merge([$id],array_map(static fn($key)=>$v[$key],$extra)));
            if ($resource==='academic-years' && $v['status']!=='active') {
                self::execute($pdo,'UPDATE academic_catalog_current SET academic_year_id=NULL,semester_id=NULL WHERE id=1 AND academic_year_id=?',[$id]);
            } elseif ($resource==='semesters' && $v['status']!=='active') {
                self::execute($pdo,'UPDATE academic_catalog_current SET semester_id=NULL WHERE id=1 AND semester_id=?',[$id]);
            }
            return self::get($resource,$id,true,$pdo);
        });
    }

    public static function activate(string $resource,int $id): array
    {
        if (!in_array($resource,['academic-years','semesters'],true)) throw new HttpException(404,'NOT_FOUND');
        return self::withLock(static function(PDO $pdo) use($resource,$id) {
            $row=self::get($resource,$id,true,$pdo);
            if ($row['status']!=='active') throw new HttpException(409,'CURRENT_CONFLICT');
            if ($resource==='academic-years') {
                self::execute($pdo,'UPDATE academic_catalog_current SET semester_id=IF(academic_year_id=?,semester_id,NULL),academic_year_id=? WHERE id=1',[$id,$id]);
            } else {
                $current=$pdo->query('SELECT academic_year_id FROM academic_catalog_current WHERE id=1')->fetchColumn();
                if ((int)$current!==$row['academic_year_id']) throw new HttpException(409,'CURRENT_CONFLICT');
                self::execute($pdo,'UPDATE academic_catalog_current SET semester_id=? WHERE id=1',[$id]);
            }
            return self::get($resource,$id,true,$pdo);
        });
    }
}
