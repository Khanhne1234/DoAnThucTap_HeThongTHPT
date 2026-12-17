// Read-only local evidence. Credentials are used only for login, never printed or captured.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const browserRequire = process.env.THPT_PLAYWRIGHT_PACKAGE ? createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE) : require;
const { chromium } = browserRequire('playwright');
const root = path.resolve(__dirname,'../..');
const users = JSON.parse(fs.readFileSync(path.join(root,'backend/storage/private/dev-users.local.json'),'utf8'));
const output = process.env.THPT_EVIDENCE_DIR || path.join(root,'docs/progress/day-22/giao-dien');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';

async function main() {
  fs.mkdirSync(output,{recursive:true});
  const browser = await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);
    await page.goto(base+'/login');await page.locator('#username').fill('demo.management');
    await page.locator('#password').fill(users['demo.management'].password);
    await page.locator('form button[type=submit]').click();await page.waitForURL('**/dashboard');
    await page.goto(base+'/management-reports');
    const api = async url => { const r=await page.request.get(base+url);assert.equal(r.status(),200);return (await r.json()).data; };
    const options = await api('/api/management-report/options');
    const y25 = options.years.find(x=>x.code==='2025-2026'), y26 = options.years.find(x=>x.code==='2026-2027');
    const s25 = options.semesters.find(x=>x.academic_year_id===y25.id&&x.number===1), s26 = options.semesters.find(x=>x.academic_year_id===y26.id&&x.number===1);
    const family = options.classes.find(x=>x.code==='D20-FAMILY'), current = options.classes.find(x=>x.code==='11A1'&&x.academic_year_id===y26.id);
    const incomplete = options.classes.find(x=>x.code==='10A1'&&x.academic_year_id===y26.id);
    const ready = options.classes.find(x=>x.code==='D19-READY');
    assert.ok(y25&&y26&&s25&&s26&&family&&current&&ready&&incomplete,'Expected demo filters');
    const capture = async (name,fullPage=true) => {await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:path.join(output,name+'.png'),fullPage,animations:'disabled',mask:[page.locator('input[type=password]')]});};
    const waitReport = async filters => {
      await page.waitForFunction(expected => {const node=document.querySelector('[data-testid=management-report]');return !!node && !document.body.textContent.includes('Đang tải báo cáo') && document.querySelector('#report-year')?.value===expected.year && document.querySelector('#report-class')?.value===expected.classId;},{year:String(filters.year_id),classId:String(filters.class_id||'')});
      return api('/api/management-report?'+new URLSearchParams(filters));
    };
    await page.locator('#report-year').selectOption(String(y26.id));
    await page.locator('#report-class option[value="'+current.id+'"]').waitFor({state:'attached'});
    await page.locator('#report-class').selectOption(String(current.id));
    const params26={year_id:String(y26.id),semester_id:String(s26.id),class_id:String(current.id),as_of:await page.locator('#report-date').inputValue()};
    const report26=await waitReport(params26);
    assert.equal(report26.decisions.reward,0);assert.equal(report26.decisions.discipline,1);
    assert.equal(report26.attendance.numerator,21);assert.equal(report26.attendance.denominator,30);assert.equal(report26.attendance.rate,70);assert.equal(report26.attendance.counts.unrecorded,18);
    const attendance=page.locator('[aria-labelledby="attendance-heading"]');
    await attendance.getByText(/21 \/ 30/).waitFor();await attendance.getByText(/70%/).waitFor();
    const decision=page.locator('[aria-labelledby="decision-heading"]');
    assert.equal((await decision.getByRole('row').filter({hasText:'Quyết định kỷ luật'}).innerText()).trim().split(/\s+/).at(-1),'1');
    await page.locator('#enrollment-heading').scrollIntoViewIfNeeded();await capture('01-tong-quan-bgh');
    console.log('PASS 11A1: (18+3)/30=70%, 18 unrecorded, one disciplinary decision');

    await page.locator('#report-year').selectOption(String(y25.id));
    await page.locator('#report-class option[value="'+family.id+'"]').waitFor({state:'attached'});
    await page.locator('#report-class').selectOption(String(family.id));
    const params25={year_id:String(y25.id),semester_id:String(s25.id),class_id:String(family.id),as_of:'2026-01-15'};
    assert.equal(await page.locator('#report-date').inputValue(),params25.as_of);
    const report25=await waitReport(params25);
    assert.equal(report25.enrollment.total,2);assert.equal(report25.learning.published,2);assert.equal(report25.learning.missing,0);assert.equal(report25.learning.levels.pass,2);
    assert.equal(report25.attendance.denominator,0);assert.equal(report25.attendance.rate,null);
    const learning=page.locator('[aria-labelledby="learning-heading"]');
    await learning.getByText(/Đã có kết quả công bố:/).waitFor();
    await page.waitForFunction(() => {const section=document.querySelector('[aria-labelledby="learning-heading"]');return [...(section?.querySelectorAll('tr')||[])].some(row=>row.textContent.includes('D20-FAMILY') && row.querySelector('td')?.textContent.trim()==='2');});
    const familyCells=await learning.getByRole('row').filter({hasText:'D20-FAMILY'}).locator('td').allTextContents();
    assert.deepEqual(familyCells.map(x=>x.trim()),['2','0','0','0','2','0'],'Published, missing and each level match API and snapshot');
    await learning.waitFor();await learning.screenshot({path:path.join(output,'02-ket-qua-lop-ky.png'),animations:'disabled'});
    await page.setViewportSize({width:390,height:844});await page.locator('#learning-heading').scrollIntoViewIfNeeded();
    await capture('04b-mobile-ket-qua',false);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.setViewportSize({width:1440,height:1000});
    console.log('PASS D20-FAMILY snapshot and API: 2 published, 2 Pass, zero missing');
    await page.waitForFunction(() => document.querySelector('[aria-labelledby="attendance-heading"]')?.textContent.includes('Chưa đủ dữ liệu'));

    await page.locator('#report-year').selectOption(String(y26.id));
    await page.locator('#report-class option[value="'+ready.id+'"]').waitFor({state:'attached'});
    await page.locator('#report-class').selectOption(String(ready.id));
    const readyReport=await waitReport({year_id:String(y26.id),semester_id:String(s26.id),class_id:String(ready.id),as_of:await page.locator('#report-date').inputValue()});
    assert.equal(readyReport.workflow.counts.draft,1);assert.equal(readyReport.learning.published,0);
    const workflow=page.locator('[aria-labelledby="workflow-heading"]');
    await page.waitForFunction(() => {const section=document.querySelector('[aria-labelledby="workflow-heading"]');return [...(section?.querySelectorAll('tr')||[])].some(row=>row.textContent.includes('Chưa gửi duyệt') && /1\s*$/.test(row.textContent));});
    await capture('03-tien-do-cong-bo');
    console.log('PASS D19-READY draft is not counted as published');
    await page.locator('#report-class').selectOption(String(incomplete.id));
    const incompleteReport=await waitReport({year_id:String(y26.id),semester_id:String(s26.id),class_id:String(incomplete.id),as_of:await page.locator('#report-date').inputValue()});
    assert.equal(incompleteReport.learning.missing,3);assert.equal(incompleteReport.learning.levels.fail,0);
    await page.waitForFunction(() => {const section=document.querySelector('[aria-labelledby="learning-heading"]');return [...(section?.querySelectorAll('tr')||[])].some(row=>row.textContent.includes('10A1') && row.querySelector('td')?.textContent.trim()==='0');});
    const incompleteCells=await page.locator('[aria-labelledby="learning-heading"]').getByRole('row').filter({hasText:'10A1'}).locator('td').allTextContents();
    assert.deepEqual(incompleteCells.map(x=>x.trim()),['0','3','0','0','0','0']);
    console.log('PASS 10A1 missing results are not classified as Not passed; zero attendance denominator is insufficient data');
    await page.setViewportSize({width:390,height:844});await page.locator('#report-year').scrollIntoViewIfNeeded();await capture('04-mobile',false);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Mobile must not overflow');
    await page.setViewportSize({width:1440,height:1000});await page.locator('.language-switcher select').selectOption('en');
    await page.getByRole('heading',{name:'Reports and statistics',exact:true}).waitFor();await capture('05-english');
    console.log('PASS mobile and English');
  } finally {await browser.close();}
}
main().catch(error=>{console.error('FAIL Day 22 evidence:',error.message);process.exitCode=1;});
