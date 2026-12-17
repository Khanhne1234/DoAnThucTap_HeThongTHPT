// Read-only UI evidence; credentials remain local and are never logged.
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {createRequire}=require('node:module');
const {chromium}=(process.env.THPT_PLAYWRIGHT_PACKAGE?createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE):require)('playwright');
const root=path.resolve(__dirname,'../..');const users=JSON.parse(fs.readFileSync(path.join(root,'backend/storage/private/dev-users.local.json'),'utf8'));
const dest=process.env.THPT_EVIDENCE_DIR||path.join(root,'docs/progress/day-23/giao-dien');const base=process.env.THPT_UI_BASE||'http://127.0.0.1:5173';
async function main(){fs.mkdirSync(dest,{recursive:true});const browser=await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);
    await page.goto(base+'/login');await page.locator('#username').fill('demo.student');await page.locator('#password').fill(users['demo.student'].password);await page.locator('form button[type=submit]').click();await page.waitForURL('**/dashboard');
    await page.goto(base+'/documents');const response=await page.request.get(base+'/api/documents');assert.equal(response.status(),200);const list=(await response.json()).data.items;
    const rule=list.find(x=>x.type==='rules');assert.ok(rule);assert.equal(rule.version,1,'v1 remains the current published version');
    await page.getByRole('heading',{name:rule.title,exact:true}).waitFor();await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(dest,'01-kho-tai-lieu.png'),fullPage:true,animations:'disabled',mask:[page.locator('input[type=password]')]});
    await page.locator('li').filter({has:page.getByRole('heading',{name:rule.title,exact:true})}).getByRole('button',{name:'Đọc nội quy'}).click();
    await page.getByRole('heading',{name:rule.title,exact:true}).waitFor();await page.getByText('Phiên bản 1',{exact:true}).waitFor();
    const detail=await page.request.get(base+'/api/documents/'+rule.id);assert.equal(detail.status(),200);const item=(await detail.json()).data.item;assert.equal(item.version,1);assert.ok(item.content.includes('Mẫu minh họa'));
    await page.screenshot({path:path.join(dest,'02-noi-quy-hieu-luc.png'),fullPage:true,animations:'disabled',mask:[page.locator('input[type=password]')]});
    console.log('PASS document library and current v1 read-only evidence');
  } finally{await browser.close();}}
main().catch(e=>{console.error('FAIL document evidence:',e.message);process.exitCode=1;});
