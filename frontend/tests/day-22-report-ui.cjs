// Frontend contract / filter regression: all API responses are mocked.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
let checks = 0;
function check(label, value) { assert.ok(value,label); console.log('PASS '+label); checks++; }
async function main() {
  let vite,browser;
  try {
    vite = await startVite(process.env,22);
    browser = await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    const errors=[]; page.on('pageerror',error=>errors.push(error.message));
    const options={years:[{id:1,code:'2025-2026',name:'2025–2026',starts_on:'2025-09-01',ends_on:'2026-05-31'},{id:2,code:'2026-2027',name:'2026–2027',starts_on:'2026-09-01',ends_on:'2027-05-31'}],
      semesters:[{id:1,academic_year_id:1,number:1,name:'Kỳ I',starts_on:'2025-09-01',ends_on:'2026-01-15'},{id:2,academic_year_id:2,number:1,name:'Kỳ I',starts_on:'2026-09-01',ends_on:'2027-01-15'}],
      classes:[{id:1,academic_year_id:1,grade:10,code:'10A1',name:'10A1'},{id:2,academic_year_id:1,grade:11,code:'11A1',name:'11A1'},{id:3,academic_year_id:2,grade:12,code:'12A1',name:'12A1'}]};
    const makeData = url => {
      const year=url.searchParams.get('year_id'), grade=url.searchParams.get('grade');
      const n=year==='1'?2:3, zero=grade==='11', zeroRate=grade==='10';
      return {filters:{},enrollment:{as_of:url.searchParams.get('as_of'),total:zero?0:n,by_class:zero?[]:[{class_id:1,class_name:'10A1',total:n}]},
        learning:{published:zero?0:2,missing:0,levels:{excellent:zero?0:1,good:0,pass:zero?0:1,fail:0},by_class:zero?[]:[{class_id:1,class_name:'10A1',published:2,missing:0,levels:{excellent:1,good:0,pass:1,fail:0}}]},
        workflow:{counts:{not_started:1,draft:1,pending:1,returned:0,approved:0,published:1},pending_classes:[{class_id:1,class_name:'10A1',semester_id:1,version:2}]},
        attendance:{counts:{present:zero||zeroRate?0:1,late:0,excused_absence:0,unexcused_absence:zero?0:zeroRate?2:1,unrecorded:2},numerator:zero||zeroRate?0:1,denominator:zero?0:2,rate:zero?null:zeroRate?0:50,from:'2025-09-01',to:'2026-01-15'},decisions:{reward:0,discipline:1}};
    };
    await page.route(url=>url.pathname.startsWith('/api/'),async route=>{
      const url=new URL(route.request().url()), p=url.pathname; let data={permissions:[]};
      if(p==='/api/auth/me') data={user:{id:1,name:'Demo',roles:[{code:'MANAGEMENT'}]}};
      else if(p==='/api/management-report/options') data=options;
      else if(p==='/api/management-report') { if(url.searchParams.get('grade')==='10') await new Promise(resolve=>setTimeout(resolve,350)); data=makeData(url); }
      try { await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data})}); } catch { /* An old request can be aborted by a new filter. */ }
    });
    await page.goto('http://127.0.0.1:'+vite.testPort+'/management-reports');
    await page.locator('#report-year').selectOption('1',{timeout:15000});
    const section=page.getByTestId('management-report'); await section.getByText(/50%/).waitFor().catch(async error => {console.error('Page:',await page.locator('body').innerText()); console.error('Errors:',errors);throw error;});
    check('Mẫu số và tử số cùng tỷ lệ hiển thị', (await section.innerText()).includes('1 / 2'));
    check('Kết quả đã công bố cùng bảng theo lớp', (await section.innerText()).includes('10A1') && (await section.innerText()).includes('Chưa có kết quả công bố'));
    check('Tách lớp chưa tạo hồ sơ và nháp', (await section.innerText()).includes('Chưa tạo hồ sơ') && (await section.innerText()).includes('Chưa gửi duyệt'));
    check('Mở được lớp chờ duyệt', (await section.getByRole('link',{name:/10A1/}).getAttribute('href')) === '/grade-workflows/1/1');
    await page.locator('#report-grade').selectOption('10'); await section.getByText(/: 0%/).waitFor();
    check('Tỷ lệ 0% hợp lệ khác mẫu số 0', (await section.innerText()).includes('0 / 2'));
    await page.locator('#report-class').selectOption('1');
    await page.locator('#report-grade').selectOption('11');
    check('Đổi khối đặt lại lớp',await page.locator('#report-class').inputValue()==='');
    await section.getByText(/Chưa đủ dữ liệu/).waitFor();
    check('Phạm vi rỗng hiện trạng thái không dữ liệu',await section.getByRole('status').filter({hasText:'Chưa có dữ liệu trong phạm vi này'}).isVisible());
    check('Bảng cuộn có thể nhận tiêu điểm bàn phím',await section.getByRole('region',{name:'Bảng số liệu'}).first().getAttribute('tabindex') === '0');
    await page.waitForTimeout(500);
    check('Phản hồi cũ không ghi đè bộ lọc mới',(await section.innerText()).includes('Chưa đủ dữ liệu'));
    await page.locator('#report-year').selectOption('2');
    check('Đổi năm đặt lại khối và lớp',await page.locator('#report-grade').inputValue()==='' && await page.locator('#report-class').inputValue()==='');
    await page.setViewportSize({width:390,height:844});
    check('Mobile không tràn ngang',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.locator('.language-switcher select').selectOption('en');
    await page.getByRole('heading',{name:'Reports and statistics',exact:true}).waitFor();
    check('English hoạt động',true); check('Không lỗi JavaScript',errors.length===0);
    console.log('TOTAL '+checks+' Day 22 report UI checks PASS');
  } finally {if(browser) await browser.close(); if(vite) vite.kill();}
}
main().catch(error=>{console.error('FAIL report UI:',error.message); process.exitCode=1;});
