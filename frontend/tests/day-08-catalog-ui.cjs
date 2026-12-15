// TEST ONLY: thpt_day06_test must be disposable and exclusively available; never point this script at a production database.
﻿const {spawn,spawnSync}=require('node:child_process');
const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=(process.env.THPT_PLAYWRIGHT_PACKAGE ? createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright') : require('playwright'));
const root=path.resolve(__dirname,'../..'),backend=path.join(root,'backend'),frontend=path.join(root,'frontend');
const isolated=/^thpt_tmp_[a-f0-9]{24}$/.test(process.env.THPT_DB_DATABASE||'');
const out=process.env.THPT_EVIDENCE_DIRECTORY || (isolated ? path.join(require('node:os').tmpdir(),'thpt-isolated-ui-evidence',process.env.THPT_DB_DATABASE) : path.join(root,'docs/progress/day-08/giao-dien'));fs.mkdirSync(out,{recursive:true});
const tag=crypto.randomBytes(6).toString('hex'),pass=crypto.randomBytes(24).toString('hex'), prefix='D8-'+tag.toUpperCase();
const backendPort=isolated?Number(process.env.THPT_TEST_PORT):18018,vitePort=isolated?Number(process.env.THPT_TEST_UI_PORT):5174,base='http://127.0.0.1:'+vitePort;const env={...process.env,THPT_DB_DATABASE:isolated?process.env.THPT_DB_DATABASE:'thpt_day06_test'};let server,vite,browser,created=false;
const fixtureFile=path.join(backend,'tests','day-08-ui-fixture-'+tag+'.local.php');
let fixtureSource=fs.readFileSync(path.join(backend,'tests','day-08-fixture.php'),'utf8').replace("['ACADEMIC_AFFAIRS','MANAGEMENT','STUDENT']", "['ACADEMIC_AFFAIRS','MANAGEMENT','STUDENT','GUARDIAN','SUBJECT_TEACHER','HOMEROOM_TEACHER']");
fixtureSource=fixtureSource.replace("    $custom='D8ROLE'", "    run($db,'INSERT INTO users(username,password_hash,is_active) VALUES(?,?,1)',['d8-'.$tag.'-TEACHER',password_hash($in['password'],PASSWORD_DEFAULT)]);\n    $dualId=$db->lastInsertId();\n    run($db,\"INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER')\",[$dualId]);\n    $custom='D8ROLE'");
fs.writeFileSync(fixtureFile,fixtureSource);
function fixture(action){let r=spawnSync((process.env.THPT_PHP || 'C:/xampp1/php/php.exe'),[fixtureFile],{input:JSON.stringify({action,tag,password:pass}),env});if(r.status!==0)throw Error('fixture '+action+' failed');}
async function waitFor(url){for(let i=0;i<50;i++){try{await fetch(url);return}catch{}await new Promise(r=>setTimeout(r,300))}throw Error('server unavailable')}
async function auth(ctx,role){const req=ctx.request;let r=await req.get(base+'/api/auth/csrf');let token=(await r.json()).data.csrf_token;r=await req.post(base+'/api/auth/login',{headers:{'X-CSRF-Token':token},data:{username:'d8-'+tag+'-'+role,password:pass}});if(!r.ok())throw Error('login '+role+' HTTP '+r.status())}
async function api(ctx,url,body){const req=ctx.request;let r=await req.get(base+'/api/auth/csrf');let token=(await r.json()).data.csrf_token;r=await req.post(base+'/api/'+url,{headers:{'X-CSRF-Token':token},data:body});let data=await r.json();if(!r.ok())throw Error(url+' HTTP '+r.status()+' '+data.data?.code);return data.data.item}
async function shot(page,name){await page.screenshot({path:path.join(out,name),fullPage:true});console.log('SCREEN '+name)}
async function ready(page,url){await page.goto(base+''+url,{waitUntil:'domcontentloaded'});await page.locator('.catalog-table-wrap').waitFor({timeout:15000});}
async function requireFree(port){await new Promise((resolve,reject)=>{const net=require('node:net');const check=net.createServer();check.once('error',()=>reject(new Error('Test port '+port+' is already in use')));check.listen(port,'127.0.0.1',()=>check.close(resolve));});}
(async()=>{try{
 await requireFree(backendPort);await requireFree(vitePort);fixture('create');created=true;
 server=spawn((process.env.THPT_PHP || 'C:/xampp1/php/php.exe'),['-S','127.0.0.1:'+backendPort,'-t','public',isolated?'tests/day-08-isolated-router.php':'public/index.php'],{cwd:backend,env,stdio:'ignore'});
 vite=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(vitePort),'--strictPort','--bypass-lock'],{cwd:frontend,env:{...env,API_TARGET:'http://127.0.0.1:'+backendPort},stdio:'ignore'});
 await waitFor(base+'/');if(isolated){const probe=await fetch(base+'/api/__test/database');if(!probe.ok||(await probe.json()).database!==env.THPT_DB_DATABASE)throw Error('Test server database verification failed');}
 browser=await chromium.launch({headless:true,executablePath:(process.env.THPT_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')});
 const ctx=await browser.newContext({viewport:{width:1440,height:900}});await auth(ctx,'ACADEMIC_AFFAIRS');
 const yr=6200+parseInt(tag.slice(0,3),16)%1200;
 const y=await api(ctx,'academic-years',{code:prefix+'-Y1',name:'Năm học thử nghiệm',starts_on:`${yr}-01-01`,ends_on:`${yr}-12-31`,status:'active'});
 const y2=await api(ctx,'academic-years',{code:prefix+'-Y2',name:'N?m h?c th? nghi?m 2',starts_on:(yr+1)+'-01-01',ends_on:(yr+1)+'-12-31',status:'active'});
 const s2=await api(ctx,'semesters',{academic_year_id:y2.id,number:1,name:'H?c k? th? nghi?m 2',starts_on:(yr+1)+'-01-01',ends_on:(yr+1)+'-05-31',status:'active'});
 const s=await api(ctx,'semesters',{academic_year_id:y.id,number:1,name:'Học kỳ thử nghiệm',starts_on:`${yr}-01-01`,ends_on:`${yr}-05-31`,status:'active'});
 await api(ctx,'subjects',{code:prefix+'-S1',name:'Môn học thử nghiệm',name_en:'Test subject',description:'Dữ liệu kiểm thử',is_active:true});
 await api(ctx,'rooms',{code:prefix+'-R1',name:'Phòng học thử nghiệm',building:'Khu thử nghiệm',floor:1,capacity:40,room_type:'general',status:'active',description:'Dữ liệu kiểm thử'});
 await api(ctx,'academic-years/'+y.id+'/activate',{});await api(ctx,'semesters/'+s.id+'/activate',{});
 const page=await ctx.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
 await ready(page,'/catalog/academic-years');await shot(page,'01-nam-hoc.png');
 await page.locator('.catalog-page-heading .catalog-button-primary').click();await page.locator('dialog[open]').waitFor();await shot(page,'02-them-nam-hoc.png');
 await page.locator('dialog button[type=submit]').click();assert.ok(await page.locator('.catalog-field-error').count()>0);console.log('PASS validation required');await page.locator('dialog .catalog-close').click();
 await page.getByRole('tab',{name:'Học kỳ',exact:true}).click();await page.locator('.catalog-table-wrap tbody').getByText('Học kỳ thử nghiệm').waitFor();await shot(page,'03-hoc-ky.png');await page.locator('.catalog-table-wrap tbody tr').first().locator('button').nth(1).click();assert.equal(await page.locator('#catalog-academic_year_id').isDisabled(),true);await page.locator('dialog .catalog-close').click();console.log('PASS editing semester keeps year immutable');
 await ready(page,'/catalog/subjects');await shot(page,'04-mon-hoc.png');await page.locator('.catalog-page-heading .catalog-button-primary').click();await shot(page,'05-them-mon-hoc.png');
 await page.locator('#catalog-code').fill(prefix+'-S2');await page.locator('#catalog-name').fill('Môn mới kiểm thử');await page.locator('dialog button[type=submit]').click();await page.locator('dialog').waitFor({state:'detached'});await page.getByText('Môn mới kiểm thử').waitFor();console.log('PASS create subject via real API');
 await page.getByRole('button',{name:'Chỉnh sửa Môn mới kiểm thử'}).click();await page.locator('#catalog-name').fill('Môn kiểm thử đã sửa');await page.locator('dialog button[type=submit]').click();await page.locator('dialog').waitFor({state:'detached'});await page.getByText('Môn kiểm thử đã sửa').waitFor();console.log('PASS edit subject via real API');
 await page.locator('#catalog-search').fill('Môn kiểm thử đã sửa');await page.locator('.catalog-search').evaluate(e=>e.requestSubmit());await page.getByText('Môn kiểm thử đã sửa').waitFor();console.log('PASS search');
 await page.locator('#catalog-search').fill('');await page.locator('.catalog-search').evaluate(e=>e.requestSubmit());await page.locator('.catalog-toolbar select').first().selectOption('inactive');await page.getByText('Môn kiểm thử đã sửa').waitFor({state:'hidden'});console.log('PASS status filter');await page.locator('.catalog-toolbar select').first().selectOption('');
 for(let k=3;k<=12;k++) await api(ctx,'subjects',{code:prefix+'-S'+k,name:'Môn phân trang '+k,is_active:true}); await page.locator('.catalog-panel-heading button').click();await page.getByRole('button',{name:'Sau',exact:true}).waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('.catalog-pagination button:last-child').disabled);await page.getByRole('button',{name:'Sau',exact:true}).click();await page.getByText(/Trang 2/).waitFor();console.log('PASS pagination');
 await ready(page,'/catalog/rooms');await shot(page,'06-phong-hoc.png');await page.locator('.catalog-page-heading .catalog-button-primary').click();await shot(page,'07-them-phong-hoc.png');await page.locator('dialog .catalog-close').click();
 const student=await browser.newContext({viewport:{width:1440,height:900}});await auth(student,'STUDENT');const sp=await student.newPage();await ready(sp,'/catalog/rooms');assert.equal(await sp.locator('.catalog-page-heading .catalog-button-primary').count(),0);await shot(sp,'08-tra-cuu-phong-hoc-hoc-sinh.png');console.log('PASS student read only');
 await sp.setViewportSize({width:390,height:844});await sp.reload();await sp.locator('.catalog-table-wrap').waitFor();let overflow=await sp.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false);await shot(sp,'09-mobile.png');console.log('PASS mobile no document horizontal overflow');
 await page.evaluate(()=>localStorage.setItem('thpt.language','en'));await page.reload();await page.locator('.catalog-table-wrap').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');await shot(page,'10-english.png');console.log('PASS English');
 await page.evaluate(()=>localStorage.setItem('thpt.language','vi'));await page.goto(base+'/dashboard');await page.locator('option').filter({hasText:'Năm học thử nghiệm'}).waitFor({state:'attached',timeout:15000});await page.waitForFunction(({year,sem})=>{const list=[...document.querySelectorAll('select')].map(s=>s.value);return list.includes(String(year))&&list.includes(String(sem));},{year:y.id,sem:s.id});await shot(page,'11-dashboard-nam-hoc-hoc-ky.png');console.log('PASS dashboard real API current selections');
 const ys=page.locator('.dashboard-v1-filters select').nth(0),ss=page.locator('.dashboard-v1-filters select').nth(1);await ys.selectOption(String(y2.id));await ss.locator('option').filter({hasText:'H?c k? th? nghi?m 2'}).waitFor({state:'attached'});await ss.selectOption(String(s2.id));assert.equal(await ss.inputValue(),String(s2.id));assert.equal(await ss.locator('option').filter({hasText:'H?c k? th? nghi?m'}).count(),1);console.log('PASS dashboard year and semester switching');
 await page.route('**/api/subjects?*',async route=>{await new Promise(r=>setTimeout(r,1200));await route.continue()});await page.goto(base+'/catalog/subjects',{waitUntil:'domcontentloaded'});await page.locator('.catalog-empty[role=status]').waitFor();console.log('PASS loading state');await page.locator('.catalog-table-wrap').waitFor();await page.unroute('**/api/subjects?*');
 await page.route('**/api/subjects?*',route=>route.abort());await page.goto(base+'/catalog/subjects');await page.locator('.catalog-alert-error').waitFor();console.log('PASS API error state');await page.unroute('**/api/subjects?*');
 for (const role of ['ACADEMIC_AFFAIRS','MANAGEMENT','SUBJECT_TEACHER','HOMEROOM_TEACHER','STUDENT','GUARDIAN','TEACHER']) {const c=await browser.newContext();await auth(c,role);const rp=await c.newPage();await ready(rp,'/catalog/rooms');assert.equal(await rp.locator('.catalog-page-heading .catalog-button-primary').count(),role==='ACADEMIC_AFFAIRS'?1:0);await c.close();}console.log('PASS seven role fixture catalog UI permissions');
 assert.deepEqual(errors,[]);console.log('PASS no browser page errors');
 }finally{if(browser)await browser.close();if(vite)vite.kill();if(server)server.kill();if(created){fixture('cleanup');console.log('PASS fixture cleanup')} if(fs.existsSync(fixtureFile))fs.unlinkSync(fixtureFile); }
})().catch(e=>{console.error('FAIL '+e.stack);process.exitCode=1});




