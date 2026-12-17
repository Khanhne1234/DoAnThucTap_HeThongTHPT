const {spawnSync}=require('node:child_process');
const crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict');
const tag=crypto.randomBytes(6).toString('hex'),pass=crypto.randomBytes(20).toString('hex'),prefix='D9-'+tag.toUpperCase();
if (process.env.APP_ENV !== 'test' || !/^thpt_tmp_[a-f0-9]{24}$/.test(process.env.THPT_DB_DATABASE || '')) throw Error('Run with test-db-run.php and day-08-10-isolated.cjs');

const env={...process.env},port=Number(process.env.THPT_TEST_PORT);let count=0,stage='setup',created=false;
function cli(action){let r=spawnSync(process.env.THPT_TEST_PHP||'C:/xampp1/php/php.exe',[path.join(__dirname,'day-09-fixture.php')],{input:JSON.stringify({tag,password:pass,action}),env});if(r.status!==0) throw Error('fixture '+action+' failed');}
class Client {
 constructor(){this.cookie='';}
 async request(route,method='GET',body,csrf=true) {let token;if(method!=='GET'&&csrf)token=(await this.request('/api/auth/csrf')).data.csrf_token;
  const headers={};if(this.cookie)headers.Cookie=this.cookie;if(token)headers['X-CSRF-Token']=token;if(body!==undefined)headers['Content-Type']='application/json';
  const r=await fetch('http://127.0.0.1:'+port+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const cookie=r.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];const j=await r.json();return {...j,statusCode:r.status,code:j.data?.code}; }
 async login(role){const r=await this.request('/api/auth/login','POST',{username:'d9-'+tag+'-'+role,password:pass});if(r.statusCode!==200||!r.data?.user)throw Error('login '+role);}
}
function check(label,condition){assert.ok(condition,label);console.log('PASS '+label);count++;}
const is=(r,status,code)=>r.statusCode===status&&(!code||r.code===code);
(async()=>{cli('create');created=true;const anon=new Client(),academic=new Client(),management=new Client(),teacher=new Client(),other=new Client(),student=new Client(),guardian=new Client();
 check('anonymous 401',is(await anon.request('/api/teachers'),401));
 for(const [c,r] of [[academic,'ACADEMIC_AFFAIRS'],[management,'MANAGEMENT'],[teacher,'SUBJECT_TEACHER'],[other,'HOMEROOM_TEACHER'],[student,'STUDENT'],[guardian,'GUARDIAN']])await c.login(r);
 check('student forbidden',is(await student.request('/api/teachers'),403));check('guardian forbidden',is(await guardian.request('/api/teachers/1'),403));
 check('teacher cannot list staff',is(await teacher.request('/api/teachers'),403));check('management cannot write',is(await management.request('/api/teachers','POST',{code:prefix,full_name:'A'}),403));
 check('csrf required',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A'},false),403));
 check('subject not teacher role invalid',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A',account_username:'d9-'+tag+'-STUDENT'}),422,'ACCOUNT_INVALID'));
 check('blank name invalid',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:' '}),422));
 check('invalid email rejected',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A',email:'not email'}),422));
 check('invalid birth date rejected',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A',date_of_birth:'2999-01-01'}),422));
 const today=new Date();const localToday=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 check('birth date today rejected',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A',date_of_birth:localToday}),422));
 check('unsafe avatar rejected',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A',avatar_url:'javascript:alert(1)'}),422));
 check('invalid subject rejected',is(await academic.request('/api/teachers','POST',{code:prefix,full_name:'A',main_subject_id:99999999}),422));
 const teacherUsername='d9-'+tag+'-SUBJECT_TEACHER';
 let r=await academic.request('/api/teachers','POST',{code:prefix+'-A',full_name:'  Nguyễn   Văn A ',email:'demo@example.invalid',account_username:teacherUsername,address:'Địa chỉ riêng',status:'active'});
 if(r.statusCode!==201)console.log('create status '+r.statusCode+' '+r.code);check('create profile',is(r,201));const id=r.data.item.id;
 check('normalized full name',r.data.item.full_name==='Nguyễn Văn A');check('role read from account',r.data.item.roles.includes('SUBJECT_TEACHER'));
 check('duplicate code rejected',is(await academic.request('/api/teachers','POST',{code:prefix+'-A',full_name:'A'}),409,'DUPLICATE_CODE'));
 check('duplicate account rejected',is(await academic.request('/api/teachers','POST',{code:prefix+'-B',full_name:'B',account_username:teacherUsername}),409,'ACCOUNT_ALREADY_LINKED'));
 check('own profile',is(await teacher.request('/api/teachers/me'),200)&&(await teacher.request('/api/teachers/me')).data.item.id===id);
 check('teacher cannot access others without profile',is(await other.request('/api/teachers/'+id),403));check('student cannot access detail',is(await student.request('/api/teachers/'+id),403));
 const subjectResult=await academic.request('/api/subjects?search='+prefix);const subjectId=subjectResult.data.items[0].id;
 r=await academic.request('/api/teachers','POST',{code:prefix+'-B',full_name:'Giáo viên B',account_username:'d9-'+tag+'-HOMEROOM_TEACHER',main_subject_id:subjectId,department:'Toán'});
 check('create second linked profile',is(r,201));const otherId=r.data.item.id;
 check('teacher cannot access another profile',is(await other.request('/api/teachers/'+id),403));
 check('other teacher sees only own profile',is(await other.request('/api/teachers/me'),200)&&(await other.request('/api/teachers/me')).data.item.id===otherId);
 r=await academic.request('/api/teachers?subject_id='+subjectId+'&department=To%C3%A1n');check('subject and department filter',is(r,200)&&r.data.pagination.total===1&&r.data.items[0].id===otherId);
 r=await academic.request('/api/teachers?search='+prefix+'&page=2&per_page=1&sort=code&direction=asc');check('pagination second page',is(r,200)&&r.data.pagination.total===2&&r.data.items.length===1&&r.data.items[0].id===otherId);
 check('detail 404',is(await academic.request('/api/teachers/999999999'),404));
 check('management can detail',is(await management.request('/api/teachers/'+id),200));
 r=await academic.request('/api/teachers/'+id,'PATCH',{qualification:'Cử nhân',status:'on_leave'});check('edit profile',is(r,200)&&r.data.item.qualification==='Cử nhân');
 r=await academic.request('/api/teachers?search='+prefix+'&status=on_leave&page=1&per_page=1&sort=code');
 check('filter/search/pagination',is(r,200)&&r.data.items.length===1&&r.data.summary.on_leave===1);
 check('list omits private fields',!('address' in r.data.items[0])&&!('date_of_birth' in r.data.items[0])&&!('professional_notes' in r.data.items[0])&&!('account_username' in r.data.items[0]));
 check('list never exposes credentials',!JSON.stringify(r).includes('password_hash'));
 check('statistics route',is(await management.request('/api/teachers/statistics'),200));
 check('status update',is(await academic.request('/api/teachers/'+id+'/status','PATCH',{status:'inactive'}),200));
 check('invalid status rejected',is(await academic.request('/api/teachers/'+id+'/status','PATCH',{status:'unknown'}),422));
 check('no hard delete',is(await academic.request('/api/teachers/'+id,'DELETE'),405));
 check('linked username cleared explicitly',is(await academic.request('/api/teachers/'+id,'PATCH',{account_username:null}),200)&&(await academic.request('/api/teachers/'+id)).data.item.account_username===null);
 check('me no longer linked',is(await teacher.request('/api/teachers/me'),404));
 console.log('TOTAL '+count+' PASS');
})().catch(e=>{console.error('FAIL '+stage+' '+e.message);process.exitCode=1}).finally(()=>{if(created){try{cli('cleanup');console.log('Fixture cleanup complete');}catch{console.error('Fixture cleanup failed');process.exitCode=1;}}});
