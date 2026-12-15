const {createRequire}=require('node:module');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {chromium}=createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const creds=JSON.parse(await readFile(path.join(__dirname,'../../backend/storage/private/dev-users.local.json'),'utf8'));
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 let checks=0;
 try { for(const [username,account] of Object.entries(creds)){
  const context=await browser.newContext(); const page=await context.newPage();
  await page.goto('http://127.0.0.1:5173/login'); await page.locator('#username').fill(username); await page.locator('#password').fill(account.password);
  await page.getByRole('button',{name:'Đăng nhập',exact:true}).click(); await page.waitForURL('**/dashboard',{timeout:20000});
  const c=await page.request.get('http://127.0.0.1:5173/api/catalog/capabilities'); assert.equal(c.status(),200);
  const caps=(await c.json()).data.permissions; const canWrite=account.roles.includes('ACADEMIC_AFFAIRS');
  assert(caps.includes('CATALOG_READ')); assert.equal(caps.includes('CATALOG_WRITE'),canWrite); checks+=2;
  for(const [resource,route] of [['academic-years','academic-years'],['subjects','subjects'],['rooms','rooms']]){
   const link=page.locator('.dashboard-desktop-sidebar a[href="/catalog/'+route+'"]'); await link.waitFor({state:'visible'}); checks++;
   const result=await page.request.get('http://127.0.0.1:5173/api/'+resource); assert.equal(result.status(),200); checks++;
   const csrf=await page.request.get('http://127.0.0.1:5173/api/auth/csrf'); const token=(await csrf.json()).data.csrf_token;
   const r=await page.request.post('http://127.0.0.1:5173/api/'+resource,{headers:{'X-CSRF-Token':token},data:{}});
   assert(canWrite ? [400,422].includes(r.status()) : r.status() === 403, username+' '+resource+' deny/validate without writing: '+r.status()); checks++;
  }
  const semesters=await page.request.get('http://127.0.0.1:5173/api/semesters'); assert.equal(semesters.status(),200); checks++;
  const csrf=await page.request.get('http://127.0.0.1:5173/api/auth/csrf'); const token=(await csrf.json()).data.csrf_token;
  const s=await page.request.post('http://127.0.0.1:5173/api/semesters',{headers:{'X-CSRF-Token':token},data:{}}); assert(canWrite ? [400,422].includes(s.status()) : s.status() === 403, username+' semesters deny/validate without writing: '+s.status()); checks++;
  console.log('PASS '+username+' catalog menu/read and write '+(canWrite?'validation':'denied')); await context.close();
 }
 console.log('TOTAL '+checks+' catalog permission assertions PASS; POST contained empty input, no data created');
 } finally {await browser.close();}
})().catch(e=>{console.error('FAIL '+e.message);process.exitCode=1;});
