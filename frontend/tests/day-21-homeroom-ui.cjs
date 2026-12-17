// UI-only regression: no database, all API requests are intercepted.
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
let checks = 0;
const check = (name, value) => { assert.ok(value,name); console.log('PASS '+name); checks++; };

async function main() {
  let vite, browser;
  const record = { id:1, class_id:7, student_id:9, kind:'note',status:'internal',event_date:'2026-12-01',title:'Trao đổi',content:'Hỗ trợ học tập',follow_up:'Theo dõi',follow_up_date:'2026-12-30',follow_up_result:'',version:1 };
  let conflict = false;
  try {
    vite = await startVite(process.env, 21);
    browser = await chromium.launch({ headless:true, executablePath:process.env.THPT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
    const page = await browser.newPage({ viewport:{width:1280,height:900} });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') console.error('Console:', message.text()); });
    page.on('requestfailed', request => console.error('Request failed:',request.url(),request.failure()?.errorText));
    await page.route('**/api/**', async route => {
      const url = new URL(route.request().url()), path = url.pathname, method = route.request().method();
      if (!path.startsWith('/api/')) return route.continue();
      let status = 200, data = { permissions:[] };
      if (path === '/api/auth/me') data = { user:{id:1,name:'Demo',roles:[{code:'HOMEROOM_TEACHER'}]} };
      else if (path === '/api/auth/csrf') data = { csrf_token:'test' };
      else if (path === '/api/homeroom-tracking/classes') data = { items:[{id:7,name:'11A1',academic_year_id:3,year_name:'2026–2027'}] };
      else if (path.endsWith('/classes/7/students')) data = { items:[{id:9,code:'HS001',full_name:'An Minh họa'}] };
      else if (path.endsWith('/students/9/records') && method === 'GET') data = {items:[record],can_write:true,can_decide:false};
      else if (path.endsWith('/students/9/records') && method === 'POST') { const payload = route.request().postDataJSON(); assert.ok(payload.request_key); Object.assign(record,payload,{id:1,version:1}); data={item:record}; }
      else if (path.endsWith('/records/1') && method === 'GET') data = {item:record,history:[{id:1,actor:'Giáo viên',recorded_at:'2026-12-02',before:null,after:{title:'Trao đổi'}}]};
      else if (path.endsWith('/records/1') && method === 'PUT') { if (conflict) { status=409; data={code:'VERSION_CONFLICT'}; } else { Object.assign(record,route.request().postDataJSON(),{version:record.version+1}); data={item:record}; } }
      await route.fulfill({status,contentType:'application/json',body:JSON.stringify({data})});
    });
    await page.goto('http://127.0.0.1:'+vite.testPort+'/homeroom-tracking');
    await page.locator('#hr-class').selectOption('7', {timeout:10000}).catch(async error => { console.error('Page:',await page.locator('body').innerText()); console.error('Browser errors:',errors); throw error; });
    await page.locator('#hr-student').selectOption('9');
    await page.getByTestId('homeroom-timeline').waitFor();
    check('Lớp và học sinh hiện đúng', (await page.getByTestId('homeroom-timeline').innerText()).includes('An Minh họa'));
    check('Dòng thời gian nêu loại và trạng thái', (await page.getByTestId('homeroom-timeline').innerText()).includes('Nội bộ'));
    await page.getByRole('button',{name:'Xem chi tiết'}).click();
    await page.getByTestId('homeroom-detail').waitFor();
    check('Chi tiết hiển thị ngày hẹn và lịch sử', (await page.getByTestId('homeroom-detail').innerText()).includes('2026-12-30') && (await page.getByTestId('homeroom-detail').innerText()).includes('Giáo viên'));
    await page.getByRole('button',{name:'Cập nhật',exact:true}).click();
    await page.locator('#hr-follow_up_result').fill('Đã hỗ trợ');
    await page.getByRole('button',{name:'Lưu',exact:true}).click();
    await page.getByText('Đã lưu bản ghi.').waitFor();
    check('Cập nhật kết quả theo dõi thành công',record.follow_up_result === 'Đã hỗ trợ');
    await page.getByRole('button',{name:'Xem chi tiết'}).click(); await page.getByTestId('homeroom-detail').waitFor();
    conflict = true;
    await page.getByRole('button',{name:'Cập nhật',exact:true}).click(); await page.locator('#hr-content').fill('Thay đổi'); await page.getByRole('button',{name:'Lưu',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Bản ghi đã thay đổi'}).waitFor();
    check('Xung đột hiển thị cảnh báo và nút tải lại',await page.getByRole('button',{name:'Tải lại'}).isVisible());
    await page.getByRole('button',{name:'Tải lại'}).click();
    await page.getByTestId('homeroom-detail').waitFor();
    await page.getByRole('button',{name:'Quay lại'}).click();
    await page.getByRole('button',{name:'Thêm bản ghi'}).click();
    check('GVCN không được chọn quyết định',await page.locator('#hr-status option[value="decision"]').count() === 0);
    await page.locator('#hr-title').fill('Gặp học sinh'); await page.locator('#hr-content').fill('Trao đổi và hỗ trợ'); await page.locator('#hr-follow_up_date').fill('2026-12-31'); await page.getByRole('button',{name:'Lưu',exact:true}).click();
    await page.getByText('Đã lưu bản ghi.').waitFor();
    check('Tạo ghi chú có ngày hẹn và khóa chống gửi lặp',record.follow_up_date === '2026-12-31' && !!record.request_key);
    await page.setViewportSize({width:390,height:844});
    check('Mobile không tràn ngang',await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
    await page.evaluate(()=>localStorage.setItem('thpt.language','en')); await page.reload();
    await page.getByRole('heading',{name:'Homeroom',exact:true}).waitFor();
    check('English hiển thị',true);
    check('Không lỗi JavaScript',errors.length === 0);
    console.log('UI checks: '+checks+' PASS');
  } finally { if(browser) await browser.close(); if(vite) vite.kill(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
