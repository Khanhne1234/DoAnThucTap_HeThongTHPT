// End-to-end UI writes run only against a test-db-run-owned disposable database.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { createRequire } = require('node:module');
const path = require('node:path');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const { isTemporary, startServers, startVite } = require('../../backend/tests/day-11-13-isolation.cjs');
const php = process.env.THPT_TEST_PHP || 'C:/xampp1/php/php.exe';
function cli(name, input) {
  const r = spawnSync(php, [path.resolve(__dirname, '../../backend/tests', name)], { input: JSON.stringify(input), encoding:'utf8' });
  assert.equal(r.status, 0, r.stderr || r.stdout); return JSON.parse(r.stdout);
}
const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Ho_Chi_Minh', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
const day = offset => new Date(Date.parse(today+'T12:00:00Z') + offset*86400000).toISOString().slice(0,10);
async function main() {
  assert.ok(isTemporary(), 'Use the disposable database runner');
  let server, vite, browser;
  try {
    const tag = randomBytes(6).toString('hex'), password = randomBytes(18).toString('hex');
    const fixture = cli('day-12-fixture.php', {action:'create',tag,password});
    cli('day-15-fixture.php', {action:'prepare',fixture,past:day(-5),future:day(2)});
    [server] = await startServers(process.env,1); vite = await startVite(process.env,server.testPort);
    browser = await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    const page = await browser.newPage({viewport:{width:1280,height:900}}); page.setDefaultTimeout(20000);
    const base = 'http://127.0.0.1:'+vite.testPort;
    await page.goto(base+'/login'); await page.locator('#username').fill('d12-'+tag+'-HOMEROOM_TEACHER');
    await page.locator('#password').fill(password); await page.locator('form button[type=submit]').click(); await page.waitForURL('**/dashboard');
    await page.goto(base+'/homeroom-tracking');
    await page.locator('#hr-class option[value="'+fixture.classes.A+'"]').waitFor({state:'attached'});
    await page.locator('#hr-class').selectOption(String(fixture.classes.A));
    await page.locator('#hr-student option[value="'+fixture.student+'"]').waitFor({state:'attached'});
    await page.locator('#hr-student').selectOption(String(fixture.student)); await page.getByTestId('homeroom-timeline').waitFor();
    await page.getByRole('button',{name:'Thêm bản ghi'}).click();
    await page.locator('#hr-event_date').fill(day(-2)); await page.locator('#hr-title').fill('Trao đổi giao diện thử nghiệm');
    await page.locator('#hr-content').fill('Hỗ trợ học tập'); await page.locator('#hr-follow_up').fill('Xem tiến độ');
    await page.locator('#hr-follow_up_date').fill(day(2)); await page.getByRole('button',{name:'Lưu',exact:true}).click();
    await page.getByText('Đã lưu bản ghi.').waitFor();
    await page.getByTestId('homeroom-timeline').getByText('Trao đổi giao diện thử nghiệm').waitFor();
    console.log('PASS created internal note and future appointment via real UI/API');
    await page.getByTestId('homeroom-timeline').getByRole('button',{name:'Xem chi tiết'}).click();
    await page.getByTestId('homeroom-detail').waitFor(); await page.getByRole('button',{name:'Cập nhật',exact:true}).click();
    await page.locator('#hr-follow_up_result').fill('Đã hỗ trợ và theo dõi'); await page.getByRole('button',{name:'Lưu',exact:true}).click();
    await page.getByText('Đã lưu bản ghi.').waitFor(); await page.reload();
    await page.getByTestId('homeroom-timeline').getByText('Trao đổi giao diện thử nghiệm').waitFor();
    await page.getByTestId('homeroom-timeline').getByRole('button',{name:'Xem chi tiết'}).click();
    const detail = page.getByTestId('homeroom-detail'); await detail.getByText('Đã hỗ trợ và theo dõi',{exact:true}).waitFor();
    await detail.getByText('Lịch sử thay đổi').waitFor();
    console.log('PASS updated follow-up persists after reload with history via real UI/API');
  } finally { if(browser) await browser.close(); if(vite) vite.kill(); if(server) server.kill(); }
}
main().catch(error => { console.error('FAIL real Day 21 UI:',error.message); process.exitCode=1; });
