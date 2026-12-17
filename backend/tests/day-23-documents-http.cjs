const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const path=require('node:path');
const {isTemporary,startServers}=require('./day-11-13-isolation.cjs');
assert.ok(isTemporary(),'Use test-db-run.php');
const tag=randomBytes(6).toString('hex'),password=randomBytes(18).toString('hex');
const php=process.env.THPT_TEST_PHP||'C:/xampp1/php/php.exe';
const f=spawnSync(php,[path.join(__dirname,'day-12-fixture.php')],{input:JSON.stringify({action:'create',tag,password}),encoding:'utf8'});assert.equal(f.status,0,f.stderr||f.stdout);
class Client {
  constructor(port){this.base='http://127.0.0.1:'+port;this.cookie='';}
  async request(url,method='GET',body){let token;if(method!=='GET')token=(await this.request('/api/auth/csrf')).data.csrf_token;const headers={};if(this.cookie)headers.Cookie=this.cookie;if(token){headers['X-CSRF-Token']=token;headers['Content-Type']='application/json';}const r=await fetch(this.base+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const c=r.headers.get('set-cookie');if(c)this.cookie=c.split(';')[0];return {http:r.status,...await r.json()};}
  async login(role){const response=await this.request('/api/auth/login','POST',{username:'d12-'+tag+'-'+role,password});assert.equal(response.http,200,role+' '+JSON.stringify(response));}
}
let n=0;function check(label,condition){assert.ok(condition,label);n++;console.log('PASS '+label);}
async function main(){const [server]=await startServers(process.env,1);try{
  const academic=new Client(server.testPort),student=new Client(server.testPort),parent=new Client(server.testPort),teacher=new Client(server.testPort);
  for(const [c,r] of [[academic,'ACADEMIC_AFFAIRS'],[student,'STUDENT'],[parent,'GUARDIAN'],[teacher,'SUBJECT_TEACHER']])await c.login(r);
  const root='/api/documents',manage=root+'/manage';
  const doc={title:'Nội quy học sinh',type:'rules',audience:'family',content:'Mẫu minh họa bản 1',effective_from:null,effective_to:null};
  check('student cannot manage documents',(await student.request(manage)).http===403);
  const created=await academic.request(manage,'POST',doc);assert.equal(created.http,200,JSON.stringify(created));const id=created.data.item.id,v1=created.data.item.versions[0].id;
  check('draft hidden in list and direct URL',(await student.request(root)).data.items.length===0&&(await student.request(root+'/'+id)).http===404);
  check('student cannot publish',(await student.request(manage+'/'+id+'/versions/'+v1+'/publish','POST',{revision:1})).http===403);
  check('academic publishes v1',(await academic.request(manage+'/'+id+'/versions/'+v1+'/publish','POST',{revision:1})).http===200);
  check('student and parent see released family v1',(await student.request(root+'/'+id)).data.item.version===1&&(await parent.request(root+'/'+id)).data.item.content===doc.content);
  check('staff outside audience denied direct link',(await teacher.request(root+'/'+id)).http===404);
  check('Vietnamese search and type filtering',(await student.request(root+'?search='+encodeURIComponent('NỘI QUY')+'&type=rules')).data.items.length===1&&(await student.request(root+'?type=other')).data.items.length===0);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const future=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  const v2data={...doc,title:'Nội quy bản 2',content:'Mẫu minh họa bản 2',effective_from:future};
  const draft=await academic.request(manage+'/'+id+'/versions','POST',v2data);assert.equal(draft.http,200,JSON.stringify(draft));const v2=draft.data.item.versions[0].id;
  check('draft v2 does not replace effective v1',(await student.request(root+'/'+id)).data.item.version===1);
  check('only one draft allowed',(await academic.request(manage+'/'+id+'/versions','POST',v2data)).http===409);
  const edit=await academic.request(manage+'/'+id+'/versions/'+v2,'PUT',{...v2data,content:'Đã sửa bản 2',revision:1});
  check('draft revision updates',edit.http===200&&edit.data.item.versions[0].revision===2);
  check('stale revision is rejected',(await academic.request(manage+'/'+id+'/versions/'+v2,'PUT',{...v2data,revision:1})).http===409);
  check('future v2 publication keeps effective v1',(await academic.request(manage+'/'+id+'/versions/'+v2+'/publish','POST',{revision:2})).http===200&&(await student.request(root+'/'+id)).data.item.version===1);
  check('published version is immutable',(await academic.request(manage+'/'+id+'/versions/'+v1,'PUT',{...doc,revision:1})).http===409);
  const v3data={...doc,audience:'staff',title:'Bản nhân sự',content:'Văn bản nội bộ'};const v3create=await academic.request(manage+'/'+id+'/versions','POST',v3data);const v3=v3create.data.item.versions[0].id;
  assert.equal((await academic.request(manage+'/'+id+'/versions/'+v3+'/publish','POST',{revision:1})).http,200);
  check('new effective version revokes previous family access rather than fallback',(await student.request(root+'/'+id)).http===404&&!(await student.request(root)).data.items.some(x=>x.id===id));
  check('staff sees current v3',(await teacher.request(root+'/'+id)).data.item.version===3);
  check('management keeps complete version history',(await academic.request(manage+'/'+id)).data.item.versions.length===3);
  check('invalid effective dates rejected',(await academic.request(manage,'POST',{...doc,effective_from:'2026-12-31',effective_to:'2026-01-01'})).http===422);
  const past=new Date(Date.parse(today+'T12:00:00Z')-86400000).toISOString().slice(0,10);
  const v4=await academic.request(manage+'/'+id+'/versions','POST',{...doc,audience:'family',effective_to:past});
  assert.equal((await academic.request(manage+'/'+id+'/versions/'+v4.data.item.versions[0].id+'/publish','POST',{revision:1})).http,200);
  check('expired newer version does not revive superseded audience',(await student.request(root+'/'+id)).http===404&&(await teacher.request(root+'/'+id)).http===404);
  const archive=await academic.request(manage+'/'+id+'/archive','POST',{});const archivedRead=await teacher.request(root+'/'+id);assert.equal(archive.http,200,JSON.stringify(archive));check('archive removes current document from readers',archivedRead.http===404);
  console.log('TOTAL '+n+' document HTTP checks PASS');
}finally{server.kill();}}
main().catch(e=>{console.error(e);process.exitCode=1;});
