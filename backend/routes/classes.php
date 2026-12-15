<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Classes\Classes;

return static function(string $path): array {
    $auth=static fn()=>Authenticate::user();
    $write=static function()use($auth): array {$u=$auth();Session::checkCsrf();return $u;};
    $input=static function(): array {if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');$raw=file_get_contents('php://input',false,null,0,32769);if(!is_string($raw)||strlen($raw)>32768)throw new HttpException(400,'VALIDATION_ERROR');try{$data=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}if(!is_array($data)||array_is_list($data))throw new HttpException(400,'VALIDATION_ERROR');return $data;};
    if($path==='/api/classes/capabilities')return ['GET'=>static fn()=>[200,'ok','Quyền lớp',['permissions'=>Classes::permissions($auth())]]];
    if($path==='/api/grade-levels')return ['GET'=>static fn()=>[200,'ok','Khối',['items'=>Classes::grades($auth())]]];
    if(preg_match('#^/api/grade-levels/(10|11|12)$#D',$path,$m))return ['PATCH'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>Classes::saveGrade($write(),(int)$m[1],$input())]]];
    if($path==='/api/classes/statistics')return ['GET'=>static fn()=>[200,'ok','Thống kê',Classes::statistics($auth())]];
    if($path==='/api/classes')return ['GET'=>static fn()=>[200,'ok','Danh sách',Classes::listing($auth(),$_GET)],'POST'=>static fn()=>[201,'ok','Đã tạo',['item'=>Classes::save($write(),null,$input())]]];
    if($path==='/api/enrollments/eligible-students')return ['GET'=>static function()use($auth): array {$v=filter_var($_GET['class_id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);if($v===false||$v===null)throw new HttpException(400,'VALIDATION_ERROR');return [200,'ok','Học sinh đủ điều kiện',['items'=>Classes::eligible($auth(),$v)]];}];
    if($path==='/api/enrollments/bulk/preview')return ['POST'=>static fn()=>[200,'ok','Kết quả xem trước',Classes::preview($write(),$input())]];
    if($path==='/api/enrollments/bulk')return ['POST'=>static fn()=>[201,'ok','Đã xếp lớp',['items'=>Classes::enroll($write(),$input())]]];
    if($path==='/api/enrollments')return ['GET'=>static fn()=>[200,'ok','Danh sách',Classes::enrollments($auth(),$_GET)],'POST'=>static function()use($write,$input): array {$data=$input();if(!isset($data['student_id']))throw new HttpException(422,'VALIDATION_ERROR');$data['student_ids']=[$data['student_id']];unset($data['student_id']);return [201,'ok','Đã xếp lớp',['items'=>Classes::enroll($write(),$data)]];}];
    if(preg_match('#^/api/enrollments/([1-9][0-9]{0,17})/transfer$#D',$path,$m))return ['POST'=>static fn()=>[200,'ok','Đã chuyển lớp',['item'=>Classes::transfer($write(),(int)$m[1],$input())]]];
    if(preg_match('#^/api/students/([1-9][0-9]{0,17})/enrollment-history$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Lịch sử xếp lớp',['items'=>Classes::enrollmentHistory($auth(),(int)$m[1])]]];
    if(preg_match('#^/api/classes/([1-9][0-9]{0,17})/(students|history)$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Thông tin lớp',['items'=>$m[2]==='students'?Classes::roster($auth(),(int)$m[1]):Classes::history($auth(),(int)$m[1])]]];
    if(preg_match('#^/api/classes/([1-9][0-9]{0,17})$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Chi tiết',['item'=>Classes::get($auth(),(int)$m[1])]],'PATCH'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>Classes::save($write(),(int)$m[1],$input())]]];
    return [];
};
