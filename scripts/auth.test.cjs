const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path'),fs=require('node:fs'),net=require('node:net');

test('Local email verification, persistent device login, reset and logout',async t=>{
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'swaan-mail-'));
  const probe=net.createServer().listen(0,'127.0.0.1');
  await once(probe,'listening');
  const {port}=probe.address();probe.close();await once(probe,'close');
  const php=spawn('php',['-S','127.0.0.1:'+port,'-t',path.resolve(__dirname,'../hosting')],{windowsHide:true,
    env:{...process.env,SWAAN_PRIVATE_DIR:tmp,SWAAN_TEST_MAILBOX:'1'}});
  t.after(()=>php.kill());
  await once(php.stderr,'data');php.stderr.resume();
  function client(){
    const jar={};
    return {jar,async send(data,status=200){
      const response=await fetch('http://127.0.0.1:'+port+'/api/session.php',{
        method:data==='logout'?'DELETE':data?'POST':'GET',body:data&&data!=='logout'?JSON.stringify(data):undefined,
        headers:{'Content-Type':'application/json','X-Swaan-Preview':'1',Cookie:Object.entries(jar).map(([k,v])=>k+'='+v).join('; ')}});
      const result=await response.json();
      assert.equal(response.status,status,result.error||'HTTP '+response.status);
      for(const value of response.headers.getSetCookie()){
        const [key,token]=value.split(';')[0].split('=');
        if(token==='deleted')delete jar[key];else jar[key]=token;
      }
      return result;
    }};
  }
  const a=client(),other=client();
  const email='signup@example.test',password='example-test-pass1';
  const signup={email,password,name:'Example'};
  const mail=()=>fs.readFileSync(path.join(tmp,'test-mail.txt'),'utf8');
  assert.equal((await a.send()).otp,true);
  await a.send(signup,422);
  const request={action:'request-code',email,purpose:'signup'};
  assert.deepEqual(await a.send(request),{requested:true});
  await a.send(request,429);
  const code=mail();
  assert.match((await other.send({...signup,code},422)).error,/verification session/i);
  assert.match((await a.send({...signup,code:'000000'},422)).error,/code is incorrect/i);
  const user=(await a.send({...signup,code})).user;
  assert.ok(user);
  const token=a.jar.SWAANDEVICE;
  assert.ok(token);
  delete a.jar.SWAANPREVIEW;
  assert.equal((await a.send()).user,user);
  const reset=client();
  await reset.send({...request,purpose:'reset'});
  const next='new-password-test';
  const change={action:'reset',email,code:mail(),password:next};
  await reset.send(change);
  await reset.send(change,422);
  assert.equal((await a.send()).user,null);
  const b=client();
  await b.send({email,password},401);
  assert.equal((await b.send({email,password:next})).user,user);
  const otpUser=client();
  const loginReq={action:'request-code',email,purpose:'login'};
  assert.deepEqual(await otpUser.send(loginReq),{requested:true});
  await otpUser.send(loginReq,429);
  const loginCode=mail();
  await other.send({action:'otp-login',email,code:loginCode},422);
  await otpUser.send({action:'otp-login',email,code:'000000'},422);
  const otpRes=await otpUser.send({action:'otp-login',email,code:loginCode});
  assert.equal(otpRes.user,user);
  assert.ok(otpUser.jar.SWAANDEVICE);
  await otpUser.send({action:'otp-login',email,code:loginCode},422);
  assert.deepEqual(await client().send({action:'request-code',email:'nobody@example.test',purpose:'login'}),{requested:true});
  const before=b.jar.SWAANDEVICE;
  await b.send('logout');
  const expired=client();expired.jar.SWAANDEVICE=before;
  assert.equal((await expired.send()).user,null);
  await expired.send({action:'google',code:'disabled'},403);
  const cp1=client(),cp2=client();
  await cp1.send({email,password:next});
  await cp2.send({email,password:next});
  await cp1.send({action:'change-password',currentPassword:'wrong-pass-1',newPassword:'updated-pass-12'},401);
  await cp1.send({action:'change-password',currentPassword:next,newPassword:'short'},422);
  assert.deepEqual(await cp1.send({action:'change-password',currentPassword:next,newPassword:'updated-pass-12'}),{changed:true});
  assert.equal((await cp2.send()).user,null);
  await client().send({email,password:next},401);
  assert.equal((await client().send({email,password:'updated-pass-12'})).user,user);
  const del1=client();
  await del1.send({email,password:'updated-pass-12'});
  await del1.send({action:'delete-account',password:'updated-pass-12',confirm:'NO'},422);
  await del1.send({action:'delete-account',password:'wrong-pass-1',confirm:'DELETE'},401);
  assert.deepEqual(await del1.send({action:'delete-account',password:'updated-pass-12',confirm:'DELETE'}),{deleted:true});
  assert.equal((await del1.send()).user,null);
  await client().send({email,password:'updated-pass-12'},401);
});
