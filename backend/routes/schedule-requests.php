<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\ScheduleRequests\ScheduleRequests;
return static function(string $path):array {
 $auth=static fn()=>Authenticate::user();
 $write=static function()use($auth):array{$u=$auth();Session::checkCsrf();return $u;};
 $input=static function():array{if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');$raw=file_get_contents('php://input',false,null,0,32769);if(!is_string($raw)||strlen($raw)>32768)throw new HttpException(400,'VALIDATION_ERROR');try{$x=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}if(!is_array($x)||($x!==[]&&array_is_list($x)))throw new HttpException(400,'VALIDATION_ERROR');return $x;};
 $base='/api/teaching-schedule-requests';
 if($path===$base.'/capabilities')return ['GET'=>static fn()=>[200,'ok','Quyền đề xuất',['permissions'=>ScheduleRequests::permissions($auth())]]];
 if($path===$base.'/check-conflicts')return ['POST'=>static fn()=>[200,'ok','Kiểm tra xung đột',ScheduleRequests::check($write(),$input())]];
 if($path===$base.'/me')return ['GET'=>static fn()=>[200,'ok','Đề xuất của tôi',ScheduleRequests::listing($auth(),$_GET,true)]];
 if($path===$base)return ['GET'=>static fn()=>[200,'ok','Danh sách đề xuất',ScheduleRequests::listing($auth(),$_GET)],'POST'=>static fn()=>[201,'ok','Đã tạo đề xuất',ScheduleRequests::create($write(),$input())]];
 if(preg_match('#^/api/teaching-schedule-requests/([1-9][0-9]{0,17})/history$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Lịch sử',['items'=>ScheduleRequests::history($auth(),(int)$m[1])]]];
 if(preg_match('#^/api/teaching-schedule-requests/([1-9][0-9]{0,17})/publish-preview$#D',$path,$m))return ['POST'=>static function()use($write,$input,$m):array{$u=$write();$body=$input();return [200,'ok','Xem trước',ScheduleRequests::preview($u,(int)$m[1],$body)];}];
 if(preg_match('#^/api/teaching-schedule-requests/([1-9][0-9]{0,17})/(submit|review|approve|reject|request-revision|withdraw|publish)$#D',$path,$m))return ['POST'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>ScheduleRequests::transition($write(),(int)$m[1],$m[2],$input())]]];
 if(preg_match('#^/api/teaching-schedule-requests/([1-9][0-9]{0,17})$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Chi tiết',['item'=>ScheduleRequests::one($auth(),(int)$m[1])]],'PATCH'=>static fn()=>[200,'ok','Đã cập nhật',ScheduleRequests::update($write(),(int)$m[1],$input())]];
 return [];
};
