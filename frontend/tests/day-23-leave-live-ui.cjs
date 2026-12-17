// End-to-end writes only to a disposable test-db-run database. No credentials are logged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { createRequire } = require('node:module');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const { isTemporary, startServers, startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const out = path.resolve(__dirname,'../../docs/progress/day-23/giao-dien');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
function cli(name,input) {
  const r=spawnSync(php,[path.resolve(__dirname,'../../backend/tests',name)],{input:JSON.stringify(input),encoding:'utf8'});
  assert.equal(r.status,0,r.stderr || r.stdout);return JSON.parse(r.stdout);
}
const today = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const day = offset => new Date(Date.parse(today+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
async function main() {
  assert.ok(isTemporary(),'Only a runner-owned test database is permitted');
  let server,vite,browser;
  try {
    const tag=randomBytes(6).toString('hex'),password=randomBytes(18).toString('hex');
    const fixture=cli('day-12-fixture.php',{action:'create',tag,password});
    cli('day-15-fixture.php',{action:'prepare',fixture,past:day(-5),future:day(2)});
    const count=()=>cli('day-23-leave-fixture.php',{action:'counts',fixture});
    const before=count();[server]=await startServers(process.env,1);vite=await startVite(process.env,server.testPort);
    browser=await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    const base='http://127.0.0.1:'+vite.testPort;
    async function login(role){const ctx=await browser.newContext({viewport:{width:1440,height:960}});const p=await ctx.newPage();p.setDefaultTimeout(20000);await p.goto(base+'/login');await p.locator('#username').fill('d12-'+tag+'-'+role);await p.locator('#password').fill(password);await p.locator('form button[type=submit]').click();await p.waitForURL('**/dashboard');return p;}
    async function capture(p,name,fullPage=true){fs.mkdirSync(out,{recursive:true});await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(out,name+'.png'),fullPage,animations:'disabled',mask:[p.locator('input[type=password]')]});}
    const admin=await login('ACADEMIC_AFFAIRS');
    const csrf=await admin.request.get(base+'/api/auth/csrf');const csrfValue=(await csrf.json()).data.csrf_token;
    const seeded=await admin.request.put(base+'/api/leave-requests/template',{headers:{'X-CSRF-Token':csrfValue},data:{version_id:null,title:'Đơn xin nghỉ học — Mẫu minh họa',instructions:'Vui lòng kiểm tra thông tin trước khi gửi.'}});
    assert.equal(seeded.status(),200,'Create test template using academic permission');
    const parent=await login('GUARDIAN');await parent.goto(base+'/leave-requests');
    const selector=parent.locator('#leave-student');await selector.locator('option[value="'+fixture.unassigned[0]+'"]').waitFor({state:'attached'});
    await selector.selectOption(String(fixture.unassigned[0]));
    await parent.setViewportSize({width:390,height:844});await parent.locator('#leave-starts_on').waitFor();await capture(parent,'03-bieu-mau-mobile',false);
    await parent.setViewportSize({width:1440,height:960});
    await parent.locator('#leave-starts_on').fill(day(1));await parent.locator('#leave-ends_on').fill(day(2));await parent.locator('#leave-reason').fill('Lý do nghỉ hư cấu để kiểm thử.');
    await parent.getByRole('button',{name:'Xem lại',exact:true}).click();await parent.getByRole('region',{name:'Xem lại'}).getByText('Fixture unassigned 1').waitFor();
    await parent.getByRole('button',{name:'Gửi đơn',exact:true}).click();
    const result=parent.getByRole('status').filter({hasText:'Mã đơn'});await result.waitFor();const code=(await result.innerText()).match(/LN-\d+/)?.[0];assert.ok(code);
    console.log('PASS guardian selects second child, reviews and submits a request');
    await parent.getByRole('button',{name:'Xem đơn đã gửi'}).click();await parent.getByText(code,{exact:true}).waitFor();
    await selector.selectOption(String(fixture.student));await parent.getByText('Chưa có đơn trong phạm vi này.').waitFor();assert.equal(await parent.getByText(code,{exact:true}).count(),0);
    await selector.selectOption(String(fixture.unassigned[0]));await parent.getByText(code,{exact:true}).waitFor();await capture(parent,'04-don-da-gui');
    console.log('PASS changing child isolates submitted request list');
    await admin.goto(base+'/leave-requests');const search=admin.locator('#leave-search');await search.fill(code);await admin.getByText(code,{exact:true}).waitFor();
    await admin.getByRole('button',{name:'Xem đơn',exact:true}).click();await admin.getByRole('button',{name:'Đã tiếp nhận đơn'}).click();await admin.getByText('Đã tiếp nhận',{exact:true}).waitFor();
    await capture(admin,'05-giao-vu-tiep-nhan');console.log('PASS academic finds code and records receipt without approval');
    await parent.reload();await selector.locator('option[value="'+fixture.unassigned[0]+'"]').waitFor({state:'attached'});await selector.selectOption(String(fixture.unassigned[0]));
    await parent.getByRole('button',{name:'Xem đơn đã gửi'}).click();await parent.getByText(code,{exact:true}).waitFor();await parent.getByText('Đã tiếp nhận',{exact:true}).waitFor();
    const after=count();assert.equal(after.attendance,before.attendance);assert.equal(after.attendance_hash,before.attendance_hash);
    console.log('PASS receipt persists after reload; attendance unchanged');
  } finally {if(browser)await browser.close();if(vite)vite.kill();if(server)server.kill();}
}
main().catch(error=>{console.error('FAIL real Day 23 leave UI:',error.message);process.exitCode=1;});
