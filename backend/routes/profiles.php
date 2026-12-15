<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Profiles\Profiles;

return static function(string $path): array {
    $auth=static fn()=>Authenticate::user();
    $write=static function()use($auth): array {$u=$auth();Session::checkCsrf();return $u;};
    $input=static function(): array {if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');$raw=file_get_contents('php://input',false,null,0,32769);if(!is_string($raw)||strlen($raw)>32768)throw new HttpException(400,'VALIDATION_ERROR');try{$value=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}if(!is_array($value)||array_is_list($value))throw new HttpException(400,'VALIDATION_ERROR');return $value;};
    if($path==='/api/profiles/capabilities')return ['GET'=>static fn()=>[200,'ok','Quyền hồ sơ',['permissions'=>Profiles::permissions($auth())]]];
    if($path==='/api/profiles/classes')return ['GET'=>static fn()=>[200,'ok','Lớp trong phạm vi',['items'=>Profiles::classes($auth())]]];
    if($path==='/api/profiles/homeroom-classes')return ['GET'=>static fn()=>[200,'ok','Lớp chủ nhiệm',['items'=>Profiles::homeroomClasses($auth())]]];
    if($path==='/api/students/me')return ['GET'=>static fn()=>[200,'ok','Hồ sơ học sinh',['item'=>Profiles::ownStudent($auth())]]];
    if($path==='/api/students/statistics')return ['GET'=>static fn()=>[200,'ok','Thống kê',Profiles::statistics($auth())]];
    if($path==='/api/guardians/me')return ['GET'=>static fn()=>[200,'ok','Hồ sơ phụ huynh',['item'=>Profiles::ownGuardian($auth())]]];
    if($path==='/api/guardians/me/students')return ['GET'=>static function()use($auth): array {$u=$auth();$g=Profiles::ownGuardian($u);return [200,'ok','Con em',['items'=>Profiles::childList($u,$g['id'])]];}];
    if(preg_match('#^/api/(students|guardians)$#D',$path,$m)){$type=$m[1];return [
        'GET'=>static fn()=>[200,'ok','Danh sách',Profiles::listing($auth(),$type,$_GET)],
        'POST'=>static fn()=>[201,'ok','Đã tạo',['item'=>Profiles::save($write(),$type,null,$input())]],
    ];}
    if(preg_match('#^/api/students/([1-9][0-9]{0,17})/guardians(?:/([1-9][0-9]{0,17}))?$#D',$path,$m)){$sid=(int)$m[1];$gid=isset($m[2])?(int)$m[2]:null;if($gid!==null)return ['PATCH'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>Profiles::saveRelation($write(),$sid,$gid,$input())]]];return [
        'GET'=>static fn()=>[200,'ok','Người giám hộ',['items'=>Profiles::relationList($auth(),$sid)]],
        'POST'=>static fn()=>[201,'ok','Đã liên kết',['item'=>Profiles::saveRelation($write(),$sid,null,$input())]],
    ];}
    if(preg_match('#^/api/guardians/([1-9][0-9]{0,17})/students$#D',$path,$m)){$id=(int)$m[1];return ['GET'=>static fn()=>[200,'ok','Con em',['items'=>Profiles::childList($auth(),$id)]]];}
    if(preg_match('#^/api/(students|guardians)/([1-9][0-9]{0,17})(/status)?$#D',$path,$m)){$type=$m[1];$id=(int)$m[2];if(isset($m[3]))return ['PATCH'=>static function()use($id,$type,$write,$input): array {$u=$write();$v=$input();if(array_keys($v)!==['status'])throw new HttpException(400,'VALIDATION_ERROR');return [200,'ok','Đã cập nhật',['item'=>Profiles::save($u,$type,$id,$v)]];}];return [
        'GET'=>static fn()=>[200,'ok','Chi tiết',['item'=>$type==='students'?Profiles::getStudent($auth(),$id):Profiles::getGuardian($auth(),$id)]],
        'PATCH'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>Profiles::save($write(),$type,$id,$input())]],
    ];}
    return [];
};
