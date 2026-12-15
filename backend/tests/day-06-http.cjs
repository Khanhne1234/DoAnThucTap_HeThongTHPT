const {spawnSync} = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const name = 'd6-' + crypto.randomBytes(6).toString('hex');
const email = name + '@example.invalid';
const password = crypto.randomBytes(16).toString('hex');
const newPassword = crypto.randomBytes(16).toString('hex');
const fixture = path.join(__dirname,'day-06-fixture.php');
const database = process.env.THPT_DB_DATABASE || 'thpt_day06_test';
if (database !== 'thpt_day06_test' && !/^thpt_tmp_[a-f0-9]{24}$/.test(database)) throw Error('Invalid test database');
const mailbox = database.startsWith('thpt_tmp_') ? process.env.THPT_TEST_MAILBOX : path.join(__dirname,'../storage/private/day06-test-mailbox');
if (database.startsWith('thpt_tmp_') && (!/^thpt_tmp_[a-f0-9]{24}$/.test(database) || !mailbox || path.resolve(mailbox).toLowerCase() !== path.resolve(__dirname,'../storage/private/test-db-runs',database.slice(9)+'-mailbox').toLowerCase())) throw Error('Invalid per-run mailbox');
const port = Number(process.env.THPT_OTP_TEST_PORT || '18006');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid test port');
const offline = path.join(mailbox,'offline');
const php = 'C:/xampp1/php/php.exe';
let stage = 'setup', checks=0, created=false;
function setup(action) {
  const r=spawnSync(php,[fixture],{input:JSON.stringify({name,password,action}),env:{...process.env,THPT_DB_DATABASE:database}});
  if(r.status!==0) throw Error('Fixture failed');
}
function code(){return fs.readFileSync(path.join(mailbox,crypto.createHash('sha256').update(email).digest('hex')),'utf8');}
class Client {
  cookie='';
  async call(route, body, withCsrf=true) {
    const headers={};
    if(body!==undefined){
      if(withCsrf){const csrf=await this.call('/api/auth/csrf'); headers['X-CSRF-Token']=csrf.data.csrf_token;}
      headers['Content-Type']='application/json';
    }
    if(this.cookie)headers.Cookie=this.cookie;
    const res=await fetch('http://127.0.0.1:'+port+route,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});
    const ck=res.headers.get('set-cookie');if(ck)this.cookie=ck.split(';')[0];
    const value=await res.json(); return {...value,status:res.status};
  }
}
function check(label,condition){assert.ok(condition,label);console.log('PASS '+label);checks++;}
(async()=>{
  if(database.startsWith('thpt_tmp_')) { const identity=await fetch('http://127.0.0.1:'+port+'/__test_identity'); assert.equal(identity.status,200); assert.equal((await identity.json()).database,database,'wrong test server database'); }
  setup('create');
  created=true;
  const a=new Client(), b=new Client(), c=new Client();
  stage='login';let r=await a.call('/api/auth/login',{username:name,password});
  if (r.status !== 200) console.log('login HTTP '+r.status+' code '+(r.data?.code || 'none'));
  check('password-only login',r.status===200 && r.data.user.username===name);
  check('security change enforces CSRF',(await a.call('/api/auth/security/email/start',{email,password},false)).status===403);
  stage='email verification';r=await a.call('/api/auth/security/email/start',{email,password});
  check('email verification started',r.status===200&&r.data.pending);
  let first=code();
  check('wrong code rejected',(await a.call('/api/auth/security/email/verify',{code:'invalid'})).status===422);
  check('email verified',(await a.call('/api/auth/security/email/verify',{code:first})).status===200);
  check('challenge single use',(await a.call('/api/auth/security/email/verify',{code:first})).status!==200);
  stage='enable';r=await a.call('/api/auth/security/email-otp/enable',{password});
  check('enable second factor',r.status===200&&(await a.call('/api/auth/security')).data.enabled);
  setup('advance');
  stage='pending login';r=await b.call('/api/auth/login',{username:name,password});
  check('login requires OTP',r.status===200&&r.data.pending&&!r.data.user);
  check('me is inaccessible while pending',(await b.call('/api/auth/me')).status===401);
  check('status restores challenge',(await b.call('/api/auth/otp/status')).data.pending);
  check('resend cooldown enforced',(await b.call('/api/auth/otp/resend',{})).status===429);
  const loginCode=code();
  check('wrong login OTP rejected',(await b.call('/api/auth/otp/verify',{code:'000000'===loginCode?'111111':'000000'})).status===422);
  check('valid OTP creates session',(await b.call('/api/auth/otp/verify',{code:loginCode})).data.user.username===name);
  check('OTP cannot be reused',(await c.call('/api/auth/otp/verify',{code:loginCode})).status!==200);
  setup('advance');
  stage='disable';r=await b.call('/api/auth/security/email-otp/disable',{password});
  check('disable requires existing email OTP',r.data.pending&&r.data.purpose==='security');
  check('disable verified',(await b.call('/api/auth/security/verify',{code:code()})).status===200&&!(await b.call('/api/auth/security')).data.enabled);
  check('previous session revoked',(await a.call('/api/auth/me')).status===401);
  setup('advance');
  stage='recovery';r=await c.call('/api/auth/recovery/start',{username:name});
  check('recovery generic response',r.status===200);
  const recoveryCode=code();
  check('recovery OTP valid',(await c.call('/api/auth/recovery/verify',{code:recoveryCode})).status===200);
  check('password reset',(await c.call('/api/auth/recovery/reset',{password:newPassword,confirmation:newPassword})).status===200);
  check('old session revoked',(await b.call('/api/auth/me')).status===401);
  check('old password rejected',(await a.call('/api/auth/login',{username:name,password})).status===401);
  check('new password accepted',(await c.call('/api/auth/login',{username:name,password:newPassword})).status===200);
  check('expired recovery grant rejected',(await c.call('/api/auth/recovery/reset',{password:newPassword,confirmation:newPassword})).status!==200);
  await c.call('/api/auth/logout',{});
  setup('advance');
  stage='mail failure';fs.writeFileSync(offline,'');
  r=await c.call('/api/auth/security');
  check('anonymous security denied',r.status===401);
  await c.call('/api/auth/login',{username:name,password:newPassword});
  r=await c.call('/api/auth/security/email/start',{email,password:newPassword});
  check('mail delivery failure reported',r.status===503);
  fs.unlinkSync(offline);
  stage='expiration';setup('advance');
  r=await c.call('/api/auth/security/email/start',{email,password:newPassword});
  check('new verification after mail recovery',r.status===200);
  setup('expire');
  check('expired OTP rejected',(await c.call('/api/auth/security/email/verify',{code:code()})).status===410);
  check('cancel pending flow',(await c.call('/api/auth/security/cancel',{})).status===200);
  stage='attempt and send limits'; setup('advance');
  r=await c.call('/api/auth/security/email/start',{email,password:newPassword});
  check('new OTP starts after window',r.status===200);
  let current=code();
  const wrong=current==='000000'?'111111':'000000';
  for(let i=0;i<5;i++) check('wrong OTP attempt '+(i+1),(await c.call('/api/auth/security/email/verify',{code:wrong})).status===422);
  check('valid OTP rejected after five failures',(await c.call('/api/auth/security/email/verify',{code:current})).status===429);
  check('fresh challenge cannot bypass attempt limit',(await c.call('/api/auth/security/email/start',{email,password:newPassword})).status===429);
  setup('advance');
  r=await c.call('/api/auth/security/email/start',{email,password:newPassword});
  check('limit resets after window',r.status===200);
  check('repeat send before cooldown is rejected',(await c.call('/api/auth/security/resend',{})).status===429);
  const oldCode=code();
  setup('cooldown');
  r=await c.call('/api/auth/security/resend',{});
  check('resend after cooldown',r.status===200);
  let newer=code();
  if(oldCode !== newer) check('old code invalid after resend',(await c.call('/api/auth/security/email/verify',{code:oldCode})).status===422);
  setup('cooldown');
  check('third send permitted',(await c.call('/api/auth/security/resend',{})).status===200);
  setup('cooldown');
  check('fourth send blocked',(await c.call('/api/auth/security/resend',{})).status===429);
  console.log('TOTAL '+checks+' checks PASS (isolated DB and test mailbox, not SMTP)');
})().catch(e=>{console.error('FAIL stage='+stage+' '+e.message);process.exitCode=1}).finally(()=>{
 if(created)try{if(fs.existsSync(offline))fs.unlinkSync(offline);setup('cleanup');const file=path.join(mailbox,crypto.createHash('sha256').update(email).digest('hex'));if(fs.existsSync(file))fs.unlinkSync(file);console.log('Fixture cleaned');}catch{console.error('Fixture cleanup failed');process.exitCode=1}
});
