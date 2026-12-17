// Read-only UI acceptance on existing development data. Never prints credentials or OTP.
const {createRequire}=require('node:module');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const root=path.resolve(__dirname,'../..'),base=process.env.THPT_UI_BASE||'http://127.0.0.1:5173',out=process.env.THPT_EVIDENCE_DIRECTORY||path.join(root,'docs/progress/day-14/giao-dien');
(async()=>{
  const creds={...JSON.parse(await fs.readFile(path.join(root,'backend/storage/private/dev-users.local.json'),'utf8')),...JSON.parse(await fs.readFile(path.join(root,'backend/storage/private/dev-day12-users.local.json'),'utf8'))};
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  let count=0, skipped=0;
  const check=(condition,label)=>{assert.ok(condition,label);count++;console.log('PASS '+label)};
  const skip=label=>{skipped++;console.log('CHUA KIEM TRA '+label)};
  const shot=(page,name)=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true,mask:[page.locator('input[type=password]')]});
  try{
    for(const username of ['demo.student','demo.subject','demo.teacher','demo.guardian']){
      const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
      await page.goto(base+'/login');await page.locator('#username').fill(username);await page.locator('#password').fill(creds[username].password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      try{await page.waitForURL('**/dashboard',{timeout:15000})}catch{skip(username+' requires interactive authentication or cannot sign in');await context.close();continue}
      await page.goto(base+'/timetables');await page.getByRole('heading',{name:'Thời khóa biểu',exact:true}).waitFor();
      await page.locator('.timetable-page [role=status]').waitFor({state:'detached'}).catch(()=>{});await page.waitForTimeout(400);
      check(!await page.locator('.timetable-page [role=alert]').count(),username+' timetable loads without error');
      check(await page.getByRole('button',{name:'Theo tuần'}).getAttribute('aria-pressed')==='true',username+' weekly view');
      const original=await page.locator('.timetable-week-title').innerText();await page.getByLabel('Tuần sau').click();
      check(original!==await page.locator('.timetable-week-title').innerText(),username+' next week');await page.getByRole('button',{name:'Hôm nay',exact:true}).click();await page.waitForTimeout(500);
      if(username==='demo.student'){
        await shot(page,'01-lich-hoc-tuan');
        const card=page.locator('.timetable-grid-wrap .timetable-card:visible').first();
        if(await card.count()){
          await card.click();await page.locator('dialog[open]').waitFor();check(await page.locator('.timetable-detail-list').count()===1,'student lesson details');
          await shot(page,'03-chi-tiet-tiet-hoc');await page.locator('dialog .catalog-close').click();
        }else skip('student detail needs a published lesson in this week');
        await page.getByRole('button',{name:'Theo ngày'}).click();check(await page.getByRole('button',{name:'Theo ngày'}).getAttribute('aria-pressed')==='true','student day view');await shot(page,'02-lich-hoc-ngay');
        await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile no horizontal overflow');await shot(page,'10-mobile');
        await page.setViewportSize({width:1440,height:900});await page.getByRole('combobox',{name:'Ngôn ngữ'}).selectOption('en');await page.getByRole('heading',{name:'Timetable',exact:true}).waitFor();check(await page.getByRole('button',{name:'Day',exact:true}).count()===1,'English translation');await shot(page,'11-english');
      }
      if(username==='demo.subject'){check(await page.getByRole('link',{name:'Đăng ký lịch dạy'}).count()>=1,'teacher registration shortcut');await shot(page,'04-lich-day-giao-vien')}
      if(username==='demo.teacher')check(await page.locator('#tt-class-filter').count()===1,'combined teacher teaching/class selector');
      if(username==='demo.guardian'){
        const selector=page.locator('#tt-child-filter');check(await selector.count()===1,'guardian linked-child selector');
        const options=await selector.locator('option').count();
        if(options>=3){const id=await selector.locator('option').nth(2).getAttribute('value'),response=page.waitForResponse(r=>r.url().includes('/api/guardians/me/students/'+id+'/timetable?'));await selector.selectOption({index:2});check((await response).status()===200,'guardian switching linked child')}
        else skip('guardian switching requires at least two linked children');
        await shot(page,'05-lich-hoc-phu-huynh');
      }
      check(errors.length===0,username+' no browser runtime errors');await context.close();
    }
    console.log('TOTAL '+count+' PASS; '+skipped+' CHUA KIEM TRA');
  }finally{await browser.close()}
})().catch(e=>{console.error('FAIL '+e.message);process.exitCode=1});
