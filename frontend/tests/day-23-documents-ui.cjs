// UI-only tests: all API responses are mocked, no database writes.
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {startVite}=require('../../backend/tests/day-11-13-isolation.cjs');
const {chromium}=createRequire(process.env.THPT_PLAYWRIGHT_PACKAGE)('playwright');
let n=0;const check=(name,condition)=>{assert.ok(condition,name);console.log('PASS '+name);n++;};
async function main(){
  let vite,browser; const children=[{id:9,code:'HS001',full_name:'Minh Anh'},{id:10,code:'HS002',full_name:'Thu Hà'}];
  let template={id:1,revision:1,title:'Đơn nghỉ học',instructions:'Mẫu số một'};let records=[],postCount=0,received=false;
  let published={id:20,version:1,version_id:30,title:'Nội quy mẫu',type:'rules',audience:'family',content:'Nội quy bản một',published_at:'2026-12-01',effective_from:null,effective_to:null};
  let versions=[{...published,id:30,document_id:20,state:'published',revision:2,author:'demo.academic',created_at:'2026-12-01'}];
  try{
    vite=await startVite(process.env,1);browser=await chromium.launch({headless:true,executablePath:process.env.THPT_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    async function open(role){
      const context=await browser.newContext({viewport:{width:1200,height:900}});const page=await context.newPage();page.setDefaultTimeout(15000);
      await page.route('**/api/**',async route=>{const url=new URL(route.request().url()),p=url.pathname,m=route.request().method();if(!p.startsWith('/api/'))return route.continue();
        let status=200,data={permissions:[]};
        if(p==='/api/auth/me')data={user:{id:role==='GUARDIAN'?10:11,roles:[{code:role}]}};
        else if(p==='/api/auth/csrf')data={csrf_token:'mock'};
        else if(p==='/api/documents')data={items:[published]};
        else if(p==='/api/documents/20')data={item:published};
        else if(p==='/api/documents/manage'&&m==='GET')data={items:[{id:20,archived:false,versions}]};
        else if(p==='/api/documents/manage/20'&&m==='GET')data={item:{id:20,archived:false,versions}};
        else if(p==='/api/documents/manage/20/versions'&&m==='POST'){versions=[{...route.request().postDataJSON(),id:31,version:2,revision:1,state:'draft',author:'demo.academic'},...versions];data={item:{id:20,archived:false,versions}};}
        else if(p==='/api/leave-requests/template'&&m==='GET')data={item:template};
        else if(p==='/api/leave-requests/template'&&m==='PUT'){template={...route.request().postDataJSON(),id:template.id+1,revision:template.revision+1};data={item:template};}
        else if(p==='/api/leave-requests/students')data={items:children};
        else if(p==='/api/leave-requests'&&m==='GET')data={items:records.filter(r=>role==='ACADEMIC_AFFAIRS'||String(r.student_id)===url.searchParams.get('student_id'))};
        else if(p==='/api/leave-requests'&&m==='POST'){const body=route.request().postDataJSON();postCount++;if(postCount===1){template={...template,id:2,revision:2,instructions:'Mẫu số hai'};status=409;data={code:'FORM_VERSION_CONFLICT',current:template};}else{await new Promise(r=>setTimeout(r,300));const child=children.find(x=>x.id===body.student_id);const item={...body,id:1,code:'LN-00000001',student_name:child.full_name,student_code:child.code,status:'submitted',submitted_at:'2026-12-17',form:{...template}};records=[item];data={item,replayed:false};}}
        else if(p==='/api/leave-requests/1'&&m==='GET')data={item:{...records[0],status:received?'received':'submitted'}};
        else if(p==='/api/leave-requests/1/receive'){received=true;data={item:{...records[0],status:'received'}};}
        await route.fulfill({status,contentType:'application/json',body:JSON.stringify({data})});});
      return {context,page};
    }
    const family=await open('GUARDIAN'),p=family.page;await p.goto('http://127.0.0.1:'+vite.testPort+'/documents');
    await p.getByText('Nội quy mẫu').waitFor();await p.getByRole('button',{name:'Đọc nội quy'}).click();await p.getByText('Nội quy bản một').waitFor();
    check('đọc nội quy phiên bản đang hiệu lực',await p.getByText('Phiên bản 1').isVisible());
    await p.getByRole('link',{name:'Điền đơn'}).click();await p.locator('#leave-student').waitFor();await p.locator('#leave-student').selectOption('10');
    await p.getByRole('button',{name:'Xem lại'}).click();check('báo lỗi đúng trường khi bỏ trống',await p.getByText('Vui lòng nhập lý do.').isVisible());
    await p.locator('#leave-starts_on').fill('2026-12-20');await p.locator('#leave-ends_on').fill('2026-12-19');await p.locator('#leave-reason').fill('Khám bệnh giả lập');await p.getByRole('button',{name:'Xem lại'}).click();
    check('báo ngày kết thúc trước ngày bắt đầu',await p.getByText('Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.').isVisible());
    await p.locator('#leave-ends_on').fill('2026-12-21');await p.getByRole('button',{name:'Xem lại'}).click();check('xem lại đúng con được chọn',await p.getByRole('region',{name:'Xem lại'}).getByText('Thu Hà · HS002').isVisible());
    await p.getByRole('button',{name:'Gửi đơn'}).click();await p.getByRole('alert').filter({hasText:'Mẫu đã thay đổi'}).waitFor();check('xung đột mẫu giữ nguyên dữ liệu',await p.locator('#leave-reason').inputValue()==='Khám bệnh giả lập');
    await p.getByRole('button',{name:'Tải mẫu mới'}).click();await p.getByText('Mẫu số hai').waitFor();await p.getByRole('button',{name:'Xem lại'}).click();
    await p.getByRole('button',{name:'Gửi đơn'}).click();await p.locator('#leave-student:disabled').waitFor();check('khóa đổi con khi đang gửi',await p.locator('#leave-student').isDisabled());await p.getByText('LN-00000001',{exact:false}).first().waitFor();
    check('gửi đơn nhận mã và đúng người con',records.length===1&&records[0].student_id===10&&!!records[0].request_key);
    await p.goto('http://127.0.0.1:'+vite.testPort+'/documents');await p.getByRole('link',{name:'Xem đơn đã gửi'}).click();await p.getByText('Chưa có đơn trong phạm vi này.').waitFor();
    await p.locator('#leave-student').selectOption('10');await p.getByText('LN-00000001',{exact:true}).waitFor();await p.locator('#leave-student').selectOption('9');await p.getByText('Chưa có đơn trong phạm vi này.').waitFor();
    check('đổi con không hiện đơn của con khác',await p.getByText('LN-00000001',{exact:true}).count()===0);
    await p.locator('#leave-student').selectOption('10');await p.getByText('LN-00000001',{exact:true}).waitFor();await p.getByRole('button',{name:'Xem đơn',exact:true}).click();await p.getByText('Mẫu số hai',{exact:true}).waitFor();
    check('chi tiết giữ nội dung mẫu lúc nộp',await p.getByText('Mẫu số hai',{exact:true}).isVisible());
    await p.setViewportSize({width:390,height:844});check('giao diện mobile không tràn ngang',await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await family.context.close();
    const office=await open('ACADEMIC_AFFAIRS'),a=office.page;await a.goto('http://127.0.0.1:'+vite.testPort+'/leave-requests');await a.getByText('LN-00000001',{exact:true}).waitFor();await a.getByRole('button',{name:'Xem đơn',exact:true}).click();const receipt=a.waitForResponse(response=>response.url().endsWith('/api/leave-requests/1/receive'));await a.getByRole('button',{name:'Đã tiếp nhận đơn'}).click();await receipt;
    check('giáo vụ tiếp nhận đơn',received);await a.getByRole('button',{name:'Mẫu đơn',exact:true}).click();await a.locator('#template-instructions').fill('Mẫu số ba');await a.getByRole('button',{name:'Cập nhật mẫu'}).click();await a.getByText('Đã cập nhật mẫu.').waitFor();check('giáo vụ cập nhật phiên bản mẫu',template.revision===3);
    await a.goto('http://127.0.0.1:'+vite.testPort+'/documents');await a.getByRole('button',{name:'Quản lý tài liệu'}).click();await a.getByRole('button',{name:'Mở tài liệu'}).click();await a.getByRole('button',{name:'Soạn phiên bản mới'}).click();await a.locator('#doc-content').fill('Nội quy bản hai nháp');const draftSaved=a.waitForResponse(response=>response.request().method()==='POST'&&response.url().endsWith('/api/documents/manage/20/versions'));await a.getByRole('button',{name:'Lưu nháp'}).click();await draftSaved;await a.getByRole('heading',{name:'Phiên bản 2 · Bản nháp'}).waitFor();
    check('giáo vụ soạn bản mới, bản cũ vẫn là bản công bố',versions[0].state==='draft'&&published.version===1);
    await a.evaluate(()=>localStorage.setItem('thpt.language','en'));await a.reload();await a.getByRole('heading',{name:'Documents & forms',exact:true}).waitFor();check('giao diện tiếng Anh hiển thị',true);
    await office.context.close();console.log('TOTAL '+n+' day23 UI checks PASS');
  } finally {if(browser)await browser.close();if(vite)vite.kill();}
}
main().catch(e=>{console.error('FAIL day23 UI:',e.message);process.exitCode=1;});
