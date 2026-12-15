<?php
declare(strict_types=1);
use App\Http\HttpException;
use App\Http\Middleware\Authenticate;
use App\Modules\Auth\Session;
use App\Modules\Timetable\Timetable;

return static function(string $path): array {
 $auth=static fn()=>Authenticate::user();
 $write=static function()use($auth): array {$u=$auth();Session::checkCsrf();return $u;};
 $input=static function(): array {if(strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE']??'')[0]))!=='application/json')throw new HttpException(400,'VALIDATION_ERROR');$raw=file_get_contents('php://input',false,null,0,32769);if(!is_string($raw)||strlen($raw)>32768)throw new HttpException(400,'VALIDATION_ERROR');try{$x=json_decode($raw,true,16,JSON_THROW_ON_ERROR);}catch(JsonException){throw new HttpException(400,'VALIDATION_ERROR');}if(!is_array($x)||($x!==[]&&array_is_list($x)))throw new HttpException(400,'VALIDATION_ERROR');return $x;};
 if($path==='/api/lesson-periods')return ['GET'=>static fn()=>[200,'ok','Tiết học',['items'=>Timetable::periods($auth())]],'POST'=>static fn()=>[201,'ok','Đã tạo',['item'=>Timetable::periodSave($write(),null,$input())]]];
 if(preg_match('#^/api/lesson-periods/([1-9][0-9]{0,17})$#D',$path,$m))return ['PATCH'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>Timetable::periodSave($write(),(int)$m[1],$input())]]];
 if($path==='/api/timetables/check-conflicts')return ['POST'=>static fn()=>[200,'ok','Kiểm tra xung đột',Timetable::check($write(),$input())]];
 if($path==='/api/timetables/copy-week/preview')return ['POST'=>static fn()=>[200,'ok','Xem trước sao chép',Timetable::copyPreview($write(),$input())]];
 if($path==='/api/timetables/copy-week')return ['POST'=>static fn()=>[201,'ok','Đã sao chép',['items'=>Timetable::copy($write(),$input())]]];
 if($path==='/api/timetables/publish-week')return ['POST'=>static fn()=>[200,'ok','Đã công bố tuần',['items'=>Timetable::publishWeek($write(),$input())]]];
 if($path==='/api/timetables')return ['GET'=>static fn()=>[200,'ok','Thời khóa biểu',Timetable::listing($auth(),$_GET)],'POST'=>static fn()=>[201,'ok','Đã lưu bản nháp',['item'=>Timetable::create($write(),$input())]]];
 if($path==='/api/timetables/me')return ['GET'=>static fn()=>[200,'ok','Thời khóa biểu',Timetable::listing($auth(),$_GET)]];
 if($path==='/api/students/me/timetable')return ['GET'=>static function()use($auth): array {$u=$auth();Timetable::requireRole($u,'STUDENT');return [200,'ok','Lịch học',Timetable::listing($u,$_GET)];}];
 if($path==='/api/teachers/me/timetable/today')return ['GET'=>static function()use($auth): array {$u=$auth();Timetable::requireTeacher($u);$day=(new DateTimeImmutable('now',new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');return [200,'ok','Lịch dạy hôm nay',Timetable::listing($u,['from'=>$day,'to'=>$day],null,true)];}];
 if($path==='/api/teachers/me/timetable/next-lesson')return ['GET'=>static function()use($auth): array {$u=$auth();Timetable::requireTeacher($u);return [200,'ok','Tiết dạy tiếp theo',['item'=>Timetable::next($u,true)]];}];
 if($path==='/api/teachers/me/timetable')return ['GET'=>static function()use($auth): array {$u=$auth();Timetable::requireTeacher($u);return [200,'ok','Lịch giảng dạy',Timetable::listing($u,$_GET,null,true)];}];
 if($path==='/api/timetables/me/today')return ['GET'=>static function()use($auth): array {$day=(new DateTimeImmutable('now',new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d');return [200,'ok','Lịch hôm nay',Timetable::listing($auth(),['from'=>$day,'to'=>$day])];}];
 if($path==='/api/timetables/me/next-lesson')return ['GET'=>static fn()=>[200,'ok','Tiết tiếp theo',['item'=>Timetable::next($auth())]]];
 if(preg_match('#^/api/guardians/me/students/([1-9][0-9]{0,17})/timetable$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Lịch học của con',Timetable::listing($auth(),$_GET,(int)$m[1])]];
 if(preg_match('#^/api/classes/([1-9][0-9]{0,17})/timetable$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Lịch lớp',Timetable::listing($auth(),array_merge($_GET,['class_id'=>(string)$m[1]]))]];
 if(preg_match('#^/api/rooms/([1-9][0-9]{0,17})/timetable$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Lịch phòng',Timetable::listing($auth(),array_merge($_GET,['room_id'=>(string)$m[1]]))]];
 if(preg_match('#^/api/timetables/([1-9][0-9]{0,17})/publish$#D',$path,$m))return ['POST'=>static function()use($write,$input,$m): array {$u=$write();$body=$input();if($body)throw new HttpException(400,'VALIDATION_ERROR');return [200,'ok','Đã công bố',['item'=>Timetable::publish($u,(int)$m[1])]];}];
 if(preg_match('#^/api/timetables/([1-9][0-9]{0,17})$#D',$path,$m))return ['GET'=>static fn()=>[200,'ok','Chi tiết',['item'=>Timetable::one($auth(),(int)$m[1])]],'PATCH'=>static fn()=>[200,'ok','Đã cập nhật',['item'=>Timetable::update($write(),(int)$m[1],$input())]]];
 return [];
};
