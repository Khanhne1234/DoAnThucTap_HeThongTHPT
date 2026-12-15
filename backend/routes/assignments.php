<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Assignments\Assignments;

return static function(string $path): array {
    $auth=static fn()=>Authenticate::user();
    $write=static function()use($auth): array {$u=$auth();Session::checkCsrf();return $u;};
    $input=static function():array{if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');$raw=file_get_contents('php://input',false,null,0,32769);if(!is_string($raw)||strlen($raw)>32768)throw new HttpException(400,'VALIDATION_ERROR');try{$v=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}if(!is_array($v)||array_is_list($v))throw new HttpException(400,'VALIDATION_ERROR');return $v;};
    if($path==='/api/teachers/me/classes')return ['GET'=>static fn()=>[200,'ok','Lớp được phân công',['items'=>Assignments::myClasses($auth())]]];
    if($path==='/api/teachers/me/assignments')return ['GET'=>static fn()=>[200,'ok','Phân công giảng dạy',['items'=>Assignments::myAssignments($auth())]]];
    if($path==='/api/teaching-assignments')return ['GET'=>static fn()=>[200,'ok','Phân công giảng dạy',Assignments::list($auth(),$_GET)],'POST'=>static fn()=>[201,'ok','Đã tạo phân công',['item'=>Assignments::save($write(),null,$input())]]];
    if(preg_match('#^/api/teaching-assignments/([1-9][0-9]{0,17})$#D',$path,$m)){$id=(int)$m[1];return ['GET'=>static fn()=>[200,'ok','Chi tiết phân công',['item'=>Assignments::one($auth(),$id)]],'PATCH'=>static fn()=>[200,'ok','Đã sửa phân công',['item'=>Assignments::save($write(),$id,$input())]]];}
    if(preg_match('#^/api/classes/([1-9][0-9]{0,17})/(homeroom|teachers)$#D',$path,$m)){$id=(int)$m[1];if($m[2]==='teachers')return ['GET'=>static fn()=>[200,'ok','Giáo viên bộ môn',['items'=>Assignments::forClass($auth(),$id)]]];return ['GET'=>static fn()=>[200,'ok','Giáo viên chủ nhiệm',['items'=>Assignments::homeroom($auth(),$id)]],'POST'=>static fn()=>[201,'ok','Đã phân công chủ nhiệm',['item'=>Assignments::assignHomeroom($write(),$id,$input())]]];}
    return [];
};
