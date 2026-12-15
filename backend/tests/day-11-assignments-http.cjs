// Uses only thpt_day11_assign_test and synthetic records. Run against port 18024.
const {spawnSync}=require('node:child_process');const crypto=require('node:crypto');const path=require('node:path');const assert=require('node:assert/strict');
const {isTemporary,startServers}=require('./day-11-13-isolation.cjs');
const temporary=isTemporary();let servers=[],portOne=18024,portTwo=18031;
const tag=crypto.randomBytes(6).toString('hex'),pass=crypto.randomBytes(24).toString('hex');const env={...process.env,THPT_DB_DATABASE:temporary?process.env.THPT_DB_DATABASE:'thpt_day11_assign_test'};let made=false,count=0;
function fixture(action){const r=spawnSync(process.env.THPT_TEST_PHP||'C:/xampp1/php/php.exe',[path.join(__dirname,'day-11-assign-fixture.php')],{input:JSON.stringify({action,tag,password:pass}),env,encoding:'utf8'});if(r.status!==0)throw Error('fixture '+action+' failed');return JSON.parse(r.stdout)}
class Client {constructor(){this.cookie=''}async req(url,method='GET',body,csrf=true){let token;if(method!=='GET'&&csrf)token=(await this.req('/api/auth/csrf')).data.csrf_token;const headers={};if(this.cookie)headers.Cookie=this.cookie;if(token)headers['X-CSRF-Token']=token;if(body!==undefined)headers['Content-Type']='application/json';const r=await fetch('http://127.0.0.1:'+portOne+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const c=r.headers.get('set-cookie');if(c)this.cookie=c.split(';')[0];const j=await r.json();return {...j,http:r.status,code:j.data?.code}}async login(role){const r=await this.req('/api/auth/login','POST',{username:'d11a-'+tag+'-'+role,password:pass});assert.equal(r.http,200);}}
function check(label,condition){assert.ok(condition,label);count++;console.log('PASS '+label)}
(async()=>{if(temporary){servers=await startServers(env,1);portOne=servers[0].testPort;}const f=fixture('create');made=true;const a=new Client(),m=new Client(),sub=new Client(),home=new Client(),other=new Client(),student=new Client(),guardian=new Client(),anon=new Client();for(const [c,r] of [[a,'ACADEMIC_AFFAIRS'],[m,'MANAGEMENT'],[sub,'SUBJECT_TEACHER'],[home,'HOMEROOM_TEACHER'],[other,'HOMEROOM2'],[student,'STUDENT'],[guardian,'GUARDIAN']])await c.login(r);
 const year=new Date().getFullYear(), start=year+'-01-01',end=year+'-12-31';const today=new Date(), tomorrow=new Date(today.getTime()+86400000).toISOString().slice(0,10),yesterday=new Date(today.getTime()-86400000).toISOString().slice(0,10);
 check('unauthenticated 401',(await anon.req('/api/teaching-assignments')).http===401);
 check('legacy assignment scopes subject teacher to student',(await sub.req('/api/students/'+f.student)).http===200);
 check('legacy assignment permits access probe',(await sub.req('/api/auth/access?action=teaching_assignment&id='+f.assignment)).http===200);
 check('scoped enrollment list includes current pupil',(await sub.req('/api/enrollments?student_id='+f.student)).data.items.some(x=>x.student_id===f.student));
 fixture('expire_enrollment');
 check('scoped enrollment list hides expired pupil',(await sub.req('/api/enrollments?student_id='+f.student)).data.items.length===0);
 check('expired enrollment revokes student profile',(await sub.req('/api/students/'+f.student)).http===403);
 fixture('restore_enrollment');
 check('student cannot list all assignments',(await student.req('/api/teaching-assignments')).http===403);
 const body={teacher_id:f.teachers.SUBJECT_TEACHER,class_id:f.classes.A,subject_id:f.subject,semester_id:f.semester,starts_on:start,ends_on:end,is_active:true};
 check('management write denied',(await m.req('/api/teaching-assignments','POST',body)).http===403);
 check('CSRF required',(await a.req('/api/teaching-assignments','POST',body,false)).http===403);
 check('assignment overlap rejected',(await a.req('/api/teaching-assignments','POST',body)).http===409);
 check('wrong subject role rejected',(await a.req('/api/teaching-assignments','POST',{...body,class_id:f.classes.B,teacher_id:f.teachers.HOMEROOM_TEACHER})).http===422);
 check('teacher not qualified for subject rejected',(await a.req('/api/teaching-assignments','POST',{...body,class_id:f.classes.B,subject_id:f.otherSubject})).http===422);
 check('semester in another school year rejected',(await a.req('/api/teaching-assignments','POST',{...body,class_id:f.classes.B,semester_id:f.semester2})).http===422);
 check('date outside semester rejected',(await a.req('/api/teaching-assignments','POST',{...body,class_id:f.classes.B,starts_on:(year-1)+'-12-01'})).http===422);
 check('new teaching assignment',(await a.req('/api/teaching-assignments','POST',{...body,class_id:f.classes.B})).http===201);
 check('future date update',(await a.req('/api/teaching-assignments/'+f.assignment,'PATCH',{starts_on:tomorrow})).http===200);
 check('future date revokes student detail scope',(await sub.req('/api/students/'+f.student)).http===403);
 check('future date revokes class scope',(await sub.req('/api/classes/'+f.classes.A)).http===403);
 check('future date revokes teaching access probe',(await sub.req('/api/auth/access?action=teaching_assignment&id='+f.assignment)).http===403);
 check('future assignment hidden in my list',!(await sub.req('/api/teachers/me/assignments')).data.items.some(x=>x.id===f.assignment));
 check('restore start update',(await a.req('/api/teaching-assignments/'+f.assignment,'PATCH',{starts_on:start,ends_on:yesterday})).http===200);
 check('past date revokes student scope',(await sub.req('/api/students/'+f.student)).http===403);
 check('past date revokes class scope',(await sub.req('/api/classes/'+f.classes.A)).http===403);
 check('past date revokes access probe',(await sub.req('/api/auth/access?action=teaching_assignment&id='+f.assignment)).http===403);
 check('restore assignment',(await a.req('/api/teaching-assignments/'+f.assignment,'PATCH',{ends_on:end})).http===200);
 check('student can see class teachers',(await student.req('/api/classes/'+f.classes.A+'/teachers')).http===200);
 check('guardian can see child class teachers',(await guardian.req('/api/classes/'+f.classes.A+'/teachers')).http===200);
 check('student cannot see unrelated class teachers',(await student.req('/api/classes/'+f.classes.B+'/teachers')).http===403);
 check('teacher cannot assign homeroom',(await home.req('/api/classes/'+f.classes.A+'/homeroom','POST',{teacher_id:f.teachers.HOMEROOM_TEACHER,starts_on:start})).http===403);
 check('subject teacher cannot be assigned homeroom',(await a.req('/api/classes/'+f.classes.A+'/homeroom','POST',{teacher_id:f.teachers.SUBJECT_TEACHER,starts_on:start})).http===422);
 check('assign homeroom',(await a.req('/api/classes/'+f.classes.A+'/homeroom','POST',{teacher_id:f.teachers.HOMEROOM_TEACHER,starts_on:start})).http===201);
 check('homeroom sees current student',(await home.req('/api/students/'+f.student)).http===200);
 check('schedule homeroom replacement',(await a.req('/api/classes/'+f.classes.A+'/homeroom','POST',{teacher_id:f.teachers.HOMEROOM2,starts_on:tomorrow})).http===201);
 check('future homeroom cannot see student',(await other.req('/api/students/'+f.student)).http===403);
 check('old homeroom retains access today',(await home.req('/api/students/'+f.student)).http===200);
 if (today.getMonth()!==0 || today.getDate()!==1) {
  const before=await a.req('/api/enrollments?student_id='+f.student+'&class_id='+f.classes.A);
  const id=before.data.items[0].enrollment_id, date=today.toISOString().slice(0,10);
  check('transfer changes class today',(await a.req('/api/enrollments/'+id+'/transfer','POST',{class_id:f.classes.B,starts_on:date,reason:'Fixture transfer'})).http===200);
  check('old homeroom loses transferred pupil',(await home.req('/api/students/'+f.student)).http===403);
  check('guardian may see new class',(await guardian.req('/api/classes/'+f.classes.B)).http===200);
  check('guardian cannot read class roster',(await guardian.req('/api/classes/'+f.classes.B+'/students')).http===403);
 }
 check('history preserved',(await a.req('/api/classes/'+f.classes.A+'/homeroom')).data.items.length===2);
 check('missing class 404',(await a.req('/api/classes/99999999/homeroom','POST',{teacher_id:f.teachers.HOMEROOM2,starts_on:start})).http===404);
 console.log('TOTAL '+count+' PASS');
})().catch(e=>{console.error('FAIL '+e.message);process.exitCode=1}).finally(()=>{if(made){try{fixture('cleanup');console.log('Fixture cleanup complete')}catch(e){console.error('Cleanup failed');process.exitCode=1}}servers.forEach(server=>server.kill());});
