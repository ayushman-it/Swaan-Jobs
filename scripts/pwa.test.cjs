const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=path=>fs.readFileSync(__dirname+'/../public'+path);
test('Standalone icons match the manifest',()=>{
  const m=JSON.parse(read('/pwa/manifest.json'));
  assert.equal(m.display,'standalone');
  assert.equal(m.start_url,'/');
  for(const icon of [...m.icons,{src:'/pwa/swaan-180.png',sizes:'180x180'}]){
    const file=read(icon.src);
    assert.equal(file.readUInt32BE(16)+'x'+file.readUInt32BE(20),icon.sizes);
  }
});
test('Browser prompt is consumed once and installation updates the UI',async()=>{
  const window=new EventTarget();
  vm.runInNewContext(String(read('/pwa/install.js')),{window,Event,navigator:{}});
  const event=new Event('beforeinstallprompt',{cancelable:true});
  let count=0;
  event.prompt=()=>count++;
  event.userChoice=Promise.resolve({outcome:'accepted'});
  window.dispatchEvent(event);
  assert.ok(event.defaultPrevented&&window.swaanInstall.ready);
  assert.equal(await window.swaanInstall.prompt(),'accepted');
  assert.equal(await window.swaanInstall.prompt(),'unavailable');
  assert.equal(count,1);
  window.dispatchEvent(new Event('appinstalled'));
  assert.ok(window.swaanInstall.installed);
});
test('Offline fallback handles page navigation and leaves API responses alone',async()=>{
  const handlers={},origin='https://example.test';
  const self={location:{origin},addEventListener:(name,cb)=>handlers[name]=cb};
  vm.runInNewContext(String(read('/sw.js')),{self,URL,fetch:async()=>{throw Error()},caches:{match:key=>key}});
  function request(path){
    let result;
    handlers.fetch({request:{url:origin+path,method:'GET',mode:'navigate'},respondWith:r=>result=r});
    return result;
  }
  assert.equal(await request('/?screen=alerts'),'/pwa/offline.html');
  assert.equal(request('/api/work.php'),undefined);
});

test('Installed app fetches the release-versioned service worker',async()=>{
  const window=new EventTarget();window.isSecureContext=true;
  const calls=[];const navigator={serviceWorker:{register:(url,opts)=>{calls.push({url,opts});return Promise.resolve();}}};
  vm.runInNewContext(String(read('/pwa/install.js')),{window,navigator,document:{currentScript:{src:'https://example.test/pwa/install.js?release=abc123'}},URL,Event});
  window.dispatchEvent(new Event('load'));
  assert.equal(calls[0].url,'/sw.js?release=abc123');
  assert.equal(calls[0].opts.updateViaCache,'none');
});

test('Push refreshes visible clients and opens alerts from a background notification',async()=>{
  const handlers={},shown=[],messages=[],opened=[];
  const page={visibilityState:'visible',postMessage:m=>messages.push(m)};
  const self={location:{origin:'https://example.test'},clients:{matchAll:async()=>[page],openWindow:url=>opened.push(url)},registration:{showNotification:(title,payload)=>shown.push({title,payload})},addEventListener:(key,fn)=>handlers[key]=fn};
  vm.runInNewContext(String(read('/sw.js')),{self,URL});
  let work;
  const event={data:{json:()=>({data:{event:'12',body:'You have a new message.'}})},waitUntil:p=>work=p};
  handlers.push(event);await work;
  assert.equal(messages.length,1);assert.equal(shown.length,0);
  page.visibilityState='hidden';handlers.push(event);await work;
  assert.equal(shown.length,1);assert.equal(shown[0].payload.tag,'swaan-12');
  handlers.notificationclick({...event,notification:{close(){}}});await work;
  assert.equal(opened[0],'https://example.test/?screen=alerts');
});
