// Read-only login check for development accounts; no credentials are printed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const base = process.env.THPT_TEST_URL || 'http://127.0.0.1:8000';
const accounts = JSON.parse(fs.readFileSync(path.join(__dirname, '../storage/private/dev-day12-users.local.json'), 'utf8'));
const names = ['demo.literature', 'demo.physics', 'demo.chemistry', 'demo.biology'];
const cookie = response => (response.headers.getSetCookie?.()[0] || response.headers.get('set-cookie') || '').split(';')[0];
(async () => {
  for (const username of names) {
    const csrf = await fetch(base + '/api/auth/csrf');
    assert.equal(csrf.status, 200);
    const initialCookie = cookie(csrf);
    const token = (await csrf.json()).data.csrf_token;
    const login = await fetch(base + '/api/auth/login', {method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':token, Cookie:initialCookie}, body:JSON.stringify({username,password:accounts[username].password})});
    assert.equal(login.status, 200, username + ' login');
    const loginResult = await login.json();
    assert(!loginResult.data?.requires_otp, username + ' unexpectedly requires OTP');
    const sessionCookie = cookie(login) || initialCookie;
    const me = await fetch(base + '/api/auth/me',{headers:{Cookie:sessionCookie}});
    assert.equal(me.status, 200, username + ' session');
    const data = (await me.json()).data.user;
    assert.equal(data.username, username);
    assert.deepEqual(data.roles.map(role=>role.code), ['SUBJECT_TEACHER']);
    const assignments = await fetch(base + '/api/teachers/me/assignments',{headers:{Cookie:sessionCookie}});
    assert.equal(assignments.status, 200, username + ' assignments');
    assert((await assignments.json()).data.items.length >= 1, username + ' has no assignment');
    console.log('PASS ' + username + ' login, subject-only role, and own assignments');
  }
  console.log('TOTAL 4 development subject-teacher logins PASS');
})().catch(error=>{console.error('FAIL ' + error.message);process.exitCode=1;});
