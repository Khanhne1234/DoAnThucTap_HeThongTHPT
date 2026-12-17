// Read-only regression against running local demo; never log credentials or record data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { chromium } = createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
const base = process.env.THPT_UI_BASE || 'http://127.0.0.1:5173';
const users = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../backend/storage/private/dev-users.local.json'), 'utf8'));
const roles = process.env.THPT_SCROLL_TEST_ROLES?.split(',') || ['demo.management','demo.academic','demo.subject','demo.homeroom','demo.teacher','demo.student','demo.guardian'];

async function login(browser, username, viewport) {
  const context = await browser.newContext({viewport});
  const page = await context.newPage(); page.setDefaultTimeout(15000);
  await page.goto(base+'/login');
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(users[username].password);
  await page.locator('form button[type=submit]').click();
  await page.waitForURL('**/dashboard');
  await page.waitForLoadState('networkidle');
  await page.locator('.sidebar-scroll a').first().waitFor({state:'attached'});
  return {context,page};
}

// Add a transient long block to the current page to exercise routes even when
// local demo data happens to be too short to scroll. It does not touch app data.
async function scrollSource(page) {
  await page.evaluate(() => {
    document.querySelector('.dashboard-main').style.minHeight = '2000px';
    window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
  });
  const metrics=await page.evaluate(() => ({y:window.scrollY,doc:document.documentElement.scrollHeight,body:document.body.scrollHeight,main:document.querySelector('.dashboard-main')?.getBoundingClientRect().height,viewport:innerHeight}));
  assert.ok(metrics.y > 100, 'test source must actually scroll: '+JSON.stringify(metrics));
}

async function expectTopAndShell(page, label) {
  await page.waitForFunction(() => window.scrollY <= 1, null, {timeout:5000});
  const geometry = await page.evaluate(() => {
    const shell = document.querySelector('.dashboard-shell').getBoundingClientRect();
    const sidebar = document.querySelector('.dashboard-desktop-sidebar .school-sidebar');
    const box = sidebar && sidebar.getClientRects().length ? sidebar.getBoundingClientRect() : null;
    return {shellTop:shell.top,shellBottom:shell.bottom,height:innerHeight,sideTop:box?.top,sideBottom:box?.bottom};
  });
  assert.ok(geometry.shellTop <= 1 && geometry.shellBottom >= geometry.height-1, `${label}: shell should cover the viewport, without an empty footer gap`);
  if (geometry.sideTop !== undefined) assert.ok(geometry.sideTop <= 1 && geometry.sideBottom >= geometry.height-1, `${label}: desktop sidebar should fill the viewport`);
}

async function expectNoDocumentGap(page,label) {
  const dimensions=await page.evaluate(async () => {
    document.querySelector('.dashboard-main').style.removeProperty('min-height');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const shellEnd=document.querySelector('.dashboard-shell').getBoundingClientRect().bottom+window.scrollY;
    return {documentEnd:document.documentElement.scrollHeight,shellEnd,height:innerHeight};
  });
  assert.ok(dimensions.documentEnd<=Math.max(dimensions.shellEnd,dimensions.height)+2,
    `${label}: document extends below shell: ${JSON.stringify(dimensions)}`);
}

async function desktop(browser, username) {
  const {context,page}=await login(browser,username,{width:1365,height:655});
  try {
    const sidebar=page.locator('.dashboard-desktop-sidebar .sidebar-scroll');
    const links=[...new Set(await sidebar.locator('a[href^="/"]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href'))))];
    assert.ok(links.length>3, `${username}: expected visible navigation links`);
    for (const href of links) {
      await page.goto(base+'/dashboard');
      await page.waitForLoadState('networkidle');
      const link=sidebar.locator('a[href="'+href+'"]').first();
      await link.waitFor({state:'attached'}); await link.scrollIntoViewIfNeeded();
      await scrollSource(page);
      const box=await link.boundingBox();
      assert.ok(box && box.y>=0 && box.y+box.height<=655, `${username} ${href}: target should remain visible while content is scrolled: ${JSON.stringify(box)}`);
      const menuOffset=await sidebar.evaluate(node=>node.scrollTop);
      await link.click();
      await page.waitForURL(url=>url.pathname===href);
      await expectTopAndShell(page,`${username} ${href}`);
      assert.ok(Math.abs((await sidebar.evaluate(node=>node.scrollTop))-menuOffset)<=1, `${username} ${href}: menu scroll position should stay independent`);
      await expectNoDocumentGap(page,`${username} ${href}`);
    }
    // Re-selecting the current sidebar item after a long detail page must not
    // leave the interface at the old document offset.
    await page.goto(base+'/documents');
    const same=sidebar.locator('a[href="/documents"]');await same.scrollIntoViewIfNeeded();
    await scrollSource(page);await same.click();await expectTopAndShell(page,`${username} current sidebar item`);await expectNoDocumentGap(page,`${username} current sidebar item`);
    if(username==='demo.academic') {
      await page.goto(base+'/leave-requests');
      await page.getByRole('heading',{name:'Đơn xin nghỉ học',exact:true}).waitFor();
      await expectNoDocumentGap(page,'academic leave request');
      await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      const bottom=await page.evaluate(()=>({shell:document.querySelector('.dashboard-shell').getBoundingClientRect().bottom,side:document.querySelector('.dashboard-desktop-sidebar .school-sidebar').getBoundingClientRect().bottom,height:innerHeight}));
      assert.ok(bottom.shell>=bottom.height-1 && bottom.side>=bottom.height-1,'academic leave request: sidebar and background must reach viewport bottom');
    }
    console.log(`PASS ${username}: ${links.length} sidebar links and current item`);
  } finally {await context.close();}
}

async function mobile(browser, username, target) {
  const {context,page}=await login(browser,username,{width:390,height:844});
  try {
    await scrollSource(page);
    await page.locator('.mobile-bottom-nav a[href="/timetables"]').click();
    await page.waitForURL(url=>url.pathname==='/timetables');
    await expectTopAndShell(page,`${username} mobile bottom navigation`);
    await expectNoDocumentGap(page,`${username} mobile bottom navigation`);
    const opener=page.getByRole('button',{name:'Mở menu'});await opener.click();
    const dialog=page.getByRole('dialog');const targetLink=dialog.locator('a[href="'+target+'"]');
    await targetLink.scrollIntoViewIfNeeded();await targetLink.click();
    await page.waitForURL(url=>url.pathname===target);await dialog.waitFor({state:'hidden'});
    await expectTopAndShell(page,`${username} mobile`);
    assert.ok(await opener.evaluate(button=>button===document.activeElement), 'closing mobile sidebar restores focus');
    console.log(`PASS ${username}: mobile drawer navigation and focus`);
  } finally {await context.close();}
}

async function main() {
  const browser=await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try {
    for(const role of roles)await desktop(browser,role);
    await mobile(browser,'demo.academic','/leave-requests');
    await mobile(browser,'demo.guardian','/documents');
  } finally {await browser.close();}
}
main().catch(error=>{console.error('FAIL sidebar scroll:',error.message);process.exitCode=1;});
