const {spawnSync}=require('node:child_process');
const crypto=require('node:crypto');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const tag=crypto.randomBytes(6).toString('hex');
const pass=crypto.randomBytes(20).toString('hex');
const prefix='D8-'+tag.toUpperCase();
const fixture=path.join(__dirname,'day-08-fixture.php');
const isolated=/^thpt_tmp_[a-f0-9]{24}$/.test(process.env.THPT_DB_DATABASE||'');
const env={...process.env,THPT_DB_DATABASE:isolated?process.env.THPT_DB_DATABASE:'thpt_day06_test'};
const firstPort=isolated?Number(process.env.THPT_TEST_PORT):18008,secondPort=isolated?Number(process.env.THPT_TEST_PORT_2):18009;
let stage='setup',count=0,created=false;
function cli(action,extra={}) {
  const r=spawnSync(process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe',[fixture],{input:JSON.stringify({tag,password:pass,action,...extra}),env});
  if(r.status!==0)throw Error('fixture '+action+' failed');
}
class Client {
  constructor(port=firstPort){this.cookie='';this.port=port}
  async request(route,method='GET',body,csrf=true){
    let token;
    if(method!=='GET'&&csrf) token=(await this.request('/api/auth/csrf')).data.csrf_token;
    const headers={};if(this.cookie)headers.Cookie=this.cookie;
    if(token)headers['X-CSRF-Token']=token;
    if(body!==undefined)headers['Content-Type']='application/json';
    const r=await fetch('http://127.0.0.1:'+this.port+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
    const cookie=r.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];
    let data;try{data=await r.json()}catch{throw Error('non-JSON response')}
    return {...data,statusCode:r.status,code:data.data?.code};
  }
  async login(role){
    const r=await this.request('/api/auth/login','POST',{username:'d8-'+tag+'-'+role,password:pass});
    if(r.status!=='ok' || !r.data?.user)throw Error('login '+role+' failed');
  }
}
function check(label,value) {assert.ok(value,label);console.log('PASS '+label);count++;}
function status(r,s,code) {return r.statusCode===s && (!code||r.code===code)}
(async()=>{
  cli('create');created=true;
  const academic=new Client(),academic2=new Client(secondPort),student=new Client(),management=new Client(),anon=new Client(),custom=new Client(),pending=new Client();
  stage='authentication';
  check('anonymous denied',status(await anon.request('/api/academic-years'),401));
  await academic.login('ACADEMIC_AFFAIRS');await academic2.login('ACADEMIC_AFFAIRS');await student.login('STUDENT');await management.login('MANAGEMENT');
  await custom.login('CUSTOM');
  check('custom database permission initially allows read',status(await custom.request('/api/subjects'),200));
  cli('revoke');
  check('revoked permission takes effect without new session',status(await custom.request('/api/subjects'),403,'FORBIDDEN'));
  const pendingLogin=await pending.request('/api/auth/login','POST',{username:'d8-'+tag+'-PENDING',password:pass});
  check('2FA fixture waits for OTP',pendingLogin.statusCode===200&&pendingLogin.data.pending===true);
  check('2FA pending user cannot read catalogs',status(await pending.request('/api/rooms'),401));
  const capabilities=await academic.request('/api/catalog/capabilities');
  check('database capability write granted',capabilities.data.permissions.includes('CATALOG_WRITE'));
  check('student denied mutation',status(await student.request('/api/subjects','POST',{code:prefix,name:'A'}),403));
  check('management denied mutation',status(await management.request('/api/subjects','POST',{code:prefix,name:'A'}),403));
  check('CSRF missing denied',status(await academic.request('/api/subjects','POST',{code:prefix,name:'A'},false),403));
  const randomYear=2200+parseInt(tag.slice(0,4),16)%400;
  const first={code:prefix+'-Y1',name:'Năm thử',starts_on:randomYear+'-01-01',ends_on:randomYear+'-12-31',status:'active'};
  const second={code:prefix+'-Y2',name:'Năm sau',starts_on:(randomYear+1)+'-01-01',ends_on:(randomYear+1)+'-12-31',status:'active'};
  stage='academic year';
  let r=await academic.request('/api/academic-years','POST',first);
  if(r.statusCode!==201) console.log('Create year HTTP '+r.statusCode+' '+r.code);
  check('create year',status(r,201));const y1=r.data.item.id;
  r=await academic.request('/api/academic-years','POST',second);
  check('create next year',status(r,201));const y2=r.data.item.id;
  check('duplicate year code rejected',status(await academic.request('/api/academic-years','POST',{...second,starts_on:(randomYear+2)+'-01-01',ends_on:(randomYear+2)+'-12-31'}),409,'DUPLICATE_CODE'));
  check('overlap year rejected',status(await academic.request('/api/academic-years','POST',{...first,code:prefix+'-YX'}),409,'DATE_OVERLAP'));
  check('equal year dates rejected',status(await academic.request('/api/academic-years','POST',{...first,code:prefix+'-YY',ends_on:first.starts_on}),422,'DATE_RANGE'));
  check('year detail',status(await academic.request('/api/academic-years/'+y1),200));
  check('year edit',status(await academic.request('/api/academic-years/'+y1,'PATCH',{name:'Năm thử đã sửa'}),200));
  r=await academic.request('/api/academic-years?search='+prefix+'&page=1&per_page=1&sort=code&direction=desc');
  check('search pagination sort and summary',r.statusCode===200&&r.data.items.length===1&&r.data.pagination.total===2&&r.data.summary.total===2&&r.data.pagination.total_pages===2);
  check('invalid sort rejected',status(await academic.request('/api/academic-years?sort=DROP'),400,'INVALID_FILTER'));
  check('invalid method 405',status(await academic.request('/api/academic-years/'+y1,'DELETE'),405));
  stage='semester';
  const sem={academic_year_id:y1,number:1,name:'Học kỳ I',starts_on:randomYear+'-01-01',ends_on:randomYear+'-05-31',status:'active'};
  r=await academic.request('/api/semesters','POST',sem);check('create semester',status(r,201));const sem1=r.data.item.id;
  check('semester outside year rejected',status(await academic.request('/api/semesters','POST',{...sem,number:2,starts_on:(randomYear+1)+'-01-01',ends_on:(randomYear+1)+'-02-01'}),422,'DATE_RANGE'));
  check('semester overlap rejected',status(await academic.request('/api/semesters','POST',{...sem,number:2}),409,'DATE_OVERLAP'));
  check('duplicate semester number rejected',status(await academic.request('/api/semesters','POST',{...sem,starts_on:randomYear+'-06-01',ends_on:randomYear+'-11-01'}),409,'DUPLICATE_CODE'));
  check('year shrink cannot orphan semester',status(await academic.request('/api/academic-years/'+y1,'PATCH',{ends_on:randomYear+'-03-01'}),409,'RELATED_DATA'));
  check('year select current',status(await academic.request('/api/academic-years/'+y1+'/activate','POST',{}),200));
  check('semester select current',status(await academic.request('/api/semesters/'+sem1+'/activate','POST',{}),200));
  check('current semester cannot move to another year',status(await academic.request('/api/semesters/'+sem1,'PATCH',{academic_year_id:y2}),409,'RELATED_DATA'));
  r=await student.request('/api/catalog/current');
  check('current endpoint accessible for student',r.statusCode===200&&r.data.year.id===y1&&r.data.semester.id===sem1);
  check('change year clears old semester',status(await academic.request('/api/academic-years/'+y2+'/activate','POST',{}),200)&&(await student.request('/api/catalog/current')).data.semester===null);
  check('semester cannot activate in non-current year',status(await academic.request('/api/semesters/'+sem1+'/activate','POST',{}),409,'CURRENT_CONFLICT'));
  stage='concurrent activation';
  const simultaneous=await Promise.all([
    academic.request('/api/academic-years/'+y1+'/activate','POST',{}),
    academic2.request('/api/academic-years/'+y2+'/activate','POST',{}),
  ]);
  check('two concurrent HTTP activations both complete',simultaneous.every(x=>x.statusCode===200));
  r=await academic.request('/api/catalog/current');
  check('two concurrent activations serialize to one year',r.statusCode===200&&[y1,y2].includes(r.data.year.id));
  stage='subjects';
  const sub={code:prefix+'-TOAN',name:'  Toán   học ',name_en:'Math',description:'Mô tả',is_active:true};
  r=await academic.request('/api/subjects','POST',sub);check('create subject normalized',r.statusCode===201&&r.data.item.name==='Toán học');const subject=r.data.item.id;
  check('empty subject name rejected',status(await academic.request('/api/subjects','POST',{...sub,code:prefix+'-EMPTY',name:' '}),422,'VALIDATION_ERROR'));
  check('subject duplicate rejected',status(await academic.request('/api/subjects','POST',sub),409,'DUPLICATE_CODE'));
  check('subject detail',status(await academic.request('/api/subjects/'+subject),200));
  check('subject archive',status(await academic.request('/api/subjects/'+subject,'PATCH',{is_active:false}),200));
  check('inactive subject hidden for student',status(await student.request('/api/subjects/'+subject),404,'NOT_FOUND'));
  r=await academic.request('/api/subjects?search='+prefix+'&status=inactive');check('filter inactive subject',r.statusCode===200&&r.data.items.some(x=>x.id===subject));
  stage='rooms';
  const room={code:prefix+'-A1',name:'Phòng A',building:'A',floor:1,capacity:40,room_type:'general',status:'active',description:''};
  r=await academic.request('/api/rooms','POST',room);check('create room',status(r,201));const rid=r.data.item.id;
  check('invalid capacity rejected',status(await academic.request('/api/rooms','POST',{...room,code:prefix+'-BAD',capacity:0}),422,'VALIDATION_ERROR'));
  check('room maintenance update',status(await academic.request('/api/rooms/'+rid,'PATCH',{status:'maintenance'}),200));
  check('maintenance room hidden for student',status(await student.request('/api/rooms/'+rid),404,'NOT_FOUND'));
  r=await academic.request('/api/rooms?search='+prefix+'&status=maintenance&room_type=general');
  check('filter rooms type and status',r.statusCode===200&&r.data.items.some(x=>x.id===rid));
  stage='references and lifecycle';
  cli('add-class',{year:y1});
  check('hard delete blocked with reference',status(await academic.request('/api/academic-years/'+y1,'DELETE'),405));
  check('archive referenced year keeps data',status(await academic.request('/api/academic-years/'+y1,'PATCH',{status:'archived'}),200));
  check('referenced year still readable',status(await academic.request('/api/academic-years/'+y1),200));
  check('inactive year hidden for student',status(await student.request('/api/academic-years/'+y1),404,'NOT_FOUND'));
  check('archived year cannot be activated',status(await academic.request('/api/academic-years/'+y1+'/activate','POST',{}),409,'CURRENT_CONFLICT'));
  console.log('TOTAL '+count+' checks PASS (test database, synthetic records)');
})().catch(e=>{console.error('FAIL '+stage+': '+e.message);process.exitCode=1}).finally(()=>{
  if(created){try{
    cli('cleanup');
    const mail=path.join(__dirname,'../storage/private/day06-test-mailbox',crypto.createHash('sha256').update('d6-'+tag+'@example.invalid').digest('hex'));
    if(fs.existsSync(mail))fs.unlinkSync(mail);
    console.log('Fixture cleanup complete');
  }catch{console.error('Fixture cleanup failed');process.exitCode=1}}
});
