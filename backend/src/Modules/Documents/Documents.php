<?php
declare(strict_types=1);
namespace App\Modules\Documents;

use App\Database\Connection;
use App\Http\HttpException;
use PDO;

/** Administrative documents are plain text; no filesystem paths are exposed. */
final class Documents
{
    private static function q(PDO $db,string $sql,array $args=[]): \PDOStatement { $s=$db->prepare($sql); $s->execute($args); return $s; }
    private static function roles(array $u): array {return array_column($u['roles']??[],'code');}
    private static function manage(array $u): void {if(!in_array('ACADEMIC_AFFAIRS',self::roles($u),true))throw new HttpException(403,'FORBIDDEN');}
    private static function allowed(array $u,string $audience): bool {
        $roles=self::roles($u);
        if($audience==='all')return (bool)array_intersect($roles,['MANAGEMENT','ACADEMIC_AFFAIRS','SUBJECT_TEACHER','HOMEROOM_TEACHER','STUDENT','GUARDIAN']);
        return $audience==='family' ? (bool)array_intersect($roles,['STUDENT','GUARDIAN']) : (bool)array_intersect($roles,['MANAGEMENT','ACADEMIC_AFFAIRS','SUBJECT_TEACHER','HOMEROOM_TEACHER']);
    }
    private static function cast(array $row): array {
        foreach(['id','document_id','version','revision','created_by','updated_by','published_by'] as $k)if(isset($row[$k]))$row[$k]=(int)$row[$k];
        if(isset($row['archived']))$row['archived']=(bool)$row['archived']; return $row;
    }
    private static function validDate(mixed $value): ?string {
        if($value===null||$value==='')return null;
        if(!is_string($value)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$value))throw new HttpException(422,'VALIDATION_ERROR');
        $date=\DateTimeImmutable::createFromFormat('!Y-m-d',$value);if(!$date||$date->format('Y-m-d')!==$value)throw new HttpException(422,'VALIDATION_ERROR');return $value;
    }
    private static function clean(array $input): array {
        $fields=['title','type','audience','content','effective_from','effective_to'];
        if(array_diff(array_keys($input),[...$fields,'revision']))throw new HttpException(422,'VALIDATION_ERROR');
        $out=[];foreach(['title','type','audience','content'] as $key){$v=$input[$key]??null;if(!is_string($v)||!preg_match('//u',$v))throw new HttpException(422,'VALIDATION_ERROR');$v=trim($v);$limit=$key==='content'?20000:($key==='title'?200:32);if($v===''||(function_exists('mb_strlen')?mb_strlen($v,'UTF-8'):strlen($v))>$limit)throw new HttpException(422,'VALIDATION_ERROR');$out[$key]=$v;}
        if(!in_array($out['type'],['rules','administrative','form','other'],true)||!in_array($out['audience'],['all','family','staff'],true))throw new HttpException(422,'VALIDATION_ERROR');
        $out['effective_from']=self::validDate($input['effective_from']??null);$out['effective_to']=self::validDate($input['effective_to']??null);
        if($out['effective_from']&&$out['effective_to']&&$out['effective_to']<$out['effective_from'])throw new HttpException(422,'VALIDATION_ERROR');return $out;
    }
    private static function current(PDO $db,?int $id=null): array {
        // The newest version that has begun supersedes older versions even after
        // it expires. Apply expiration and audience only after choosing it.
        $sql="SELECT v.document_id AS id,v.id AS version_id,v.version,v.title,v.type,v.audience,v.content,v.published_at,v.effective_from,v.effective_to
            FROM administrative_documents d JOIN administrative_document_versions v ON v.id=(SELECT x.id FROM administrative_document_versions x
              WHERE x.document_id=d.id AND x.state='published' AND (x.effective_from IS NULL OR x.effective_from<=CURDATE())
              ORDER BY x.version DESC LIMIT 1)
            WHERE d.archived=0 AND (v.effective_to IS NULL OR v.effective_to>=CURDATE())";$args=[];if($id!==null){$sql.=' AND d.id=?';$args[]=$id;}
        return self::q($db,$sql.' ORDER BY v.published_at DESC,d.id DESC',$args)->fetchAll(PDO::FETCH_ASSOC);
    }
    public static function listing(array $u,array $input): array {
        if(array_diff(array_keys($input),['search','type']))throw new HttpException(422,'VALIDATION_ERROR');
        $search=$input['search']??'';$type=$input['type']??'';if(!is_string($search)||!is_string($type)||!preg_match('//u',$search))throw new HttpException(422,'VALIDATION_ERROR');$search=trim($search);if(strlen($search)>500||($type!==''&&!in_array($type,['rules','administrative','form','other'],true)))throw new HttpException(422,'VALIDATION_ERROR');
        $items=[];foreach(self::current(Connection::open()) as $r){$match=$search===''||(function_exists('mb_stripos')?mb_stripos($r['title'],$search,0,'UTF-8')!==false:stripos($r['title'],$search)!==false);if(!self::allowed($u,$r['audience'])||($type!==''&&$r['type']!==$type)||!$match)continue;unset($r['content']);$r=self::cast($r);$r['version_id']=(int)$r['version_id'];$items[]=$r;}return ['items'=>$items];
    }
    public static function detail(array $u,int $id): array {
        $r=self::current(Connection::open(),$id)[0]??null;if(!$r||!self::allowed($u,$r['audience']))throw new HttpException(404,'NOT_FOUND');$r=self::cast($r);$r['version_id']=(int)$r['version_id'];return ['item'=>$r];
    }
    private static function versionRows(PDO $db,int $id): array {
        $rows=self::q($db,"SELECT v.*,cu.username AS author,uu.username AS editor,pu.username AS publisher FROM administrative_document_versions v
          JOIN users cu ON cu.id=v.created_by JOIN users uu ON uu.id=v.updated_by LEFT JOIN users pu ON pu.id=v.published_by
          WHERE v.document_id=? ORDER BY v.version DESC",[$id])->fetchAll(PDO::FETCH_ASSOC);
        return array_map([self::class,'cast'],$rows);
    }
    public static function management(array $u,?int $id=null): array {
        self::manage($u);$db=Connection::open();$sql='SELECT id,archived,created_by,created_at FROM administrative_documents';$args=[];if($id!==null){$sql.=' WHERE id=?';$args[]=$id;}
        $rows=self::q($db,$sql.' ORDER BY id DESC',$args)->fetchAll(PDO::FETCH_ASSOC);$items=[];foreach($rows as $row){$row=self::cast($row);$row['versions']=self::versionRows($db,$row['id']);$items[]=$row;}
        if($id!==null){if(!$items)throw new HttpException(404,'NOT_FOUND');return ['item'=>$items[0]];}return ['items'=>$items];
    }
    private static function locked(PDO $db,int $id): array {$d=self::q($db,'SELECT * FROM administrative_documents WHERE id=? FOR UPDATE',[$id])->fetch(PDO::FETCH_ASSOC);if(!$d)throw new HttpException(404,'NOT_FOUND');if($d['archived'])throw new HttpException(409,'DOCUMENT_ARCHIVED');return $d;}
    private static function insertVersion(PDO $db,array $u,int $id,int $version,array $data): int {
        self::q($db,'INSERT INTO administrative_document_versions(document_id,version,title,type,audience,content,effective_from,effective_to,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?)',[$id,$version,$data['title'],$data['type'],$data['audience'],$data['content'],$data['effective_from'],$data['effective_to'],$u['id'],$u['id']]);return (int)$db->lastInsertId();
    }
    public static function create(array $u,array $input): array {
        self::manage($u);$data=self::clean($input);$db=Connection::open();$db->beginTransaction();try{
            self::q($db,'INSERT INTO administrative_documents(created_by) VALUES(?)',[$u['id']]);$id=(int)$db->lastInsertId();self::insertVersion($db,$u,$id,1,$data);$db->commit();return self::management($u,$id);
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
    public static function newVersion(array $u,int $id,array $input): array {
        self::manage($u);$data=self::clean($input);$db=Connection::open();$db->beginTransaction();try{self::locked($db,$id);
            $last=self::q($db,'SELECT version,state FROM administrative_document_versions WHERE document_id=? ORDER BY version DESC LIMIT 1',[$id])->fetch(PDO::FETCH_ASSOC);
            if(!$last||$last['state']==='draft')throw new HttpException(409,'DOCUMENT_DRAFT_EXISTS');self::insertVersion($db,$u,$id,(int)$last['version']+1,$data);$db->commit();return self::management($u,$id);
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
    public static function update(array $u,int $id,int $vid,array $input): array {
        self::manage($u);$data=self::clean($input);$rev=filter_var($input['revision']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);if(!$rev)throw new HttpException(422,'VALIDATION_ERROR');
        $db=Connection::open();$db->beginTransaction();try{self::locked($db,$id);$r=self::q($db,'SELECT * FROM administrative_document_versions WHERE id=? AND document_id=? FOR UPDATE',[$vid,$id])->fetch(PDO::FETCH_ASSOC);if(!$r)throw new HttpException(404,'NOT_FOUND');if($r['state']!=='draft')throw new HttpException(409,'DOCUMENT_PUBLISHED');if((int)$r['revision']!==$rev)throw new HttpException(409,'VERSION_CONFLICT');
            self::q($db,'UPDATE administrative_document_versions SET title=?,type=?,audience=?,content=?,effective_from=?,effective_to=?,updated_by=?,revision=revision+1 WHERE id=?',[$data['title'],$data['type'],$data['audience'],$data['content'],$data['effective_from'],$data['effective_to'],$u['id'],$vid]);$db->commit();return self::management($u,$id);
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
    public static function publish(array $u,int $id,int $vid,array $input): array {
        self::manage($u);if(array_diff(array_keys($input),['revision']))throw new HttpException(422,'VALIDATION_ERROR');$rev=filter_var($input['revision']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);if(!$rev)throw new HttpException(422,'VALIDATION_ERROR');
        $db=Connection::open();$db->beginTransaction();try{self::locked($db,$id);$r=self::q($db,'SELECT * FROM administrative_document_versions WHERE id=? AND document_id=? FOR UPDATE',[$vid,$id])->fetch(PDO::FETCH_ASSOC);if(!$r)throw new HttpException(404,'NOT_FOUND');if($r['state']!=='draft')throw new HttpException(409,'DOCUMENT_PUBLISHED');if((int)$r['revision']!==$rev)throw new HttpException(409,'VERSION_CONFLICT');
            self::q($db,"UPDATE administrative_document_versions SET state='published',published_by=?,published_at=NOW(),updated_by=?,revision=revision+1 WHERE id=?",[$u['id'],$u['id'],$vid]);$db->commit();return self::management($u,$id);
        }catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
    public static function archive(array $u,int $id): array {self::manage($u);$db=Connection::open();$db->beginTransaction();try{self::locked($db,$id);self::q($db,'UPDATE administrative_documents SET archived=1 WHERE id=?',[$id]);$db->commit();return self::management($u,$id);}catch(\Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}}
}
