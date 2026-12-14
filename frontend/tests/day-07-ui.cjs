const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const requireBrowser = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE || path.join(__dirname,'../package.json'));
const {chromium} = requireBrowser('playwright');

const root = path.resolve(__dirname,'../..');
const evidence = path.join(root,'docs/progress/day-07/giao-dien');
const viRole = {
  MANAGEMENT:'Ban Giám hiệu', ACADEMIC_AFFAIRS:'Giáo vụ', SUBJECT_TEACHER:'Giáo viên bộ môn',
  HOMEROOM_TEACHER:'Giáo viên chủ nhiệm', STUDENT:'Học sinh', GUARDIAN:'Phụ huynh',
};
const expectedMenu = {
  MANAGEMENT:'Phê duyệt dữ liệu', ACADEMIC_AFFAIRS:'Năm học và học kỳ',
  SUBJECT_TEACHER:'Nhập và cập nhật điểm', HOMEROOM_TEACHER:'Lớp phụ trách',
  STUDENT:'Lịch học', GUARDIAN:'Thông tin con em',
};
const roleImages = {
  'demo.student': '01-hoc-sinh',
  'demo.subject': '02-giao-vien',
  'demo.academic': '03-giao-vu',
  'demo.management': '04-ban-giam-hieu',
  'demo.guardian': '05-phu-huynh',
  'demo.homeroom': '10-giao-vien-chu-nhiem',
  'demo.teacher': '11-giao-vien-kiem-nhiem',
};
let browser, stage='setup', checks=0;
function check(label, ok) {assert.ok(ok,label);console.log('PASS '+label);checks++;}
(async()=>{
  const creds=JSON.parse(await fs.readFile(path.join(root,'backend/storage/private/dev-users.local.json'),'utf8'));
  await fs.mkdir(evidence,{recursive:true});
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(10000);
  const shot = (name, fullPage = true) => page.screenshot({path:path.join(evidence,name+'.png'),fullPage,
    mask:[page.locator('#password'),page.locator('#google-link-password'),page.locator('#security-password'),
      page.locator('.google-account-panel bdi'),page.locator('.security-panel dd')]});
  await page.goto('http://127.0.0.1:5173/dashboard');
  await page.waitForURL('**/login');
  check('protected dashboard redirects anonymous',true);
  for(const [username,account] of Object.entries(creds)){
    stage=username;
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(account.password);
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.waitForURL('**/dashboard');
    await page.locator('#dashboard-main h1').waitFor();
    const roles=await page.locator('.user-menu-identity').innerText();
    const menu=await page.locator('.dashboard-desktop-sidebar').innerText();
    for(const role of account.roles){
      check(username+' role '+role,roles.includes(viRole[role]));
      check(username+' menu '+role,menu.includes(expectedMenu[role]));
    }
    const metrics=await page.locator('.dashboard-v1-metric strong').allTextContents();
    check(username+' no fabricated numerical metrics',metrics.length===4&&metrics.every(value=>value.trim()==='—'));
    await shot(roleImages[username]);
    if(username==='demo.student'){
      check('student cannot see approvals',!menu.includes('Phê duyệt dữ liệu'));
      const response=await page.request.get('http://127.0.0.1:5173/api/auth/access?action=approve_grades');
      check('backend denies student privileged action',response.status()===403);
      await page.goto('http://127.0.0.1:5173/dashboard/view/MANAGEMENT');
      await page.getByRole('heading',{name:'Không có quyền truy cập'}).waitFor();
      check('role URL forbidden',true);
      await shot('09-forbidden-403');
      await page.goto('http://127.0.0.1:5173/not-a-real-route');
      await page.getByRole('heading',{name:'Không tìm thấy trang'}).waitFor();
      check('unknown route 404',true);
      await page.goto('http://127.0.0.1:5173/dashboard');
      await page.getByRole('button',{name:'Thu gọn thanh điều hướng'}).click();
      check('sidebar collapses',await page.locator('.dashboard-shell').evaluate(el=>el.classList.contains('sidebar-collapsed')));
      await shot('07-sidebar-thu-gon');
      await page.reload();
      check('collapsed preference restored',await page.locator('.dashboard-shell').evaluate(el=>el.classList.contains('sidebar-collapsed')));
      await page.getByRole('button',{name:'Mở rộng thanh điều hướng'}).click();
      await page.setViewportSize({width:390,height:844});
      check('mobile no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.getByRole('button',{name:'Mở menu'}).click();
      check('mobile drawer opens',await page.getByRole('dialog').isVisible());
      await shot('12-mobile-menu');
      await page.keyboard.press('Escape');
      check('mobile drawer closes on Escape',await page.getByRole('dialog').count()===0);
      await shot('06-mobile-hoc-sinh', false);
      await page.setViewportSize({width:768,height:1024});
      check('tablet no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.setViewportSize({width:1440,height:900});
      await page.getByRole('combobox',{name:'Ngôn ngữ'}).selectOption('en');
      check('language changes',await page.locator('html').getAttribute('lang')==='en');
      await shot('08-english');
      await page.reload();
      check('language persists refresh',await page.locator('html').getAttribute('lang')==='en');
      check('English contains no raw translation keys',!(await page.locator('#dashboard-main').innerText()).includes('dashboardV1.'));
      stage='student restore Vietnamese';
      await page.getByRole('combobox',{name:'Language'}).selectOption('vi');
      check('Vietnamese contains no raw translation keys',!(await page.locator('#dashboard-main').innerText()).includes('dashboardV1.'));
      stage='student open account menu';
      await page.locator('summary[aria-label="Menu tài khoản"]').click();
      stage='student open security';
      await page.locator('.user-menu').getByRole('link',{name:'Cài đặt bảo mật',exact:true}).click();
      await page.waitForURL('**/account/security');
      stage='student security panels';
      await page.locator('#security-heading').waitFor();
      await page.locator('#google-account-heading').waitFor();
      check('existing security and Google panels available',await page.locator('#security-heading').isVisible()&&await page.locator('#google-account-heading').isVisible());
      await page.goto('http://127.0.0.1:5173/dashboard');
    }
    if(username==='demo.teacher'){
      stage='teacher role switch to subject';
      const switcher=page.getByRole('combobox',{name:'Góc nhìn vai trò'});
      stage='teacher find role switcher';
      await switcher.waitFor();
      stage='teacher select subject';
      await switcher.selectOption('SUBJECT_TEACHER');
      stage='teacher subject route';
      await page.waitForURL('**/dashboard/view/SUBJECT_TEACHER');
      stage='teacher subject menu';
      await page.locator('.dashboard-desktop-sidebar').getByText('Lớp phụ trách',{exact:false}).waitFor({state:'detached'});
      check('role view changes without extra grants',await page.locator('.dashboard-desktop-sidebar').innerText().then(s=>s.includes('Nhập và cập nhật điểm')&&!s.includes('Lớp phụ trách')));
      stage='teacher role switch to homeroom';
      await switcher.selectOption('HOMEROOM_TEACHER');
      await page.waitForURL('**/dashboard/view/HOMEROOM_TEACHER');
      await page.locator('.dashboard-desktop-sidebar').getByText('Lớp phụ trách',{exact:false}).waitFor();
      check('second teacher role available',await page.locator('.dashboard-desktop-sidebar').innerText().then(s=>s.includes('Lớp phụ trách')));
      await page.goto('http://127.0.0.1:5173/dashboard');
    }
    stage=username+' refresh';
    await page.reload();
    await page.locator('#dashboard-main h1').waitFor();
    check(username+' session restored',true);
    stage=username+' logout';
    await page.locator('summary[aria-label="Menu tài khoản"]').click();
    await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();
    await page.waitForURL('**/login');
    check(username+' logout', (await page.request.get('http://127.0.0.1:5173/api/auth/me')).status()===401);
  }
  console.log('TOTAL '+checks+' checks PASS (real demo accounts)');
})().catch(()=>{console.error('FAIL stage='+stage+' (private inputs omitted)');process.exitCode=1})
.finally(async()=>{if(browser)await browser.close()});

