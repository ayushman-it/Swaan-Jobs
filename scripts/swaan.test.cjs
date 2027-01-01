// Run with node --test scripts/swaan.test.cjs. No Metro or native runtime required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const {createRequire} = require('node:module');
const path = require('node:path');
const web = require('react-native-web');
let width = 390;
const modules = {
  'expo-router': {router:{},useFocusEffect:()=>{}},
  '@expo/ui/community/slider': {Slider:web.View},
  '@expo/ui/community/menu': {MenuView:web.View},
  'react-native': {...web,useWindowDimensions:()=>({width,height:844})},
  'react-native-safe-area-context': {SafeAreaView:web.View,useSafeAreaInsets:()=>({bottom:34,top:0,left:0,right:0})},
  'expo-image': {Image:()=>null},
};
for (const file of ['glass.ts','model.ts','search.ts','session.tsx','validation.tsx','Plans.tsx','ui.tsx','Motion.tsx','Identity.tsx','EmptyState.tsx','Jobs.tsx','radarTools.ts','useLiveRadar.ts','StreetMap.tsx','ProfileLocation.tsx','Company.tsx','Activity.tsx','Application.tsx','Discovery.tsx','DemoDiscovery.tsx','TabPages.tsx','SideMenu.tsx','Courses.tsx','Conversation.tsx','JobDetail.tsx','ProfileTools.tsx','Push.tsx','Workspace.tsx','Auth.tsx','Screen.tsx']) {
  const filename = path.resolve(__dirname,'../src/swaan',file);
  const local = createRequire(filename);
  const result = ts.transpileModule(fs.readFileSync(filename,'utf8'), {
    fileName:filename,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}
  });
  const target={};
  const resolve = name=>{
    if (/\.(svg|png)$/.test(name)) {
      assert.ok(fs.statSync(local.resolve(name)).size>0);
      return 1;
    }
    return modules[name]??local(name);
  };
  new Function('exports','require',result.outputText)(target,resolve);
  modules['./'+file.split('.')[0]]=target;
}
const {screens,ids,destination,validate,safeFields,couponTarget} = modules['./model'];
test('coupon outcomes',()=>{
  assert.equal(couponTarget(' swaan10 '),'coupon-applied');
  assert.equal(couponTarget('INVALID'),'coupon-invalid');
});
test('inventory, links and desktop destinations',()=>{
  assert.equal(ids.length,271);
  assert.equal(new Set(ids.map(k=>screens[k].name)).size,271);
  for (const id of ids){
    const spec=screens[id];
    assert.ok(spec.title && spec.actions.length,id);
    for(const [label,to] of spec.actions){
      assert.ok(label && screens[to],id+' -> '+to);
      assert.ok(screens[destination(to,true)]);
    }
  }
  assert.equal(destination('home',true),'desktop-home');
});
test('form validation and private field removal',()=>{
  assert.ok(validate(['Email address'],{'Email address':'bad'}));
  assert.equal(validate(['Email address'],{'Email address':'demo@example.org'}),'');
  assert.ok(validate(['Rating (1–5)'],{'Rating (1–5)':'6'}));
  assert.deepEqual(safeFields({Password:'demo','MFA code':'demo','Payment method':'demo',City:'Bilaspur'}),{City:'Bilaspur'});
});
test('key journeys have connected actions',()=>{
  for(const path of [
    'splash welcome sign-in home search saved-jobs',
    'job saved-confirmation saved-jobs',
    'job select-profile application-success application-details applications',
    'vacancy vacancy-requirements vacancy-preview vacancy-published manage-vacancy applicants applicant-status applicant-updated',
    'discover-skills expert-details booking skill-checkout booking-confirmation upcoming-booking in-progress completion rating-and-review',
    'checkout coupon-entry coupon-applied checkout payment-success',
    'post-requirement browse-requirements submit-offer my-offers offer-decision convert-to-booking',
    'admin-login-mfa admin-overview admin-company-verification admin-company-document-review'
  ]) {
    const route=path.split(' ');
    route.slice(1).forEach((to,i)=>assert.ok(screens[route[i]]?.actions.some(a=>a[1]===to),route[i]+' to '+to));
  }
});
for(const size of [320,390,1280]) test('React Native Web render at '+size,()=>{
  width=size;
  for (const id of ids) {
    const html=renderToStaticMarkup(React.createElement(modules['./Screen'].Screen,{id}));
    assert.ok(html.length>100,id);
    if(html.includes('id="swaan-tabs"'))assert.ok(html.includes('id="swaan-tab-screen"')&&html.includes('id="swaan-floating"'),id+' must share the bottom inset');
    assert.doesNotMatch(html,/Use sample (data|details|materials|files|information)|Web demo · Session active|Local demo · Simulated/i);
    if(id==='home')assert.match(html,/Explore jobs and talent in/);
    if(id==='chat'){assert.ok(html.includes('Write a message'));assert.equal(html.split('Hi Alex').length,2);}
    if(id==='alerts')for(const text of ['Filter Notifications','No notifications yet'])assert.ok(html.includes(text),text);
    if(id==='inbox-list'){assert.match(html,/Chat actions for Daily Crumb/);assert.ok(html.includes('Meera'));assert.ok(html.includes('Daily Crumb'));assert.ok(!html.includes('HR invitation'));}
    if(id==='home'&&size===390)for(const label of ['Home','Job Map','Times','Inbox','Profile'])assert.ok(html.includes('aria-label="'+label+'"'),label);
    if(id==='job')for(const label of ['Apply Now','Share','Save','Follow','About the role','Skills &amp; requirements'])assert.ok(html.includes(label),label);
  }
});

test('Job Map combines title and radius and separates adjacent labels',()=>{
  const {filterPins,compactPay,positionLabel,pinHeight,pinWidth}=modules['./radarTools'];
  const at={lat:17.4,lon:78.48};
  const pins=[{...at,title:'Mobile Designer'},{...at,title:'Cook'},{...at,title:'Designer',lat:17.43}];
  assert.equal(filterPins(pins,'DESIGN',1,at).length,1);
  assert.equal(filterPins(pins,'',1,at).length,2);
  assert.equal(filterPins(pins,'design',5,at).length,2);
  assert.equal(filterPins(pins,'',0,at,['design'],['Design']).length,2);
  assert.equal(filterPins(pins,'',1,at,['design','Cook'],['Design']).length,2);
  const choices=['cook','Mobile Designer'];
  assert.equal(filterPins(pins,'',1,at,choices).length,2);
  assert.equal(filterPins(pins,'',1,at,['Designer','Cook']).length,1);
  assert.equal(filterPins(pins,'',0,at,['Designer','Cook']).length,2);
  assert.equal(filterPins(pins,'',0,at,[]).length,3);
  assert.equal(compactPay('₹45,000–60,000/month'),'₹45k–60k/mo');
  const placed=[];
  for(let i=0;i<5;i++)positionLabel(190+i,330,390,680,placed);
  for(const [i,a] of placed.entries())for(const b of placed.slice(i+1))
    assert.ok(Math.abs(a.top-b.top)>=pinHeight||Math.abs(a.left-b.left)>=pinWidth);
});

test('Empty member pages and unsupported links offer a next step',()=>{
  for(const [base,expected] of Object.entries({
    'alerts':'Explore jobs','inbox-list':'Find people','followers':'Discover people',
    'following-list':'Discover people','candidate-public':'Member unavailable',
    'employer':'Find candidates','resume-manager':'Create job profile','applications':'Browse jobs','saved-jobs':'Browse jobs',
    'chat':'Chat unavailable','payment-success':'Page unavailable','profile':'Followers'
  })){
    const html=renderToStaticMarkup(React.createElement(modules['./Workspace'].Workspace,{base,go:()=>{}}));
    assert.ok(html.includes(expected),base+' missing '+expected);
    if(['applications','saved-jobs'].includes(base))assert.ok(!html.includes('Post a job'));
  }
});

test('Each invalid field gets its own message and corrections clear independently',()=>{
  const {fieldErrors,tooLong}=modules['./validation'];
  const fields=['Full name','Email address','Password'];
  const draft={'Email address':'bad',Password:'short'};
  const errors=fieldErrors(fields,draft,'sign-up');
  assert.deepEqual(Object.keys(errors),fields);
  assert.match(errors.Password,/10 characters/);
  draft['Email address']='user@example.test';
  assert.deepEqual(Object.keys(fieldErrors(fields,draft,'sign-up')),['Full name','Password']);
  assert.equal(tooLong('अ',3),false);
  assert.equal(tooLong('अ',2),true);
  assert.equal(fieldErrors(['Password','Confirm password'],{Password:'valid-secret','Confirm password':'wrong'},'new-password')['Confirm password'],'Passwords must match.');
});

test('Swaan loading states identify progress without blocking closed panels',()=>{
  const {Loading,Panel}=modules['./Motion'];
  const render=(component,props)=>renderToStaticMarkup(React.createElement(component,props));
  for(const props of [{},{profile:true},{compact:true}]){
    const html=render(Loading,props);
    assert.match(html,/Loading Swaan Jobs/);
    assert.match(html,/progressbar/);
  }
  assert.equal(render(Panel,{open:false,side:true,close:()=>{},children:'Menu'}),'');
});

test('Job spotlight keeps vacancy order without repeating talent cards',()=>{
  const html=renderToStaticMarkup(React.createElement(modules['./Jobs'].Spotlight,{
    items:[{id:1,title:'Cook',company:'Cafe',city:'Hyderabad'},{id:2,title:'Designer',company:'Studio',city:'Hyderabad'}],
    talent:[{owner:'member1',name:'Demo candidate',title:'Baker',city:'Hyderabad',availability:'Immediately',premium:1}]
  }));
  assert.equal((html.match(/View job/g)||[]).length,2);
  assert.doesNotMatch(html,/Demo candidate|View profile|Baker/);
  assert.ok(html.includes('Cook')&&html.indexOf('Cook')<html.indexOf('Designer'));
  assert.doesNotMatch(html,/Explore local jobs|Offer your skills/);
  assert.match(html,/align-items:flex-start/);
});

test('Skill match reflects only listed skills and handles missing requirements',()=>{
  const {skillMatch}=modules['./Application'];
  assert.equal(skillMatch('Figma, PHP, git','figma, Git').score,67);
  assert.equal(skillMatch('','PHP').score,null);
  assert.equal(skillMatch('PHP, php','PHP').score,100);
});

test('Application timeline only confirms recruiter actions that were recorded',()=>{
  const {applicationTimeline}=modules['./Application'];
  const job={id:1,status:'Submitted',removed:0,appliedAt:'2026-12-25 08:30:00'};
  const initial=applicationTimeline(job,[]);
  assert.equal(initial[0].state,'done');
  assert.match(initial[0].time,/25 Dec 2026.*:/);
  assert.equal(initial[1].state,'current');
  assert.equal(initial.at(-1).state,'pending');
  const history=[{job:1,action:'Viewed',created:'2026-12-25 09:00:00',id:1},{job:1,action:'Shortlisted',created:'2026-12-25 09:30:00',id:2},{job:1,action:'Call planned',created:'2026-12-25 09:40:00',id:3}];
  const steps=applicationTimeline({...job,status:'Shortlisted'},history);
  assert.equal(steps[1].title,'Profile viewed');
  assert.equal(steps[2].title,'Shortlisted');
  assert.equal(steps[3].title,'HR call planned');
  assert.ok(steps.slice(0,-1).every(step=>step.time));
  assert.equal(steps.at(-1).title,'Final selection');
  assert.equal(steps.at(-1).state,'pending');
  assert.equal(applicationTimeline({...job,status:'Declined'},[])[2].state,'closed');
});

test('Current location chooses only a nearby supported city',()=>{
  const {nearestSupportedCity}=modules['./ProfileLocation'];
  assert.equal(nearestSupportedCity(17.385,78.4867),'Hyderabad');
  assert.equal(nearestSupportedCity(22.0797,82.14),'Bilaspur');
  assert.equal(nearestSupportedCity(28.6139,77.209),undefined);
});
test('Profile shortcuts and hiring links stay distinct',()=>{
  const render=(component,props)=>renderToStaticMarkup(React.createElement(component,props));
  const noop=()=>{};
  const shortcuts=render(modules['./Discovery'].ProfileQuickActions,{create:noop,post:noop,companies:noop,skills:noop});
  for(const label of ['Create job profile','Post vacancy','Sell your skills','My company'])assert.ok(shortcuts.includes(label));
  assert.ok(!shortcuts.includes('Applied jobs'));
  const hiring=render(modules['./TabPages'].Hiring,{go:noop});
  for(const label of ['My job posts','Find candidates','Manage company','Verify company'])assert.ok(hiring.includes(label));
});

test('Plan comparison includes both monthly prices and cross-product limits',()=>{
 const plans=renderToStaticMarkup(React.createElement(modules['./Plans'].PlanComparison));
 for(const label of ['₹149','₹299','Yearly','Contact unlocks','24 hours','48 hours','Subscription rules','Live Job Finder'])assert.ok(plans.includes(label),label);
});

test('Annual prices reflect twelve monthly payments less savings',()=>{
 const plans=renderToStaticMarkup(React.createElement(modules['./Plans'].PlanComparison,{annual:true}));
 for(const label of ['₹1,499','₹2,999','Save ₹289/year','Save ₹589/year'])assert.ok(plans.includes(label),label);
});

test('Recruiter draft and incoming vacancy actions are separate',()=>{
  const render=props=>renderToStaticMarkup(React.createElement(modules['./Conversation'].Conversation,{name:'Alex',subtitle:'Hiring',lines:[],...props}));
  const draft=render({sender:'Studio · Designer',prefill:true,outreach:true});
  assert.match(draft,/Hi Alex, your profile/);
  assert.match(draft,/Studio · Designer/);
  const received=render({lines:[{mine:false,jobId:12,vacancy:'Designer',intro:{name:'Studio'},body:'Hello'}]});
  for(const action of ['Call HR','Message HR','WhatsApp'])assert.ok(received.includes(action));
  assert.doesNotMatch(received,/Hi Alex, your profile/);
});

test('Inbox exposes conversation actions and mutual contact options without a prior message',()=>{
  const html=renderToStaticMarkup(React.createElement(modules['./Activity'].Threads,{
    rows:[{peer:'a',id:17,name:'Recent contact',body:'Hello',time:'10:30',folder:'Inbox',unread:true}],
    mutual:[{id:'b',name:'New contact'}],go:()=>{},open:()=>{},move:()=>{}
  }));
  for(const label of ['Recent chats','Mutual connections','Start a conversation','Chat actions for Recent contact','Chat actions for New contact','Filter Inbox','Search messages'])assert.ok(html.includes(label),label);
  assert.ok(!html.includes('No messages yet'));
});

test('Free access modal replaces paid checkout',()=>{
  const source=require('node:fs').readFileSync('src/swaan/ui.tsx','utf8').split('export function PremiumDetails')[1];
  assert.match(source,/Congratulations!/);
  assert.match(source,/Everything is FREE/);
  assert.match(source,/Just Explore Now/);
  assert.doesNotMatch(source,/PlanComparison|Try Premium demo/);
});
test('Profile settings expose toggle state and destructive actions start unconfirmed',()=>{
  const render=props=>renderToStaticMarkup(React.createElement(modules['./ProfileTools'].Setting,{action:()=>{},...props}));
  for(const checked of [true,false]){
    const html=render({icon:'bell',title:'Job alerts',checked});
    assert.ok(html.includes('role="switch"')&&html.includes('aria-checked="'+checked+'"'));
  }
  const html=render({icon:'delete',title:'Remove résumé',confirm:'Confirm removal?'});
  assert.match(html,/Remove résumé/);
  assert.doesNotMatch(html,/Confirm removal/);
});

test('Tab spacing uses one inset and protects Android navigation',()=>{
  const {tabInset}=modules['./Screen'];
  for(const os of ['web','ios','android'])assert.equal(tabInset(0,os),8);
  assert.equal(tabInset(34,'ios'),20);
  assert.equal(tabInset(34,'web'),20);
  assert.equal(tabInset(48,'android'),48);
});

test('Smart search handles typos synonyms and exact public IDs',()=>{const {smartMatch}=modules['./search'];assert.equal(smartMatch('electrcian',['Electrical wiring']),true);assert.equal(smartMatch('programmer',['Software developer']),true);assert.equal(smartMatch('SWJ-AB12',['Unrelated'],['SWJ-AB12']),true);assert.equal(smartMatch('SWJ-AB13',['SWJ-AB13'],['SWJ-AB12']),false);});

test('Map service icons, real radius projection and missing distance are handled',()=>{const {mapGlyph,mapRadiusPixels,mapDistanceLabel}=modules['./radarTools'];assert.equal(mapGlyph('electrician'),'bolt');assert.equal(mapGlyph('plumber'),'wrench');assert.equal(mapGlyph('driver'),'car');assert.equal(mapGlyph('delivery'),'truck');assert.equal(mapGlyph(undefined,'Software engineer'),'computer');assert.equal(mapGlyph('unknown'),'brief');assert.equal(mapDistanceLabel(null),'Distance not available');assert.equal(mapDistanceLabel(1.24),'1.2 km away');assert.equal(mapRadiusPixels(0,22,4194304),0);assert.ok(mapRadiusPixels(5,22,4194304)>mapRadiusPixels(1,22,4194304));});

test('Posting age uses recorded dates and never invents a missing date',()=>{
 const {postedLabel}=modules['./ui'];const now=Date.parse('2027-01-04T12:00:00Z');
 assert.equal(postedLabel('2027-01-01 12:00:00',now),'Posted 3 days ago');
 assert.equal(postedLabel('2027-01-03 12:00:00',now),'Posted 1 day ago');
 assert.equal(postedLabel('2027-01-04 12:00:00',now),'Posted today');
 assert.equal(postedLabel(undefined,now),'');assert.equal(postedLabel('invalid',now),'');
});
