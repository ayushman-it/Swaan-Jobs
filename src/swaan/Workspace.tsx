import {smartMatch,isPublicId} from './search';
import {usePush} from './Push';
import {useLiveRadar} from './useLiveRadar';
import {PlanTeaser} from './Plans';
import {ProfileLocation} from './ProfileLocation';
import {Discovery,ProfileQuickActions,type DirectoryGroups} from './Discovery';
import {skillMatch,ApplyReview,ApplySuccess,Tracking,type AppliedJob,type ApplicationEvent} from './Application';
import {AvatarSetup,Portrait,Career,ProfileActions,type Talent} from './Identity';
import {Threads,Notifications,localTime} from './Activity';
import {Loading,Panel,SwitchTrack} from './Motion';
import {checkText,FieldError,useValidation} from './validation';
import {EmptyState} from './EmptyState';
import {Image} from 'expo-image';
import {CompanyForm,type Company} from './Company';
import {StreetMap,centerOf} from './StreetMap';
import {JobSummary,SponsoredBanner,CategoryGrid,TimesEntry,CandidateHighlight,Spotlight,categories,categoryName} from './Jobs';
import {cities} from './model';
import {Conversation,type RecruiterContact} from './Conversation';
import {router} from 'expo-router';
import {JobDetail} from './JobDetail';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import {CertificateList,CertificatesEditor,parseCertificates,Setting,FileChoice,MoreFields,complete,readDetails,generate} from './ProfileTools';
import {Animated,AccessibilityInfo,Linking,AppState,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {api,changePassword,deleteAccount,initial,useSession} from './session';
import {ShareApp,PremiumDetails,Button,FormStepper,s,type Go} from './ui';

type Entry={created?:string;publicId?:string;extra?:string;active?:number;archived?:number;radar?:number;boostUntil?:number;contactPhone?:string;whatsapp?:string;hrNote?:string;headline?:string;certificates?:string;achievements?:string;resumePublic?:number;individual?:number;visible?:number;projects?:string;availability?:string;lat?:number;lon?:number;category?:string;status?:string;pay?:string;schedule?:string;experience?:string;skills?:string;saved?:number;id:number;owner:string;kind:string;title:string;detail:string;city:string;photo:number;resume:number;applied:number};
type Person={publicId?:string;publicEmail?:string;businessEmail?:string;followerCount?:number;followingCount?:number;saved?:number;avatar?:string;id:string;name:string;following:number;follower:number};
type PlanState={tier:'free'|'plus'|'pro';period?:string;hours:number;limits:Record<string,number>;used:Record<string,number>;reset:number;ends?:number;cancelled?:boolean;contacts?:string[];
  activity?:{actor:string;entry:number;kind:string;stamp:number}[];stats?:{visitors:number;followers:number;applications:number};performance?:{title:string;saves:number;applications:number}[]};
type Board={customCategories?:string[];mutual?:boolean;account?:{preferred?:number;public_email:string;business_email:string;details:string};premium?:PlanState;offers?:{entry:number;buyer:string;owner:string;title:string;amount:number;status:string}[];contacts?:RecruiterContact[];outreach?:boolean;lifetime?:boolean;appliedJobs?:AppliedJob[];applicationHistory?:ApplicationEvent[];available?:number;talent?:Talent[];folders?:Record<string,string>;unread?:{actor:string}[];archived?:{id:number;title:string}[];canMessage:boolean;companies:Record<string,Company>;events:{id:number;actor:string;action:string;job:number;seen:number;created:string;profileId?:number;route?:string}[];courses:number;me:string;people:Person[];entries:Entry[];
  messages:{vacancy?:string;intro?:number;id:number;sender:string;recipient:string;body:string;sent:string}[];
  applications:{hasPhone?:number;applicantPhone?:string;job:number;applicant:string;status?:string;callPlan?:string;skills?:string;experience?:string;title:string;detail:string;city?:string;schedule?:string;availability?:string;projects?:string}[]};
const web=Platform.OS==='web';
async function request(action:string,id=0,fields?:Record<string,string|File>){
  const body=fields?new FormData():undefined;
  for(const [key,value] of Object.entries(fields||{}))body?.append(key,value);
  const response=await fetch(api+'?work='+action+'&id='+id,{credentials:'include',...(web&&!fields?{cache:'no-store' as const}:{}),
    headers:{'X-Swaan-Preview':'1'},method:fields?'POST':'GET',body});
  if(!response.ok)throw Error((await response.json()).error||'Request failed');
  return response;
}
function Photo({id,version}:{id:number;version:number}){
  const [src,set]=useState('');
  useEffect(()=>{
    let active=true,url='';
    request('photo',id).then(r=>r.blob()).then(blob=>{
      if(active){url=URL.createObjectURL(blob);set(url);}
    }).catch(()=>{if(active)set('');});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[id,version]);
  return src?<img src={src} alt="Profile" style={{width:84,height:84,borderRadius:0,objectFit:'cover'}}/>:null;
}
const controlPaths={refresh:'M20 8a8 8 0 1 0 1 7M20 3v5h-5',external:'M7 17 17 7M7 7h10v10',people:'M16 21v-2a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v2M16 4a4 4 0 0 1 0 8M21 21v-2a5 5 0 0 0-3-4M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',arrow:'M4 12h15m-6-6 6 6-6 6',radar:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8',brief:'M3 7h18v14H3zM8 7V3h8v4M3 13h18M10 13v3h4v-3'} as const;
function ControlIcon({name,size=18,color='#151515'}:{name:keyof typeof controlPaths;size?:number;color?:string}){
  return <Image source={{uri:'data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+controlPaths[name]+'"/></svg>')}} style={{width:size,height:size}} contentFit="contain"/>;
}
const homeHeadlines=[['Find your next opportunity','अपनी अगली नौकरी खोजें'],['Local professionals, one click away','प्लंबर, ड्राइवर और इलेक्ट्रीशियन खोजें'],['Your skills. Your earnings.','आपका हुनर, आपकी कमाई']] as const;
function HomeHeadline(){
 const [index,setIndex]=useState(0),[reduce,setReduce]=useState(true);
 const opacity=useRef(new Animated.Value(1)).current;
 useEffect(()=>{let active=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(active)setReduce(v);}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);return()=>{active=false;sub.remove();};},[]);
 useEffect(()=>{if(reduce){opacity.setValue(1);return;}const timer=setInterval(()=>{Animated.timing(opacity,{toValue:0,duration:180,useNativeDriver:Platform.OS!=='web'}).start(({finished})=>{if(finished){setIndex(i=>(i+1)%homeHeadlines.length);Animated.timing(opacity,{toValue:1,duration:240,useNativeDriver:Platform.OS!=='web'}).start();}});},4000);return()=>{clearInterval(timer);opacity.stopAnimation();};},[reduce,opacity]);
 return <View style={{gap:5}}><Animated.View style={{opacity,minHeight:78,justifyContent:'center',gap:3}}><Text accessibilityRole="header" style={s.title}>{homeHeadlines[index][0]}</Text><Text style={{fontSize:13,color:'#555'}}>{homeHeadlines[index][1]}</Text></Animated.View><View style={{flexDirection:'row',gap:5}}>{homeHeadlines.map((v,i)=><Pressable key={v[0]} accessibilityRole="button" accessibilityLabel={v[0]} accessibilityState={{selected:i===index}} onPress={()=>{opacity.stopAnimation();opacity.setValue(1);setIndex(i);}} style={{paddingVertical:6}}><View style={{width:i===index?24:10,height:3,backgroundColor:i===index?'#A6C51C':'#DADDD4'}}/></Pressable>)}</View></View>;
}
export function Workspace({base:route,go,listing,headerSearch,onSearch}:{base:string;go:Go;listing?:string;headerSearch?:string;onSearch?:(v:string)=>void}){
  const aliases:Record<string,string>={'candidates':'search','candidate':'candidate-public','withdraw-application':'applications','withdrawn':'applications','notifications-read':'alerts',applicants:'listings','manage-vacancy':'listings','application-details':'applications','saved-confirmation':'saved-jobs','company-public':'candidate-public','expert-public':'candidate-public','explore-categories':'home','explore-all-jobs':'search','profile-preferences':'profile','select-profile':'my-job-profiles','edit-skill-listing':'my-skill-listings','create-skill-listing':'my-skill-listings','vacancy':'listings','settings':'profile','global-settings':'profile'};
  const base=Object.hasOwn(aliases,route)?aliases[route]:route;
  const {notify,update,demo,member,accountId,clearSession}=useSession();
  const [remote,set]=useState<Board>();
  const data:Board|undefined=member?(remote?.me===accountId?remote:undefined):{canMessage:false,companies:{},events:[],me:'demo',people:[],messages:[],applications:[],courses:0,
    entries:Object.entries(demo.forms).filter(([k])=>k.startsWith('portfolio-')).map(([k,f])=>({
      id:Number(k.slice(10)),title:f.title,city:f.city,detail:f.detail,kind:f.kind,owner:'demo',applied:0,photo:0,resume:0,
      skills:f.skills,pay:f.pay,schedule:f.schedule,experience:f.experience,visible:Number(f.visible||0),availability:f.availability,projects:f.projects,
    }))};
  const [error,fail]=useState('');
  const [busy,wait]=useState(false);
  const [peer,jobContext]=base==='chat'?(listing||'').split(':'):[];
  const [recruitFor,setRecruitFor]=useState('');
  const approach=(candidate:string,job:number)=>router.push({pathname:'/',params:{screen:'chat',listing:candidate+':'+job}});
  const select=(id:string)=>router.push({pathname:'/',params:{screen:'chat',listing:id}});
  const [viewing,setViewing]=useState('');
  const [allProducts,browseProducts]=useState(false);
  const [search,filter]=useState('');
  const [limit,setLimit]=useState(10);
  useEffect(()=>setLimit(10),[search,allProducts,base]);
  const [step,setStep]=useState(0);
  const [resumeFile,setResumeFile]=useState<File>();
  const [appliedSuccess,setAppliedSuccess]=useState(false);
  const [version,bump]=useState(0);
  const [editing,edit]=useState<Entry|undefined>(base==='create-job-profile'?{
    id:0,title:'',detail:'',city:demo.city,kind:'profile',visible:1,owner:'',photo:0,resume:0,applied:0}:undefined);
  const [offerTarget,offer]=useState<Entry>();
  const [amount,price]=useState('');
  const [confirmCancel,askCancel]=useState(false);
  const push=usePush(base==="alerts"&&member?accountId:"");
  const liveRadar=useLiveRadar(base==='radar'&&member,member,accountId,count=>{
    notify({message:count===1?'New live match nearby! Check notifications.':count+' new live matches nearby!'});
  });
  const plan=data?.premium;
  const viewed=useRef('');
  useEffect(()=>{
    if(!member||base!=='candidate-public'||!listing||!data)return;
    const [owner,id]=listing.split(':');
    const profile=data.talent?.find(t=>t.owner===owner&&(!id||String(t.profileId)===id));
    if(!profile?.profileId||owner===data.me||viewed.current===listing)return;
    viewed.current=listing;
    void request('visit',profile.profileId,{}).catch(()=>{viewed.current='';});
  },[member,base,listing,data]);
  const [contacts,setContacts]=useState<{publicEmail:string;businessEmail:string}>();
  const [accountModal,setAccountModal]=useState<'password'|'delete'|null>(null);
  const [pwForm,setPwForm]=useState({current:'',next:'',confirm:'',show:false,busy:false,error:''});
  const [delForm,setDelForm]=useState({password:'',confirm:'',busy:false,error:''});

  const [boostTarget,setBoostTarget]=useState<Entry>();
  const [gate,setGate]=useState('');
  const [planTab,setPlanTab]=useState<'Benefits'|'Usage'|'Insights'>('Benefits');
  const showGate=(title:string)=>{setPlanTab('Benefits');askCancel(false);setGate(title)};
  const issues:Record<string,string>={};
  if(editing){
    checkText(issues,'title',editing.kind==='product'?'a product name':'a title',editing.title,120);
    checkText(issues,'detail',editing.kind==='profile'?'a professional summary':'a description',editing.detail,2000,editing.kind==="profile");
    checkText(issues,'city','a location',editing.city,80);
    const extras=editing.kind==='product'||editing.kind==='skill'?['pay'] as const:editing.kind==='profile'?['skills'] as const:editing.kind==='job'?['pay','schedule','experience','skills'] as const:[];
    if(editing.hrNote&&/(?:[0-9][ .()+-]*){8}|wa\.me|whatsapp\.com/i.test(editing.hrNote))issues.hrNote='Use the separate contact fields for numbers and WhatsApp.';
    for(const k of ['contactPhone','whatsapp'] as const)if(editing[k]&&!/^\+[1-9]\d{7,14}$/.test(editing[k]!))issues[k]='Include the country code, e.g. +919876543210';
    if(editing.kind==='profile'){
      checkText(issues,'projects','projects',editing.projects,1600,true);
      checkText(issues,'achievements','achievements',editing.achievements,1600,true);
      checkText(issues,'availability','availability',editing.availability,100,true);
    }
    for(const key of extras)checkText(issues,key,key,editing[key],250,editing.kind!=='profile');
  }
  const form=useValidation(issues);
  const [uploadError,setUploadError]=useState<{key:string;message:string}>();
  const [companyMode,changeCompany]=useState<'post'|'setup'|'edit'|null>(base==='listings'&&listing==='new'?'post':base==='business'||base==='company-onboarding'?'edit':null);
  const [tab,filterPeople]=useState(listing==='companies'?'companies':base==='followers'?'followers':listing==='saved'?'saved':base==='following-list'||listing==='following'?'following':'everyone');
  const visit=(id:string)=>router.push({pathname:'/',params:{screen:'candidate-public',listing:id}});
  const [choosing,choose]=useState(base==='job'&&listing?.endsWith(':apply')===true);
  const [profile,pick]=useState(0);
  const serial=useRef(0);
  const refresh=useCallback(async()=>{
    const n=++serial.current;
    try{
      const next=await (await request('list&peer='+encodeURIComponent(peer||''))).json();
      if(n===serial.current){
        if(next.me!==accountId)throw Error('Your account changed. Reopen Swaan Jobs to continue.');
        if(!next.people?.some((p:Person)=>p.id===accountId)||!Array.isArray(next.entries))throw Error('Profile incomplete. Please refresh.');
        set(next);fail('');
        if(peer&&next.unread?.some((u:{actor:string})=>u.actor===peer))await request('read',0,{peer});
        return next as Board;
      }
    }catch(e){if(n===serial.current)fail(e instanceof Error?e.message:'Connection failed');}
  },[peer,accountId]);
  useFocusEffect(useCallback(()=>{
    if(!member)return;
    void refresh();
    const live=['inbox-list','chat','alerts','applications'].includes(base);
    const listings=['profile','home','connections','search','job','radar','saved-jobs','listings','candidate-public'].includes(base)||base.startsWith('explore-');
    const active=()=>Platform.OS==='web'?!document.hidden:AppState.currentState==='active';
    const resume=()=>{if(active())void refresh();};
    if(Platform.OS==='web')document.addEventListener('visibilitychange',resume);
    if(Platform.OS==='web')window.addEventListener('swaan-activity',resume);
    const subscription=Platform.OS==='web'?undefined:AppState.addEventListener('change',resume);
    const timer=live||listings?setInterval(resume,live?6000:20000):undefined;
    return ()=>{
      if(Platform.OS==='web')document.removeEventListener('visibilitychange',resume);
      if(Platform.OS==='web')window.removeEventListener('swaan-activity',resume);
      subscription?.remove();
      clearInterval(timer);
      serial.current++;
    };
  },[base,refresh,member]));
  async function save(action:string,message:string,id=0,fields:Record<string,string|File>={}){
    if(busy)return false;
    if(action==='entry'&&!form.check()){
      if(editing?.kind==='profile'){
        const first=Object.keys(issues)[0];
        setStep(['title','detail','city','contactPhone'].includes(first)?0:['experience','skills','schedule'].includes(first)?1:2);
      }
      return false;
    }
    if(action==='photo'||action==='resume')setUploadError(undefined);
    if(!member){
      const forms={...demo.forms};
      const key='portfolio-'+(id||Date.now());
      if(action==='remove')delete forms[key];
      else if(action==='entry'&&editing){
        forms[key]=fields as Record<string,string>;
      }else return false;
      update({forms});form.reset();edit(undefined);fail('');
      notify({message,undo:action==='remove'?()=>update({forms:demo.forms}):undefined});
      return true;
    }
    wait(true);fail('');
    try{
      await request(action,id,fields);
      if(action==='avatar'){
        const synced=await refresh();
        const stored=synced?.people.find(p=>p.id===accountId)?.avatar;
        if(!stored||(fields.image?!stored.startsWith('data:image/'):stored!==fields.style)){
          notify({message:'Could not confirm photo. Refresh your profile.'});return false;
        }
        notify({message});return true;
      }
      if(action==='entry'){form.reset();edit(undefined);setStep(0);setResumeFile(undefined);}

      if(action==='apply'){choose(false);setAppliedSuccess(true);}
      if(action==='photo')bump(v=>v+1);
      notify({message,undo:action==='remove'?()=>{void save('restore','Restored',id);}:undefined});
      await refresh();return true;
    }catch(e){
      const issue=e instanceof Error?e.message:'Unable to save';
      if(issue==='Job unavailable'||action==='apply')void refresh();
      if(action==='photo'||action==='resume')setUploadError({key:action+'-'+id,message:issue});
      else if(action!=='entry')fail(issue);
      if(action==='entry')form.reject(/^Check (\w+)/.exec(issue)?.[1]||'',issue);
      else notify({message:issue});
      return false;
    }
    finally{wait(false);}
  }
  async function download(id:number){
    try{
      const a=document.createElement('a');
      const blob=await (await request('resume',id)).blob();a.href=URL.createObjectURL(blob);
      a.download=blob.type==='application/pdf'?'resume.pdf':'resume.docx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{fail('Resume unavailable');}
  }
  const link=(label:string,target:string)=><Button label={label} onPress={()=>go(target)}/>;
  const status=<>
    <Panel open={!!offerTarget} close={()=>offer(undefined)}><View style={{padding:18,gap:14}}>
      <Text style={s.title}>Make an offer</Text><Text>{offerTarget?.title} · {offerTarget?.pay}</Text>
      <TextInput style={s.input} accessibilityLabel="Offer in rupees" value={amount} maxLength={7} keyboardType="number-pad" onChangeText={v=>price(v.replace(/[^0-9]/g,''))} placeholder="Amount in ₹"/>
      {!/^[1-9][0-9]{0,6}$/.test(amount)?<Text style={s.muted}>Enter a positive amount in whole rupees.</Text>:<Button primary label="Send offer" onPress={async()=>{if(offerTarget&&await save('offer','Offer sent',offerTarget.id,{amount}))offer(undefined);}}/>}
      <Button label="Cancel" onPress={()=>offer(undefined)}/></View></Panel><Panel open={!!boostTarget} close={()=>setBoostTarget(undefined)}><View style={{padding:18,gap:14}}>
    <Text style={s.title}>Boost vacancy</Text><Text style={s.section}>{boostTarget?.title}</Text>
    <Text style={{lineHeight:21}}>Highlight this job for up to {plan?.hours} hours and alert available candidates who match at least half of its skills. Each candidate receives one match alert per job.</Text>
    <Text style={s.muted}>Vacancy boosts used this month · {plan?.used.job} / {plan?.limits.job}</Text>
    <Button primary label={'Boost for '+plan?.hours+' hours'} onPress={()=>{if(boostTarget&&!busy){void save('boost-job','Vacancy boosted for '+plan?.hours+' hours',boostTarget.id,{});setBoostTarget(undefined);}}}/>
    <Button label="Cancel" onPress={()=>setBoostTarget(undefined)}/></View></Panel><Panel open={!!gate} close={()=>showGate('')}><ScrollView contentContainerStyle={{padding:18,gap:14}}>
    <View style={s.row}><Text style={[s.title,{flex:1}]}>{gate}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close plans" hitSlop={10} onPress={()=>showGate('')}><Text style={{fontSize:24}}>×</Text></Pressable></View>
    {!!plan?.hours&&<View accessibilityRole="tablist" style={{flexDirection:'row',backgroundColor:'#F5F6F1'}}>
      {(['Benefits','Usage','Insights'] as const).map(tab=><Pressable accessibilityRole="tab" accessibilityState={{selected:planTab===tab}} key={tab} onPress={()=>{setPlanTab(tab);askCancel(false)}} style={{flex:1,minHeight:42,alignItems:'center',justifyContent:'center',backgroundColor:planTab===tab?'#D5F542':'transparent'}}><Text style={{fontWeight:'600'}}>{tab}</Text></Pressable>)}
    </View>}
    {(!plan?.hours||planTab==='Benefits')&&<PremiumDetails active={data?.canMessage} onExplore={()=>showGate('')}/>}
    {!!plan?.hours&&planTab==='Usage'&&<View style={{gap:12}}>
      <Text style={s.section}>Swaan {plan.tier==='pro'?'Pro':'Plus'} · {plan.period}</Text>
      <Text style={s.muted}>Monthly usage · {plan.reset===plan.ends?'Term ends':'Resets'} {new Date(plan.reset*1000).toLocaleDateString()}</Text>
      {Object.entries({profile:'Profile boosts',job:'Vacancy boosts',skill:'Skill boosts',contact:'Contact unlocks'}).map(([key,label])=><View key={key} style={s.row}><Text style={{flex:1}}>{label}</Text><Text style={{fontWeight:'700'}}>{plan.used[key]} / {plan.limits[key]}</Text></View>)}
      {!!plan.ends&&<Text>Access through {new Date(plan.ends*1000).toLocaleDateString()}</Text>}
      {plan.cancelled?<Text>Renewal cancelled</Text>:['monthly','annual'].includes(plan.period||'')&&(confirmCancel?<><Text>Benefits continue until your paid term ends.</Text><Button label="Confirm cancellation" onPress={()=>{askCancel(false);void save('cancel-renewal','Renewal cancelled');}}/><Button label="Keep subscription" onPress={()=>askCancel(false)}/></>:<Button label="Cancel renewal" onPress={()=>askCancel(true)}/>)}
    </View>}
    {!!plan?.hours&&planTab==='Insights'&&<View style={{gap:12}}>
      <Text style={s.section}>Performance</Text>
      <Text>{plan.stats?.visitors} visitors this month · {plan.stats?.followers} followers · {plan.stats?.applications} applications</Text>
      {plan.performance?.map((j,i)=><Text key={i}>{j.title} · {j.saves} saves · {j.applications} applications</Text>)}
      <Text style={s.section}>Visitors & interested customers</Text>
      {!plan.activity?.length&&<Text style={s.muted}>No activity this billing month.</Text>}
      {plan.activity?.map((v,i)=><Pressable accessibilityRole="button" key={i} onPress={()=>{showGate('');visit(v.actor);}}><Text>{data?.people.find(p=>p.id===v.actor)?.name} · {v.kind==='visit'?'Profile visit':'Skill enquiry'} ↗</Text>{plan.tier==='pro'&&<Text style={s.muted}>{data?.entries.find(e=>e.id===v.entry)?.title} · {new Date(v.stamp*1000).toLocaleString()}</Text>}</Pressable>)}
    </View>}
  </ScrollView></Panel>{!!error&&<Text accessibilityRole="alert" style={{color:'#ab1424'}}>{error}</Text>}
    {busy&&<Text style={s.muted}>Saving…</Text>}</>;
  if(!data&&!error)return <Loading profile={base==='profile'}/>;
  if(!data)return <View style={s.card}>{status}<Button label="Retry" onPress={refresh}/>
    <Button label="Sign out" onPress={()=>update(initial)}/></View>;
  const {me,entries,people,messages,applications,companies,events}=data;
  const company=companies[me];
  const skillActions=(e:Entry)=><View style={[s.row,{flexWrap:'wrap'}]}>
    <Button label="Enquire" onPress={()=>{void request('interest',e.id,{}).catch(()=>{});select(e.owner);}}/>
    <Button primary label="Make offer" onPress={()=>{if(!data.canMessage)return showGate('Make a skill offer');price('');offer(e);}}/>
  </View>;
  const vacancies=entries.filter(e=>e.owner===me&&e.kind==='job'&&!e.individual);
  const previousJob=jobContext==='inbox'?messages.find(m=>m.sender===me&&m.recipient===peer&&m.intro)?.intro:undefined;
  const recruiting=company&&vacancies.find(e=>e.id===previousJob||String(e.id)===jobContext);
  const suggestions=(job:Entry)=>{
    if(!company||job.owner!==me||job.kind!=='job'||job.individual)return null;
    const matches=(data.talent||[]).filter(t=>t.owner!==me&&t.available!==0&&t.looking!==0&&!!t.premium&&!data.applications.some(a=>a.job===job.id&&a.applicant===t.owner))
      .map(t=>({t,...skillMatch(job.skills,t.skills)})).filter(m=>m.matched.length&&2*m.matched.length>=m.requirements.length)
      .sort((a,b)=>b.matched.length-a.matched.length||Number(!!b.t.boosted)-Number(!!a.t.boosted)||Number(b.t.city===job.city)-Number(a.t.city===job.city)).filter((m,i,all)=>all.findIndex(x=>x.t.owner===m.t.owner)===i);
    return <View style={{gap:10,padding:12,backgroundColor:'#F5F6F1'}}>
      {job.boostUntil&&job.boostUntil>Date.now()/1000?<Text style={{fontWeight:'700'}}>Boosted until {new Date(job.boostUntil*1000).toLocaleString()}</Text>:<Button primary label="Boost vacancy ↗" onPress={()=>data.canMessage?setBoostTarget(job):showGate('Boost vacancy')}/>}
      <Text style={s.section}>Suggested candidates</Text>
      <Text style={{fontSize:12,color:'#555'}}>Only you can see this · Premium profiles · 50%+ skill match</Text>
      {!matches.length&&<Text style={s.muted}>{job.skills?'No Premium profiles match the listed skills yet.':'Add skills to this vacancy to see matches.'}</Text>}
      {matches.map(({t,matched,score})=><View key={t.owner} style={[s.card,{gap:8}]}>
        <Text style={s.section}>{name(t.owner)}</Text><Text>{t.title} · {t.city}</Text>
        <Text style={s.muted}>{score}% skill match · {matched.join(', ')}</Text>
        <View style={[s.row,{flexWrap:'wrap'}]}><Button label="View profile" onPress={()=>visit(t.owner+':'+t.profileId)}/>
        <Button primary label={'Message as '+company.name} onPress={()=>approach(t.owner,job.id)}/></View>
      </View>)}
      <Button label="Browse all candidates" onPress={()=>go('candidates')}/>
    </View>;
  };
  const home=base==='home';
  const category=categories.includes(base)&&base!=='explore-all-jobs'?base:'';
  const open=(id:number)=>router.push({pathname:'/',params:{screen:'job',listing:String(id)}});
  const name=(id:string)=>people.find(p=>p.id===id)?.name||'Member';
  const employer=(e:Entry)=>!e.individual&&e.kind==='job'&&companies[e.owner]?.name||name(e.owner);
  const profiles=entries.filter(x=>x.kind==='profile');

  const personal=['profile','my-job-profiles','resume-manager','create-job-profile','edit-job-profile'].includes(base);
  const skills=base.includes('skill');
  const product=base==='products';
  const kind=product?'product':personal?'profile':skills?'skill':'job';
  const inbox=base==='inbox-list'||base==='chat';
  const network=inbox||['connections','followers','following-list'].includes(base);
  const mine=(product&&!allProducts)||['listings','employer','my-skill-listings'].includes(base);
  const shown=entries.filter(e=>e.kind===kind&&(!category||e.category===category)&&(base!=='applications'||e.applied)&&(base!=='saved-jobs'||e.saved)&&(!mine||e.owner===me)&&(base!=='listings'||!listing||listing==='new'||String(e.id)===listing)&&
    (isPublicId(search)||!(base==='radar'||home||category||base==='search')||e.city.trim().toLowerCase()===demo.city.toLowerCase()||(base!=='radar'&&e.city.toLowerCase()==='remote'))&&
    smartMatch(search,[e.title,e.detail,e.city,employer(e),e.skills],[e.publicId]));
  const newEntry=(city:string):Entry=>({id:0,title:'',detail:'',city,kind,visible:kind==='profile'?1:undefined,owner:me,photo:0,resume:0,applied:0,
    individual:company?0:1,category:category||'other',...centerOf(city)});
  const limited=member&&!data.canMessage&&profiles.length>0;
  const create=()=>{
    if(personal&&limited){showGate('Add another job profile');return;}
    if(kind==='job'){if(company)edit({...newEntry(company.city),individual:0});else changeCompany('setup');return;}

    edit(newEntry(demo.city));
  };
  const startEdit=(e:Entry)=>{setStep(0);setResumeFile(undefined);const c=data.contacts?.find(item=>item.id===e.id);edit({...e,contactPhone:c?.contactPhone,hrNote:c?.hrNote,whatsapp:c?.whatsapp});};
  if(!personal&&!network&&!product&&!home&&!category&&!mine&&!['discover-skills','search','menu','candidate-public','company-onboarding','business','applications','saved-jobs','job','alerts','radar'].includes(base))
    return <EmptyState kind="work" title="Page unavailable" detail="This page is not available for your account." label="Open menu" action={()=>go('menu')}/>;
  if(companyMode==='post'&&company&&!editing)return <View style={{padding:20,gap:16}}><Text style={s.title}>Post vacancy</Text>
    <Text style={s.muted}>Hiring as {company.name}</Text><Button primary label="Continue to job details" onPress={()=>{changeCompany(null);edit({...newEntry(company.city),individual:0});}}/>
    <Button label="Manage company" onPress={()=>go('business')}/>
  </View>;
  if(companyMode)return <CompanyForm existing={company} city={demo.city} error={error} busy={busy} posting={companyMode==='setup'||companyMode==='post'}
    cancel={()=>{changeCompany(null);fail('');if(base==='business'||base==='company-onboarding')go('profile');}}
    submit={async fields=>{
      if(await save('company','Company saved',0,fields)){
        changeCompany(null);
        if(companyMode==='setup'||companyMode==='post')edit({...newEntry(String(fields.city)),individual:0});
        else if(base==='business'||base==='company-onboarding')go('profile');
      }
    }}/>;
  if(base==='radar'){
    const located=shown.filter(e=>e.lat!=null&&e.lon!=null);
    const liveIds=new Set(liveRadar.jobs.map(j=>j.id));
    const merged=[
      ...liveRadar.jobs,
      ...located.filter(e=>!liveIds.has(e.id)).map(e=>({...e,company:employer(e)})),
    ];
    const first=merged[0];
    const hasVacancy=entries.some(e=>e.kind==='job'&&e.owner===me);
    const radarOn=liveRadar.settings.sharing;
    const hiringOn=liveRadar.settings.hiringLive;
    const bar=member?<View style={{backgroundColor:'white',borderRadius:18,borderWidth:1,borderColor:'#DFE2D8',padding:8,gap:6,shadowColor:'#151515',shadowOpacity:.1,shadowRadius:10,shadowOffset:{width:0,height:4},elevation:3}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:5}}>
        <Pressable accessibilityRole="switch" accessibilityLabel="Live radar" accessibilityState={{checked:radarOn,disabled:liveRadar.busy}} disabled={liveRadar.busy} onPress={()=>void liveRadar.setSharing(!radarOn)}
          style={{flex:1,minWidth:0,minHeight:44,borderRadius:22,paddingHorizontal:7,backgroundColor:radarOn?'#D5F542':'#F5F6F1',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,opacity:liveRadar.busy?0.65:1}}>
          <ControlIcon name="radar" size={16}/><Text style={{fontSize:12,fontWeight:'700',color:'#151515'}}>{radarOn?'Radar on':'Radar off'}</Text>
        </Pressable>
        {hasVacancy&&<Pressable accessibilityRole="switch" accessibilityLabel="Hiring live" accessibilityState={{checked:hiringOn,disabled:liveRadar.busy}} disabled={liveRadar.busy} onPress={()=>void liveRadar.setHiringLive(!hiringOn)}
          style={{flex:1,minWidth:0,minHeight:44,borderRadius:22,paddingHorizontal:7,backgroundColor:hiringOn?'#151515':'#F5F6F1',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,opacity:liveRadar.busy?0.65:1}}>
          <ControlIcon name="brief" size={16} color={hiringOn?'#D5F542':'#151515'}/><Text style={{fontSize:12,fontWeight:'700',color:hiringOn?'#D5F542':'#151515'}}>{hiringOn?'Hiring live':'Hire nearby'}</Text>
        </Pressable>}
      </View>
      {!!liveRadar.message&&<Text accessibilityRole="alert" style={{fontSize:11,color:'#555'}}>{liveRadar.message}</Text>}
      {radarOn&&liveRadar.status==='active'&&!liveRadar.message&&<Text style={{fontSize:11,lineHeight:15,color:'#555',paddingHorizontal:4,textAlign:'center'}}>{merged.length} map jobs · {liveRadar.jobs.length} live matches{hiringOn?' · '+liveRadar.candidates.length+' candidates':''} · Approx. locations</Text>}
    </View>:undefined;
    return <StreetMap key={demo.city} city={demo.city} initial={first&&first.lat!=null&&first.lon!=null?{lat:first.lat,lon:first.lon}:undefined}
      jobs={merged} candidates={liveRadar.candidates} radarKm={liveRadar.settings.radiusKm}
      onRadarKmChange={member?km=>void liveRadar.setRadius(km):undefined}
      open={open} openCandidate={(owner,profileId)=>visit(owner+':'+profileId)} topBar={bar}/>;
  }
  if(base==='alerts')return <Notifications events={events} status={<>{status}{push}</>} go={go}
    name={id=>companies[id]?.name||name(id)} jobTitle={id=>entries.find(j=>j.id===id)?.title}
    read={()=>save('read','Notifications read')} open={e=>{
      if(!e.seen)void request('read',e.id,{}).catch(()=>notify({message:'Could not mark as read'}));
      if(e.action.startsWith('times-'))router.push({pathname:'/times',params:e.job?{post:String(e.job)}:{}});
      else if(e.action.startsWith('local-'))router.push({pathname:'/local-gigs',params:{page:e.action.startsWith('local-booking-')?'bookings':'dashboard'}});
      else if(e.action==='job-match')open(e.job);
      else if(e.action==='candidate-match')visit(e.actor+(e.profileId?':'+e.profileId:''));
      else if(e.action==='message')select(e.actor);
      else if(e.action==='follow')visit(e.actor);
      else if(e.action==='applied')go('listings');
      else if(e.job)router.push({pathname:'/',params:{screen:'applications',listing:String(e.job)}});
      else go('applications');
    }}/>;
  const title=category?categoryName(category):base==='applications'?'My applications':product?(allProducts?'Products':'My products'):base==='resume-manager'?'Résumés':personal?'Job profiles':base==='saved-jobs'?'Saved jobs':personal?name(me):base==='radar'?'Jobs in '+demo.city:skills?(mine?'My skills':'Skills'):mine?'My job posts':'Find work';
  const follow=(p:Person)=><Button label={p.following?'Following ✓':p.follower?'Follow back':'+ Follow'} onPress={()=>
    save(p.following?'unfollow':'follow',p.following?'Unfollowed '+p.name:'Following '+p.name,0,{peer:p.id})}/>;
  const person=(p:Person)=><View key={p.id} style={[s.row,{padding:15,borderRadius:14,backgroundColor:'white'}]}>
    <Pressable accessibilityRole="button" onPress={()=>visit(p.id)} style={[s.row,{flex:1,minWidth:0}]}>
      <Portrait name={p.name} value={p.avatar} size={44}/><View style={{flex:1}}><Text numberOfLines={1} style={{fontWeight:'700',fontSize:15,lineHeight:20}}>{p.name}</Text><Text numberOfLines={1} style={s.muted}>{data.talent?.find(t=>t.owner===p.id)?.title||companies[p.id]?.name||'Member'}</Text></View>
    </Pressable>
    {follow(p)}
  </View>;
  const others=people.filter(p=>p.id!==me).sort((a,b)=>{
    const rank=(p:Person)=>messages.find(m=>m.sender===p.id||m.recipient===p.id)?.id||0;
    return rank(b)-rank(a);
  });
  if(base==='inbox-list'){
    const byId=new Map(people.map(person=>[person.id,person]));
    const unread=new Set(data.unread?.map(u=>u.actor));
    const rows=messages.map(m=>{
      const id=m.sender===me?m.recipient:m.sender;
      return {peer:id,id:m.id,name:(m.intro&&m.sender!==me?companies[id]?.name:undefined)||byId.get(id)?.name||'Member',logo:m.intro&&m.sender!==me?companies[id]?.logo:undefined,avatar:m.intro?undefined:byId.get(id)?.avatar,
        body:(m.sender===me?'You · ':'')+(m.vacancy?m.vacancy+' · ':'')+m.body,time:localTime(m.sent),folder:data.folders?.[id]||'Inbox',unread:unread.has(id)};
    });
    return <Threads viewProfile={visit} mutual={others.filter(p=>p.follower&&p.following&&!rows.some(r=>r.peer===p.id)&&!data.folders?.[p.id])} rows={rows} go={go} status={status} open={id=>select(id+':inbox')} move={(row,folder)=>{
      void save('thread',folder==='Delete'?'Chat deleted for you':folder==='Spam'?'Spam report saved':'Moved to '+folder,row.id,{peer:row.peer,folder});
    }}/>;
  }
  const incomingCompany=peer&&!recruiting&&(jobContext==='company'||messages.some(m=>m.sender===peer&&m.intro))?companies[peer]:undefined;
  if(peer&&others.some(p=>p.id===peer))return <Conversation unlock={data.canMessage&&!(data.mutual&&!recruiting&&!incomingCompany)&&!plan?.contacts?.includes(peer)?()=>save('unlock','Contact unlocked',0,{peer}):undefined} contacts={data.contacts?.filter(c=>c.kind==='job'&&c.owner===peer&&(jobContext==='company'||messages.some(m=>m.sender===peer&&m.intro===c.id)))} outreach={!!recruiting&&data.outreach} sender={recruiting?company!.name+' · '+recruiting.title:undefined} canMessage={data.canMessage||!!data.mutual&&!recruiting&&!incomingCompany} prefill={!!recruiting&&jobContext!=='inbox'} key={peer+':'+(jobContext||'')} company={incomingCompany} name={incomingCompany?.name||name(peer)} busy={busy} error={error}
    subtitle={recruiting?'Candidate conversation':incomingCompany?'Hiring team':'Private conversation'} send={body=>save('message','Message sent',recruiting?.id||0,{peer,body})}
    lines={messages.filter(m=>m.sender===peer||m.recipient===peer).reverse().map(m=>({jobId:m.intro,vacancy:m.vacancy,body:m.body,mine:m.sender===me,time:m.sent.replace(' ','T')+'Z',intro:m.intro?companies[m.sender]:undefined}))}/>;
  const tabs=[
    ['Everyone','everyone','connections',others],
    ['Followers','followers','followers',others.filter(p=>p.follower)],
    ['Following','following','following-list',others.filter(p=>p.following)]
  ] as const;
  const savedPeople=others.filter(p=>p.saved);
  const visiblePeople=(tab==='saved'?savedPeople:(tabs.find(t=>t[1]===tab)??tabs[0])[3]).filter(p=>
    [p.name,companies[p.id]?.name].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  if(base==='chat')return <EmptyState kind="inbox" title="Chat unavailable" detail="Choose a conversation from your inbox." label="Inbox" action={()=>go('inbox-list')}/>;
  if(base==='candidate-public'){
    const [ownerId,profileId]=listing?.split(':')||[];
    const p=people.find(p=>p.id===ownerId);
    if(!p)return <EmptyState kind="people" title="Member unavailable" detail="Look for another member in People." label="People" action={()=>go('connections')}/>;
    const org=route==='company-public'?companies[p.id]:undefined;
    const career=data.talent?.find(t=>t.owner===p.id&&(!profileId||String(t.profileId)===profileId));
    if(route==='company-public'&&!org)return <EmptyState kind="work" title="Company unavailable" detail="Explore other openings." label="Find jobs" action={()=>go('search')}/>;
    if(!org)return <View style={s.fill}><ScrollView style={{flex:1}} contentContainerStyle={{padding:16,gap:14}}>
      {status}
      <View style={[s.card,{width:'100%',padding:12,flexDirection:'row',alignItems:'center',gap:12}]}>
        <View style={{width:58,height:58,flexShrink:0,borderRadius:29,overflow:'hidden',borderWidth:1,borderColor:'#E4E6DF'}}><Portrait name={p.name} value={p.avatar} size={56} rounded/></View>
        <View style={{flex:1,flexBasis:0,minWidth:0,gap:4,alignItems:'flex-start'}}>
          <Text style={{width:'100%',fontSize:17,lineHeight:21,fontWeight:'700',color:'#151515',flexShrink:1}}>{p.name}</Text>
          {!!p.publicEmail&&<Text accessibilityRole="link" accessibilityLabel={p.publicEmail} selectable style={{width:'100%',fontSize:12,lineHeight:16,color:'#62675C',fontWeight:'400',flexShrink:1}} onPress={()=>Linking.openURL('mailto:'+p.publicEmail)}>{p.publicEmail.replace(/([@._-])/g,'$1\u200B')}</Text>}
          {!!career?.premium&&<Text style={{alignSelf:'flex-start',maxWidth:'100%',fontSize:11,lineHeight:15,fontWeight:'700',color:'#151515',backgroundColor:'#D5F542',paddingHorizontal:8,paddingVertical:3,borderRadius:8,overflow:'hidden',marginTop:1}}>✦ Swaan Premium</Text>}
          {!!p.follower&&<Text style={s.muted}>Follows you</Text>}
        </View>
      </View>
      <View style={[s.row,{backgroundColor:'#F3F7E3',padding:12,borderWidth:1,borderColor:'#E0E8C5',borderRadius:14}]}>{[[p.followerCount||0,'Followers'],[p.followingCount||0,'Following']].map(([count,label])=><View key={label} style={{flex:1,alignItems:'center',gap:3}}><Text style={s.section}>{count}</Text><Text style={s.muted}>{label}</Text></View>)}{p.id!==me&&!!p.following&&!!p.follower&&<Text style={{fontWeight:'600',fontSize:12}}>Connected</Text>}</View>
      {p.id===me?link('Manage job profiles','my-job-profiles'):<>
        <View style={[s.row,{flexWrap:'wrap'}]}>{follow(p)}<Button label="Personal message" onPress={()=>select(p.id)}/>
          {!!company&&!!career&&<Button primary label={'Message as '+company.name} onPress={()=>setRecruitFor(p.id)}/>}
          <Panel open={!!recruitFor} close={()=>setRecruitFor('')}><ScrollView contentContainerStyle={{padding:18,gap:12}}>
            <Text style={s.title}>Choose a vacancy</Text><Text style={s.muted}>Contact {p.name} as {company?.name}. You can review your message before sending.</Text>
            {vacancies.map(j=><Button key={j.id} label={j.title+' · '+j.city} onPress={()=>{setRecruitFor('');approach(p.id,j.id);}}/>)}
            {!vacancies.length&&<Button label="Post a vacancy" onPress={()=>{setRecruitFor('');go('listings');}}/>}
            <Button label="Cancel" onPress={()=>setRecruitFor('')}/>
          </ScrollView></Panel>

        </View>
      </>}
      {!!career&&!career.resumePublic&&p.id!==me&&<Text style={s.muted}>Résumé not shared</Text>}
      {career?<Career key={career.profileId} profile={career} manage={p.id===me?()=>go('my-job-profiles'):undefined}/>:<Text style={s.muted}>No public job profile.</Text>}{data.talent?.filter(t=>t.owner===p.id&&t.profileId!==career?.profileId).map(t=><Pressable accessibilityRole="button" key={t.profileId} onPress={()=>visit(p.id+':'+t.profileId)} style={[s.card,{}]}><Text style={s.section}>{t.title}</Text><Text style={s.muted}>{t.city} · {t.experience}</Text><Text style={{fontWeight:'600'}}>View job profile →</Text></Pressable>)}
      {entries.filter(e=>e.owner===p.id&&(e.individual&&e.kind==='job'||e.kind==='skill'||e.kind==='product')).map(e=>
        <View key={e.id} style={s.card}><Text style={s.muted}>{e.kind==='job'?'Hiring':e.kind} · {e.city}</Text><Text style={s.section}>{e.title}</Text>
          <Text numberOfLines={4}>{e.detail}</Text>{!!e.pay&&<Text style={{fontWeight:'700'}}>{e.pay}</Text>}{e.kind==='job'&&<Button label="View job" onPress={()=>open(e.id)}/>} {e.kind==='skill'&&p.id!==me&&skillActions(e)}</View>)}
    </ScrollView>{p.id!==me&&<View style={[s.nav,{padding:10}]}><View style={{flex:1}}><ProfileActions name={p.name} description={[career?.title,career?.city,career?.skills].filter(Boolean).join(' · ')} id={career?.profileId?p.id+':'+career.profileId:listing||p.id} saved={!!p.saved} save={()=>save(p.saved?'unsave-person':'save-person',p.saved?'Profile removed from saved':'Profile saved',0,{peer:p.id})} download={career?.resumePublic&&career.profileId&&web?async()=>{try{const blob=await (await request('public-resume',career.profileId)).blob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=blob.type==='application/pdf'?'resume.pdf':'resume.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){notify({message:'Résumé unavailable'});}}:undefined}/></View></View>}</View>;
    const posts=entries.filter(e=>e.owner===p.id&&(route==='company-public'?e.kind==='job'&&!e.individual:['job','skill','product'].includes(e.kind)));
    return <ScrollView contentContainerStyle={{padding:18,gap:16}}>
      {status}{org&&<Image source={{uri:org.logo}} style={{width:64,height:64}}/>}
      <Text style={s.title}>{org?.name||p.name}</Text>
      {org&&<View style={{gap:10}}>{!!p.businessEmail&&<Text accessibilityRole="link" style={s.link} onPress={()=>Linking.openURL('mailto:'+p.businessEmail)}>{p.businessEmail}</Text>}<Text style={s.muted}>{org.headline||'Hiring'} · {org.industry} · {org.city} · Team size {org.size}</Text><Text style={s.section}>About the company</Text><Text style={{lineHeight:22}}>{org.about}</Text>{!!org.website&&<Text selectable style={s.muted}>{org.website}</Text>}</View>}
      {!!p.follower&&<Text>Follows you</Text>}
      {p.id===me?link('Edit company','business'):<View style={s.row}>{follow(p)}<Button primary label="Message" onPress={()=>select(p.id+':company')}/></View>}
      <Text style={s.section}>{route==='company-public'?'Open positions':'Public listings'} · {posts.length}</Text>
      {!posts.length&&<Text style={s.muted}>No public listings yet.</Text>}
      {posts.map(e=><View key={e.id} style={s.card}><Text style={s.section}>{e.title}</Text>
        <Text style={s.muted}>{e.kind} · {e.city}</Text><Text>{e.detail}</Text>
        {e.kind==='job'&&(p.id===me?<Button label="View applications" onPress={()=>router.push({pathname:'/',params:{screen:'listings',listing:String(e.id)}})}/>:<Button label="View job" onPress={()=>open(e.id)}/>)}</View>)}
    </ScrollView>;
  }
  const track=(id:number)=>router.push({pathname:'/',params:{screen:'applications',listing:String(id)}});
  const manage=(id:number)=>router.push({pathname:'/',params:{screen:'listings',listing:String(id)}});
  const viewCompany=(id:string)=>router.push({pathname:'/',params:{screen:'company-public',listing:id}});
  if(base==='search'&&!editing&&!companyMode){
    const jobItems=entries.filter(e=>e.kind==='job').map(e=>({id:String(e.id),created:e.created,saved:!!e.saved,bookmark:()=>void save(e.saved?'unsave':'save',e.saved?'Removed from saved jobs':'Job saved',e.id),publicId:e.publicId,title:e.title,subtitle:(e.boostUntil?'Boosted · ':'')+employer(e),city:e.city,description:e.detail,skills:e.skills,experience:e.experience,pay:e.pay,image:e.individual?undefined:companies[e.owner]?.logo,detail:()=>open(e.id),
      label:e.owner===me?'View applications':e.applied?'Track application':'Apply now',
      action:()=>e.owner===me?manage(e.id):e.applied?track(e.id):router.push({pathname:'/',params:{screen:'job',listing:String(e.id)+':apply'}})}));
    const items:DirectoryGroups={
      Jobs:jobItems,
      Companies:Object.entries(companies).map(([id,org])=>({id,publicId:org.publicId,title:org.name,subtitle:(org.headline||'Hiring')+' · '+org.industry,city:org.city,description:org.about,image:org.logo,availability:entries.filter(e=>e.owner===id&&e.kind==='job'&&!e.individual).length+' open jobs',detail:()=>viewCompany(id)})),
      'Job seekers':(data.talent||[]).filter(t=>listing!=='open'||t.available!==0&&t.looking!==0).map(t=>({id:t.owner+':'+t.profileId,publicId:t.publicId,userId:people.find(p=>p.id===t.owner)?.publicId,title:t.title,subtitle:name(t.owner),city:t.city,description:t.detail,skills:t.skills,experience:t.experience,saved:!!people.find(p=>p.id===t.owner)?.saved,bookmark:t.owner===me?undefined:()=>{const saved=people.find(p=>p.id===t.owner)?.saved;void save(saved?'unsave-person':'save-person',saved?'Profile removed':'Profile saved',0,{peer:t.owner})},availability:t.available===0?'Availability paused':t.headline||t.availability||'Open to work',image:people.find(p=>p.id===t.owner)?.avatar?.startsWith('data:')?people.find(p=>p.id===t.owner)?.avatar:undefined,detail:()=>visit(t.owner+':'+t.profileId)})),
      Freelancers:entries.filter(e=>e.kind==='skill').map(e=>({id:String(e.id),publicId:e.publicId,title:e.title,subtitle:(e.boostUntil?'Boosted · ':'')+name(e.owner),city:e.city,description:e.detail,skills:e.skills,experience:e.experience,pay:e.pay,detail:()=>visit(e.owner)})),
    };
    return <Discovery items={items} headerSearch={headerSearch} onSearch={onSearch} initialGroup={listing==='open'||route==='candidates'||listing==='candidates'?'Job seekers':listing==='companies'?'Companies':listing==='freelancers'?'Freelancers':'Jobs'} city={demo.city} applied={()=>go('applications')} saved={()=>go('saved-jobs')}/>;
  }
  if(base==='applications')return <Tracking premium={data.canMessage} phone={job=>data.contacts?.find(c=>c.id===job)?.contactPhone} jobs={data.appliedJobs||[]} history={data.applicationHistory||[]} selectedJob={listing} company={j=>j.individual?name(j.owner):companies[j.owner]?.name||name(j.owner)} logo={j=>j.individual?undefined:companies[j.owner]?.logo}
    open={open} contact={id=>select(id+':company')} go={()=>go('search')} status={status}/>;
  if(base==='employer')return <ScrollView contentContainerStyle={{padding:16,gap:14}}>
    <Text style={s.title}>Hiring</Text>
    {status}
    <View style={s.card}>
      <Text style={s.section}>{company?.name||'Set up your company'}</Text>
      <Text style={s.muted}>{company?[company.industry,company.city].filter(Boolean).join(' · '):'Add your company details and logo before posting a vacancy.'}</Text>
      <Button primary label={company?'Post a vacancy':'Create company'} onPress={()=>company?router.push({pathname:'/',params:{screen:'listings',listing:'new'}}):go('business')}/>
      {!!company&&<View style={[s.row,{flexWrap:'wrap'}]}>{link('Edit company','business')}<Button label="Public profile" onPress={()=>viewCompany(me)}/></View>}
    </View>
    <Text style={s.section}>Jobs & applicants</Text>
    {([['My job posts','Review applications and update hiring status','listings'],['Find candidates','Browse job seekers and their skills','candidates']] as const).map(([label,detail,to])=>
      <Pressable key={to} accessibilityRole="button" style={[s.card,s.row]} onPress={()=>go(to)}>
        <View style={{flex:1,gap:4}}><Text style={s.section}>{label}</Text><Text style={s.muted}>{detail}</Text></View><Text>›</Text>
      </Pressable>)}
  </ScrollView>;
  if(base==='profile'){
    const primary=profiles.find(p=>p.visible);
    return <ScrollView style={{backgroundColor:'#F7F8F5'}} contentContainerStyle={{padding:14,paddingBottom:112,gap:12}}>
      {status}
      <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
        <Text accessibilityRole="header" style={[s.title,{flex:1,minWidth:100,fontSize:23}]}>My profile</Text>
        {primary&&<Pressable accessibilityRole="button" accessibilityLabel="View public profile" hitSlop={6} onPress={()=>visit(me+':'+primary.id)} style={{height:32,borderRadius:8,paddingHorizontal:8,backgroundColor:'white',borderWidth:1,borderColor:'#DFE2D8',flexDirection:'row',alignItems:'center',gap:4}}><Text style={{fontSize:11,fontWeight:'600',color:'#151515'}}>Public profile</Text><ControlIcon name="external" size={12}/></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Refresh profile" hitSlop={6} onPress={refresh} style={{width:32,height:32,borderRadius:8,backgroundColor:'white',borderWidth:1,borderColor:'#DFE2D8',alignItems:'center',justifyContent:'center'}}><ControlIcon name="refresh" size={15}/></Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Find candidates open for work" onPress={()=>router.push({pathname:'/',params:{screen:'search',listing:'open'}})} style={{minHeight:56,borderRadius:14,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#EEF5D0',borderWidth:1,borderColor:'#D9E6A5',paddingHorizontal:12,paddingVertical:10}}>
        <ControlIcon name="people" size={21}/><View style={{flex:1,gap:1}}><Text style={{fontWeight:'700',fontSize:13,color:'#151515'}}>Find candidates</Text><Text style={{fontSize:11,color:'#4D5940'}}>Open for work</Text></View><ControlIcon name="arrow" size={17}/>
      </Pressable>
      <View style={[s.card,{borderRadius:20,padding:14,gap:12}]}>
      <View style={[s.row,{gap:12,alignItems:'flex-start'}]}><AvatarSetup name={name(me)} value={people.find(p=>p.id===me)?.avatar} change={style=>save('avatar','Avatar updated',0,{style})} upload={image=>save('avatar','Avatar updated',0,{image})} compact/>
        <View style={{flex:1,minWidth:0,gap:5,paddingTop:2}}><Text style={[s.section,{fontSize:19,lineHeight:24}]}>{name(me)}</Text>
          {!!profiles.length&&<Text style={s.muted}>{(primary||profiles[0]).title}</Text>}
          <ProfileLocation/><View style={{alignSelf:'flex-start',backgroundColor:data.available?'#EEF5D0':'#F1F2EE',borderRadius:12,paddingHorizontal:9,paddingVertical:5}}><Text style={{fontSize:11,fontWeight:'600',color:'#35402A'}}>{data.available?'Open to opportunities':'Availability paused'}</Text></View></View>
      </View>
      <View style={[s.row,{paddingHorizontal:10,paddingVertical:3,borderRadius:12,backgroundColor:'#F7F8F4'}]}>
        <View style={{flex:1}}><Text style={s.section}>Available for work</Text><Text style={s.muted}>{data.available?'Open to opportunities':'Availability paused'}</Text></View>
        <Pressable accessibilityRole="switch" aria-checked={!!data.available} disabled={busy} accessibilityState={{checked:!!data.available,disabled:busy}} accessibilityLabel="Available for work" onPress={()=>save('availability','Availability updated',0,{active:data.available?'0':'1'})} style={{minWidth:46,minHeight:44,alignItems:'center',justifyContent:'center'}}><SwitchTrack checked={!!data.available} rounded/></Pressable>
      </View>
      <View style={[s.row,{borderTopWidth:1,borderColor:'#E4E6DF',paddingTop:14,paddingBottom:4,gap:0}]}>
        {([['Applications',(data.appliedJobs||[]).length,'applications'],['Saved jobs',entries.filter(e=>e.saved).length,'saved-jobs'],['Job profiles',profiles.length,'my-job-profiles']] as const).map(([label,count,to],i)=>
          <Pressable key={label} accessibilityRole="button" style={{flex:1,minWidth:0,alignItems:'center',gap:4,borderLeftWidth:i?1:0,borderColor:'#E4E6DF',paddingHorizontal:3,paddingVertical:5}} onPress={()=>go(to)}>
            <Text style={[s.section,{fontSize:20,lineHeight:24}]}>{count}</Text><Text style={{fontSize:11,color:'#555',textAlign:'center'}}>{label}</Text>
          </Pressable>)}
      </View>
      {!primary&&<Text style={s.muted}>Publish a job profile to appear in Explore.</Text>}
      </View>
      <Pressable accessibilityRole="button" onPress={()=>showGate('Swaan Free Access')} style={[s.row,{backgroundColor:'#151515',borderRadius:14,padding:14}]}>
        <Text style={{color:'#D5F542',fontWeight:'700',flex:1}}>★ {'Everything is free'}</Text>
        <Text style={{color:'white'}}>View benefits ›</Text></Pressable>
      {!!data.offers?.length&&<View style={s.card}><Text style={s.section}>Skill offers</Text>
        {data.offers.map(o=><View key={o.entry+o.buyer} style={{gap:8,paddingVertical:8}}>
          <Text>{o.title} · ₹{o.amount} · {o.status}</Text><Text style={s.muted}>{o.owner===me?'From '+name(o.buyer):'To '+name(o.owner)}</Text>
          {o.owner===me&&o.status==='Pending'&&<View style={s.row}>{['Accepted','Declined'].map(decision=><Button key={decision} label={decision==='Accepted'?'Accept':'Decline'} onPress={()=>save('review-offer','Offer updated',o.entry,{peer:o.buyer,decision})}/>)}</View>}
        </View>)}</View>}
      <View style={s.card}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded:!!contacts}} onPress={()=>setContacts(contacts?undefined:{publicEmail:data.account?.public_email||'',businessEmail:data.account?.business_email||''})} style={[s.row,{minHeight:30}]}><Text style={[s.section,{flex:1}]}>Public contact emails</Text><Text style={{fontSize:20,color:'#151515'}}>{contacts?'−':'+'}</Text></Pressable>
        {contacts&&<>
          <Text style={s.muted}>Anyone can see these addresses for free. Leave blank to keep them private.</Text>
          {(['publicEmail','businessEmail'] as const).map(k=><TextInput key={k} accessibilityLabel={k} placeholder={k==='publicEmail'?'Candidate email':'Company email'} keyboardType="email-address" autoCapitalize="none" style={s.input} value={contacts[k]} onChangeText={v=>setContacts({...contacts,[k]:v})}/>)}
          <Button primary label="Save emails" onPress={async()=>{if(await save('contact-settings','Emails updated',0,{...contacts,details:data.account?.details||'{}'}))setContacts(undefined)}}/>
        </>}
      </View>
      <ProfileQuickActions createLabel={profiles.length?(limited?'Add profile · Premium':'Add job profile'):'Create job profile'} create={()=>limited?showGate('Add another job profile'):go('create-job-profile')} post={()=>router.push({pathname:'/',params:{screen:'listings',listing:'new'}})} skills={()=>go('my-skill-listings')} companies={()=>go('business')}/>

      {([
        ['My work', [['Job profiles'+(profiles.length?' · '+profiles.length:''),()=>go('my-job-profiles')],['Résumés',()=>go('resume-manager')],['Courses',()=>go('courses')],['Products',()=>go('products')]]],
        ['Hiring', [['My job posts & applicants',()=>go('listings')],...(company?[[company.name+' · Public profile',()=>router.push({pathname:'/',params:{screen:'company-public',listing:me}})] as const]:[])]],
        ['Network', [...tabs.map(([label,key,to,list])=>[key==='everyone'?'All members':label+' · '+list.length,()=>go(to)] as const),
          ['Companies',()=>router.push({pathname:'/',params:{screen:'connections',listing:'companies'}})],
          ['Saved profiles',()=>router.push({pathname:'/',params:{screen:'connections',listing:'saved'}})]]]
      ] as const).map(([heading,rows])=><View key={heading} style={{gap:8}}>
        <Text style={s.section}>{heading}</Text>
        <View style={[s.card,{paddingHorizontal:14,paddingVertical:3,gap:0}]}>
          {rows.map(([label,press],i)=><View key={label}
            style={[s.row,{minHeight:48,paddingVertical:10,borderTopWidth:i?1:0,borderColor:'#E4E6DF'}]}>
            <Pressable accessibilityRole="button" onPress={press} style={{flex:1,gap:2}}>
              <Text style={{fontSize:15,fontWeight:'500'}}>{label}</Text>
              {heading==='My work'&&i===0&&<Text style={{fontSize:12,color:'#555'}}>{data.canMessage?'Multiple job profiles unlocked with Premium':'1 free profile · Upgrade to Premium for multiple job profiles'}</Text>}
            </Pressable>
            {heading==='My work'&&i===0&&!data.canMessage&&<Pressable accessibilityRole="button" onPress={()=>showGate('Multiple job profiles')} hitSlop={6} style={{backgroundColor:'#D5F542',borderRadius:10,paddingHorizontal:8,paddingVertical:4}}>
              <Text style={{fontSize:11,fontWeight:'700',color:'#151515'}}>Premium</Text>
            </Pressable>}
            <Pressable accessibilityRole="button" onPress={press} hitSlop={6}><Text style={s.muted}>›</Text></Pressable>
          </View>)}
        </View>
      </View>)}
      <Text style={s.section}>Account</Text>
      <View style={[s.card,{paddingHorizontal:14,paddingVertical:3,gap:0}]}>
        <Pressable accessibilityRole="button" onPress={()=>go('alerts')} style={[s.row,{minHeight:48,paddingVertical:10,borderColor:'#E4E6DF'}]}>
          <Text style={{flex:1,fontSize:15,fontWeight:'500'}}>Notifications</Text><Text style={s.muted}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={()=>void Linking.openURL('https://swaanjobs.cuboidsoft.in/website/privacy/').catch(()=>notify({message:'Could not open Privacy Policy'}))} style={[s.row,{minHeight:48,paddingVertical:10,borderTopWidth:1,borderColor:'#E4E6DF'}]}><Text style={{flex:1,fontSize:15,fontWeight:'500'}}>Privacy Policy</Text><ControlIcon name="external" size={16}/></Pressable>
        {member&&<Pressable accessibilityRole="button" onPress={()=>{setPwForm({current:'',next:'',confirm:'',show:false,busy:false,error:''});setAccountModal('password');}}
          style={[s.row,{minHeight:48,paddingVertical:10,borderTopWidth:1,borderColor:'#E4E6DF'}]}>
          <Text style={{flex:1,fontSize:15,fontWeight:'500'}}>Change password</Text><Text style={s.muted}>›</Text>
        </Pressable>}
        {member&&<Pressable accessibilityRole="button" onPress={()=>{setDelForm({password:'',confirm:'',busy:false,error:''});setAccountModal('delete');}}
          style={[s.row,{minHeight:48,paddingVertical:10,borderTopWidth:1,borderColor:'#E4E6DF'}]}>
          <Text style={{flex:1,fontSize:15,fontWeight:'500',color:'#A32424'}}>Delete account</Text><Text style={{color:'#A32424'}}>›</Text>
        </Pressable>}
      </View>
      <ShareApp/><Button label="Sign out" onPress={()=>update(initial)}/>
      <Panel open={accountModal==='password'} close={()=>{if(!pwForm.busy)setAccountModal(null);}}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:12}}>
          <View style={[s.row,{justifyContent:'space-between'}]}>
            <Text accessibilityRole="header" style={s.title}>Change password</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={()=>{if(!pwForm.busy)setAccountModal(null);}} style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:24}}>×</Text></Pressable>
          </View>
          <Text style={s.muted}>Other signed-in devices will be logged out after updating your password.</Text>
          <TextInput style={s.input} accessibilityLabel="Current password" placeholder="Current password" placeholderTextColor="#666" autoCapitalize="none" autoCorrect={false} secureTextEntry={!pwForm.show} value={pwForm.current} onChangeText={v=>setPwForm({...pwForm,current:v,error:''})}/>
          <TextInput style={s.input} accessibilityLabel="New password" placeholder="New password (min 10 characters)" placeholderTextColor="#666" autoCapitalize="none" autoCorrect={false} secureTextEntry={!pwForm.show} value={pwForm.next} onChangeText={v=>setPwForm({...pwForm,next:v,error:''})}/>
          <TextInput style={s.input} accessibilityLabel="Confirm new password" placeholder="Confirm new password" placeholderTextColor="#666" autoCapitalize="none" autoCorrect={false} secureTextEntry={!pwForm.show} value={pwForm.confirm} onChangeText={v=>setPwForm({...pwForm,confirm:v,error:''})}/>
          <Pressable accessibilityRole="button" onPress={()=>setPwForm(p=>({...p,show:!p.show}))} style={{alignSelf:'flex-end'}}><Text style={s.link}>{pwForm.show?'Hide passwords':'Show passwords'}</Text></Pressable>
          {!!pwForm.error&&<Text accessibilityRole="alert" style={{color:'#A32424',fontSize:13}}>{pwForm.error}</Text>}
          <Button primary label={pwForm.busy?'Updating…':'Update password'} onPress={async()=>{
            if(pwForm.busy)return;
            if(!pwForm.current){setPwForm(p=>({...p,error:'Enter your current password.'}));return;}
            if(pwForm.next.length<10){setPwForm(p=>({...p,error:'New password must be at least 10 characters.'}));return;}
            if(pwForm.next!==pwForm.confirm){setPwForm(p=>({...p,error:'New passwords do not match.'}));return;}
            setPwForm(p=>({...p,busy:true,error:''}));
            try{
              await changePassword(pwForm.current,pwForm.next);
              setAccountModal(null);
              notify({message:'Password updated.'});
            }catch(e){
              setPwForm(p=>({...p,busy:false,error:e instanceof Error?e.message:'Could not update password.'}));
            }
          }}/>
          <Button label="Cancel" onPress={()=>{if(!pwForm.busy)setAccountModal(null);}}/>
        </ScrollView>
      </Panel>
      <Panel open={accountModal==='delete'} close={()=>{if(!delForm.busy)setAccountModal(null);}}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:12}}>
          <View style={[s.row,{justifyContent:'space-between'}]}>
            <Text accessibilityRole="header" style={[s.title,{color:'#A32424'}]}>Delete account</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={()=>{if(!delForm.busy)setAccountModal(null);}} style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:24}}>×</Text></Pressable>
          </View>
          <Text style={{lineHeight:20,color:'#151515'}}>This permanently deletes your account, job profiles, vacancies, messages, saved jobs and location data. This action cannot be undone.</Text>
          <TextInput style={s.input} accessibilityLabel="Account password" placeholder="Enter your password" placeholderTextColor="#666" autoCapitalize="none" autoCorrect={false} secureTextEntry value={delForm.password} onChangeText={v=>setDelForm({...delForm,password:v,error:''})}/>
          <TextInput style={s.input} accessibilityLabel="Type DELETE to confirm" placeholder="Type DELETE to confirm" placeholderTextColor="#666" autoCapitalize="characters" autoCorrect={false} value={delForm.confirm} onChangeText={v=>setDelForm({...delForm,confirm:v,error:''})}/>
          {!!delForm.error&&<Text accessibilityRole="alert" style={{color:'#A32424',fontSize:13}}>{delForm.error}</Text>}
          <Pressable accessibilityRole="button" disabled={delForm.busy} onPress={async()=>{
            if(delForm.busy)return;
            if(!delForm.password){setDelForm(p=>({...p,error:'Enter your account password.'}));return;}
            if(delForm.confirm.trim()!=='DELETE'){setDelForm(p=>({...p,error:'Type DELETE in capital letters to confirm.'}));return;}
            setDelForm(p=>({...p,busy:true,error:''}));
            try{
              await deleteAccount(delForm.password,delForm.confirm.trim());
              setAccountModal(null);
              clearSession();
              notify({message:'Your account has been deleted.'});
              router.replace({pathname:'/',params:{screen:'sign-in'}});
            }catch(e){
              setDelForm(p=>({...p,busy:false,error:e instanceof Error?e.message:'Could not delete account.'}));
            }
          }} style={{minHeight:46,backgroundColor:'#A32424',alignItems:'center',justifyContent:'center',opacity:delForm.busy?0.6:1}}>
            <Text style={{color:'white',fontWeight:'700',fontSize:15}}>{delForm.busy?'Deleting…':'Delete my account'}</Text>
          </Pressable>
          <Button label="Cancel" onPress={()=>{if(!delForm.busy)setAccountModal(null);}}/>
        </ScrollView>
      </Panel>
    </ScrollView>;
  }
  if(base==='job'&&!editing){
    const job=entries.find(e=>e.kind==='job'&&String(e.id)===listing?.split(':')[0]);
    if(!job)return <View style={s.card}><Text>This job is closed or unavailable.</Text>{link('Browse jobs','home')}</View>;
    const owner=people.find(p=>p.id===job.owner);
    const own=job.owner===me;
    const eligible=profiles.filter(p=>p.active!==0&&!p.archived&&readDetails(p.extra).availability!=='Not available');
    const score=(p:Entry)=>2*skillMatch(job.skills,p.skills).matched.length+Number(data.account?.preferred===p.id);
    eligible.sort((a,b)=>score(b)-score(a));
    const current=eligible.find(p=>p.id===profile)||eligible[0];
    if(appliedSuccess)return <ApplySuccess job={job} track={()=>router.push({pathname:'/',params:{screen:'applications',listing:String(job.id)}})} browse={()=>go('search')}/>;
    if(choosing&&!own&&!job.applied)return <ApplyReview download={web?download:undefined} job={job} profiles={eligible} current={current} pick={pick} busy={busy} error={error}
      submit={()=>{if(current)void save('apply','Application sent',job.id,{profile:String(current.id)});}}
      close={()=>choose(false)} create={()=>go(profiles.length?'my-job-profiles':'create-job-profile')}/>;
    return <JobDetail job={job} company={employer(job)} logo={job.individual?undefined:companies[job.owner]?.logo} listing={String(job.id)} saved={!!job.saved} similar={()=>go('search')}
      following={!!owner?.following} follow={own?undefined:()=>save(owner?.following?'unfollow':'follow',owner?.following?'Unfollowed':'Following '+name(job.owner),0,{peer:job.owner})}
      save={()=>save(job.saved?'unsave':'save',job.saved?'Removed from saved jobs':'Job saved',job.id)}
      label={own?'View applications':job.applied?'Track application':'Apply Now'} apply={()=>own?manage(job.id):job.applied?router.push({pathname:'/',params:{screen:'applications',listing:String(job.id)}}):choose(true)}>
      {!!job.individual&&<Button label="View individual profile" onPress={()=>visit(job.owner)}/>}
      {!job.individual&&!!companies[job.owner]&&<View style={s.card}><Text style={s.section}>About {employer(job)}</Text>
        <Text style={s.muted}>{companies[job.owner].industry} · Team size {companies[job.owner].size}</Text>
        <Text>{companies[job.owner].about}</Text>
        <Button label="View company" onPress={()=>router.push({pathname:'/',params:{screen:'company-public',listing:job.owner}})}/></View>}
      {status}{!!job.applied&&<Text style={s.section}>Application · {job.status||'Submitted'}</Text>}{own?<Button label="Edit job" onPress={()=>startEdit(job)}/>:<Button label="Message recruiter" onPress={()=>select(job.owner+':company')}/>}
      {own&&suggestions(job)}
      {link('View saved jobs','saved-jobs')}
    </JobDetail>;
  }
  const files=(e:Entry)=><View style={{gap:10}}>
    <FileChoice label={e.resume?'Replace résumé':'Upload résumé · PDF or DOCX · 2 MB'} disabled={busy} choose={file=>void save('resume','Résumé uploaded',e.id,{file})}/>
    <FieldError message={uploadError?.key==='resume-'+e.id?uploadError.message:undefined}/>
    {web&&<View>
      {!!e.resume&&<Setting icon="download" title="Download résumé" action={()=>download(e.id)}/>}
      <Setting icon="document" title="Print or save as PDF" hint="Generate a document from this profile." action={()=>{if(!generate(name(me),e,data.account?.public_email))notify({message:'Allow pop-ups to open the print preview.'})}}/>
      {!!e.resume&&<Setting icon="delete" title="Remove résumé" disabled={busy} confirm={'Remove the uploaded résumé from “'+e.title+'”?'} action={()=>save('remove-resume','Résumé removed',e.id)}/>}
    </View>}
  </View>;
  if(member&&base==='my-job-profiles'&&!editing){
    const e=profiles.find(p=>String(p.id)===listing);
    const state=(p:Entry)=>p.archived?'Archived':p.active===0?'Inactive':p.visible?'Public':'Private';
    const wrap={padding:16,gap:12,paddingBottom:20};
    if(!e)return <ScrollView contentContainerStyle={wrap}>
      {status}<Text style={s.title}>Job profiles</Text>
      <Button primary label={limited?'Add another profile · Premium':'Create job profile'} onPress={create}/>
      <View style={[s.card,{backgroundColor:data.canMessage?'#F5F6F1':'#151515',gap:6}]}>
        <Text style={{fontSize:13,fontWeight:'700',color:data.canMessage?'#151515':'#D5F542'}}>{data.canMessage?'Multiple job profiles unlocked':'Create multiple job profiles with Premium'}</Text>
        <Text style={{fontSize:13,lineHeight:18,color:data.canMessage?'#555':'#E4E6DF'}}>{data.canMessage?'Your Premium plan lets you manage multiple independent job profiles.':'Create 1 job profile for free. Upgrade to Swaan Plus or Pro to create multiple job profiles for different roles.'}</Text>
        {!data.canMessage&&<Pressable accessibilityRole="button" onPress={()=>showGate('Multiple job profiles')} style={{alignSelf:'flex-start',backgroundColor:'#D5F542',paddingHorizontal:10,paddingVertical:6}}>
          <Text style={{fontSize:12,fontWeight:'700',color:'#151515'}}>View plans →</Text>
        </Pressable>}
      </View>
      {!profiles.length&&<Text style={s.muted}>Create your first job profile for free.</Text>}
      {profiles.map(p=><Pressable key={p.id} style={s.card} accessibilityRole="button" onPress={()=>router.push({pathname:'/',params:{screen:'my-job-profiles',listing:String(p.id)}})}>
        <View style={s.row}><Text style={[s.section,{flex:1}]}>{p.title}</Text><Text>→</Text></View>
        <Text style={s.muted}>{p.city} · {state(p)}{p.id===data.account?.preferred?' · Default':''}</Text>
        <Text>{complete(p)}% complete · {p.resume?'Résumé attached':'No résumé'}</Text>
      </Pressable>)}
    </ScrollView>;
    const x=readDetails(e.extra);
    return <ScrollView contentContainerStyle={wrap}>
      {status}<View style={s.card}><Text style={s.title}>{e.title}</Text>
      <Text style={s.muted}>{e.city} · {state(e)} · {complete(e)}% complete</Text>
      <Button primary label="Edit profile" onPress={()=>startEdit(e)}/>
      {!!e.visible&&<Button label="View public profile" onPress={()=>visit(me+':'+e.id)}/>}</View>
      {Object.entries({About:e.detail,Specialisation:[x.category,x.level,x.level==='Experienced'&&[x['Total years']?x['Total years']+' yrs':'',x['Additional months']?x['Additional months']+' mos':''].filter(Boolean).join(' ')].filter(Boolean).join(' · '),Availability:x.availability||e.availability,Experience:[x.lastRole&&x.lastCompany?x.lastRole+' at '+x.lastCompany:x.lastRole||x.lastCompany,x['Notice period']?'Notice: '+x['Notice period']:'',e.experience].filter(Boolean).join('\n'),Skills:e.skills,Projects:e.projects,Achievements:e.achievements}).map(([label,v])=>v?<View key={label} style={s.card}><Text style={s.section}>{label}</Text><Text style={{lineHeight:22}}>{v}</Text></View>:null)}
      {!!parseCertificates(e.extra,e.certificates).length&&<View style={s.card}><Text style={s.section}>Licenses & certifications</Text><CertificateList extraRaw={e.extra} legacyText={e.certificates}/></View>}
      <View style={s.card}><Text style={s.section}>Résumé</Text>{files(e)}</View>
      {!e.archived&&<View style={[s.card,{gap:0}]}><Text style={[s.section,{paddingBottom:12}]}>Profile settings</Text>
        <Setting icon="active" title="Active profile" checked={e.active!==0} disabled={busy} hint={e.active===0?'Inactive profiles are hidden.':'Use this profile for applications.'} action={()=>save('profile-active','Activity updated',e.id,{value:e.active===0?'1':'0'})}/>
        {e.active!==0&&<>
          <Setting icon="visible" title="Show in Explore" checked={!!e.visible} disabled={busy} hint={e.visible?'Members can view this profile.':'Only shared when you apply.'} action={()=>save('profile-visibility',e.visible?'Profile hidden':'Profile published',e.id,{visible:e.visible?'0':'1'})}/>
          <Setting icon="bell" title="Job alerts" checked={e.radar!==0} disabled={busy} hint={e.visible?'Alerts for matching vacancies.':'Publish this profile to receive matches.'} action={()=>save('profile-radar','Alerts updated',e.id,{value:e.radar===0?'1':'0'})}/>
          <Setting icon="star" title={e.id===data.account?.preferred?'Default profile':'Set as default'} tag={e.id===data.account?.preferred?'Default':undefined} hint="Preferred when two profiles match equally." disabled={busy} action={e.id===data.account?.preferred?undefined:()=>save('default-profile','Default updated',e.id)}/>
          {!!e.visible&&(data.talent?.some(t=>t.profileId===e.id&&(t.featured||t.boosted))?
            <Setting icon="boost" title="Profile boost" tag="Active"/>:
            <Setting icon="boost" title="Boost profile" disabled={busy} tag={!data.canMessage?'Premium':undefined} confirm={data.canMessage?'Use one profile boost for '+plan?.hours+' hours?':undefined} action={()=>data.canMessage?void save('boost','Profile boosted',e.id,{}):showGate('Boost profile')}/>)}
        </>}
      </View>}
      <View style={[s.card,{gap:0}]}><Text style={[s.section,{paddingBottom:12}]}>Profile actions</Text>
        <Setting icon="copy" title="Duplicate profile" hint="Create a private copy for another role." tag={limited?'Premium':undefined} disabled={busy} action={()=>limited?showGate('Add another job profile'):save('duplicate-profile','Private copy created',e.id)}/>
        <Setting icon="archive" title={e.archived?'Restore profile':'Archive profile'} disabled={busy} hint={e.archived?'Restore your saved settings.':'Hide this profile and pause applications.'} action={()=>save('profile-archive',e.archived?'Profile restored':'Profile archived',e.id,{value:e.archived?'0':'1'})}/>
        <Setting icon="delete" title="Delete profile" disabled={busy} confirm={'Delete “'+e.title+'”? Previously submitted applications will keep their original details.'} action={async()=>{if(await save('remove','Profile deleted',e.id))router.back()}}/>
      </View>
    </ScrollView>
  }
  if(limited&&editing?.kind==='profile'&&!editing.id)return <ScrollView contentContainerStyle={{padding:18,gap:14}}><Text style={s.title}>Add another job profile</Text><PremiumDetails/><Button label="Manage existing profile" onPress={()=>go('my-job-profiles')}/></ScrollView>;
  const more=!editing&&!network&&base!=='menu'&&shown.length>limit;
  const loadMore=()=>setLimit(n=>Math.min(n+10,shown.length));
  return <ScrollView keyboardShouldPersistTaps="handled" scrollEventThrottle={125}
    onScroll={({nativeEvent:e})=>{
      if(more&&e.contentOffset.y+e.layoutMeasurement.height>=e.contentSize.height-280)loadMore();
    }} contentContainerStyle={{paddingHorizontal:18,paddingTop:home&&!editing?0:18,gap:14,paddingBottom:home?100:20}}>
    {home&&!editing&&<SponsoredBanner inset={18} go={go}/>}
    {status}
    {editing?<>{kind==='job'&&!!editing.individual&&<Text style={s.section}>Posting as {name(me)}</Text>}{kind==='job'&&!editing.individual&&company&&<View style={s.row}><Image source={{uri:company.logo}} style={{width:44,height:44}}/>
      <View><Text style={s.section}>{company.name}</Text><Text style={s.muted}>Hiring · Job details</Text></View></View>}<Text style={s.title}>{editing.id?'Edit':'New'} {kind}</Text>{personal&&<FormStepper step={step} steps={['About you','Experience & skills','Résumé & visibility']}/>}
      {(!personal||step===0?['title','detail','city'] as const:[]).map(k=><View key={k} style={{gap:6}}>
        <Text>{k==='detail'?(personal?'Professional summary':'Description'):k==='title'?(personal?'Target job title':product?'Product name':'Title'):'Location'}</Text>
        <TextInput {...form.bind(k)} accessibilityLabel={k} multiline={k==='detail'} style={[s.input,form.border(k),k==='detail'&&{minHeight:110,padding:12}]}
          value={editing[k]} onChangeText={v=>edit({...editing,[k]:v,...(k==='city'&&cities.includes(v)?centerOf(v):{})})}/>
        <FieldError message={form.message(k)}/></View>)}
      {personal&&<MoreFields raw={editing.extra} step={step} customCategories={data?.customCategories||[]}
        onAddCategory={member?cat=>{void request('add-category',0,{name:cat}).then(()=>refresh()).catch(()=>{});}:undefined}
        onRemoveCategory={member?cat=>{void request('remove-category',0,{name:cat}).then(()=>refresh()).catch(()=>{});}:undefined}
        change={extra=>edit({...editing,extra})}/>}
      {personal&&step===0&&!data.canMessage&&<Button label="Add phone · Premium" onPress={()=>showGate('Add contact phone')}/>}
      {personal&&step===0&&data.canMessage&&<><Text>Contact phone · optional</Text>
        <Text style={s.muted}>Shared only with employers you apply to using this profile.</Text>
        <TextInput accessibilityLabel="Contact phone" style={s.input} keyboardType="phone-pad" placeholder="+91…" value={editing.contactPhone||''} onChangeText={v=>edit({...editing,contactPhone:v.replace(/[ ()-]/g,'')})}/>
        <FieldError message={issues.contactPhone}/></>}
      {kind==='job'&&<>
        <Text style={s.section}>Recruiter contact</Text>
        <Text style={s.muted}>Premium candidates can call this number. Your message appears in chat. Keep contact details out of the message.</Text>
        <TextInput style={s.input} accessibilityLabel="HR phone" placeholder="HR phone with country code (optional)" keyboardType="phone-pad" value={editing.contactPhone||''} onChangeText={v=>edit({...editing,contactPhone:v.replace(/[ ()-]/g,'')})}/>
        <FieldError message={issues.contactPhone}/>
        <TextInput style={s.input} accessibilityLabel="HR message" placeholder="Message for candidates (optional)" multiline maxLength={350} value={editing.hrNote||''} onChangeText={hrNote=>edit({...editing,hrNote})}/>
        <FieldError message={issues.hrNote}/>
        {plan?.tier==='pro'?<><Text>WhatsApp · visible to Premium candidates</Text>
          <TextInput style={s.input} accessibilityLabel="WhatsApp number" placeholder="+91… (optional)" keyboardType="phone-pad" value={editing.whatsapp||''} onChangeText={v=>edit({...editing,whatsapp:v.replace(/[ ()-]/g,'')})}/>
          <FieldError message={issues.whatsapp}/></>:<Button label="Connect WhatsApp · Pro" onPress={()=>showGate('Connect WhatsApp')}/>}
        <Text style={s.section}>Job category</Text>
        <View style={[s.row,{flexWrap:'wrap'}]}>{[...categories.slice(0,-1),'other'].map(c=>
          <Button key={c} primary={(editing.category||'other')===c} label={categoryName(c)} onPress={()=>edit({...editing,category:c})}/>)}</View>
        <Text style={s.section}>Work location</Text>
        <Text style={s.muted}>Drag the map to place the crosshair at the job site. This pin is visible to other members.</Text>
        <View style={[s.row,{flexWrap:'wrap'}]}>{cities.map(city=><Button key={city} label={city} primary={city===editing.city} onPress={()=>edit({...editing,city,...centerOf(city)})}/>)}</View>
        <StreetMap key={editing.city} city={editing.city} initial={editing.lat!=null&&editing.lon!=null?{lat:editing.lat,lon:editing.lon}:undefined}
          onMove={point=>edit(prev=>prev&&({...prev,...point}))}/>
      </>}
      {((product||skills)?['pay'] as const:personal?(step===1?['experience','skills','schedule'] as const:[]):kind==='job'?['pay','schedule','experience','skills'] as const:[]).map(k=><View key={k} style={{gap:6}}>
        <Text>{{pay:product?'Price':skills?'Service rate':'Salary range',schedule:personal?'Preferred work schedule':'Work schedule',experience:personal?'Experience · one per line: Period | Role | Company':'Experience',skills:'Skills (comma separated)'}[k]}</Text>
        <TextInput {...form.bind(k)} style={[s.input,form.border(k)]} accessibilityLabel={k} multiline={personal&&k==='experience'} value={editing[k]||''} onChangeText={v=>edit({...editing,[k]:v})}/>
        <FieldError message={form.message(k)}/></View>)}
      {personal&&member&&step===2&&<>
        <Text style={s.section}>Public status</Text>
        <TextInput style={s.input} placeholder="Open for work" maxLength={40} value={editing.headline||''} onChangeText={headline=>edit({...editing,headline})}/>
        <CertificatesEditor extraRaw={editing.extra} legacyText={editing.certificates}
          onChange={(extra,certificates)=>edit({...editing,extra,certificates})}/>
        <Text style={s.section}>Achievements</Text><TextInput accessibilityLabel="Achievements" style={[s.input,{minHeight:80}]} multiline value={editing.achievements||''} onChangeText={achievements=>edit({...editing,achievements})}/>
        <Text style={s.section}>Résumé</Text>
        <Text style={s.muted}>{resumeFile?.name||(editing.resume?'Résumé on file':'Upload a PDF or DOCX up to 2 MB')}</Text>
        <FileChoice label={editing.resume||resumeFile?'Replace résumé':'Upload résumé'} disabled={busy} choose={setResumeFile}/>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!!editing.resumePublic}} onPress={()=>edit({...editing,resumePublic:editing.resumePublic?0:1})} style={s.row}><Text style={s.section}>{editing.resumePublic?'☑':'☐'} Allow members to download résumé</Text></Pressable>
        <Text>Availability</Text>
        <TextInput {...form.bind('availability')} accessibilityLabel="Availability" style={s.input} placeholder="Immediately or after a notice period" value={editing.availability||''} onChangeText={availability=>edit({...editing,availability})}/>
        <FieldError message={form.message('availability')}/><Text>Projects</Text>
        <TextInput {...form.bind('projects')} accessibilityLabel="Projects" multiline style={[s.input,{minHeight:90}]} placeholder="Describe your work and results" value={editing.projects||''} onChangeText={projects=>edit({...editing,projects})}/>
        <FieldError message={form.message('projects')}/>
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!!editing.visible}} style={[s.row,{paddingVertical:12}]} onPress={()=>edit({...editing,visible:editing.visible?0:1})}>
          <Text style={s.section}>{editing.visible?'☑':'☐'} Show in Explore and Spotlight</Text>
        </Pressable>
        <Text style={s.muted}>Members can discover this profile when enabled. Résumé download is optional.</Text>
      </>}
      <Text style={s.muted}>{!member?'This workspace is shared.':personal?(editing.visible?'Visible to members after saving.':'Private until you apply.'):'Visible to all signed-in members.'}</Text>
      <Button primary label={personal&&step<2?'Continue':personal?'Save profile':'Publish '+kind} onPress={()=>{if(personal&&step<2){if(form.check(step===0?['title','detail','city']:['experience','skills','schedule']))setStep(step+1);return;}void save('entry',kind+' saved',editing.id,
        {kind,extra:editing.extra||'{}',contactPhone:personal&&!data.canMessage?'':editing.contactPhone||'',whatsapp:plan?.tier==='pro'?editing.whatsapp||'':'',hrNote:editing.hrNote||'',individual:String(editing.individual||0),visible:String(editing.visible||0),headline:editing.headline||'',certificates:editing.certificates||'',achievements:editing.achievements||'',resume_public:String(editing.resumePublic||0),projects:editing.projects||'',availability:editing.availability||'',category:editing.category||'other',lat:String(editing.lat??centerOf(editing.city).lat),lon:String(editing.lon??centerOf(editing.city).lon),pay:editing.pay||'',skills:editing.skills||'',experience:editing.experience||'',schedule:editing.schedule||'',title:editing.title,detail:editing.detail,city:editing.city,...(resumeFile?{resume:resumeFile}:{})});}}/>
      {personal&&step>0&&<Button label="Back" onPress={()=>setStep(step-1)}/>}
      <Button label="Cancel" onPress={()=>{form.reset();edit(undefined);setStep(0);setResumeFile(undefined);}}/>
    </>:base==='menu'?<>
      <Text style={s.title}>Menu</Text>{link('My applications','applications')}{link('My job posts','listings')}{link('My products','products')}{link('Saved jobs','saved-jobs')}{link('My skills','my-skill-listings')}
      {link('Profiles & résumés','profile')}{link('Courses','courses')}{link('People','connections')}
      <ShareApp/><Button label="Sign out" onPress={()=>update(initial)}/>
    </>:network?<><Text style={s.title}>Connections</Text>
          <View style={{flexDirection:'row'}}>{tabs.map(([label,key,,list])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:key===tab}} onPress={()=>{filterPeople(key);filter('');}}
            style={{flex:1,paddingVertical:12,alignItems:'center',borderBottomWidth:key===tab?3:1,borderColor:key===tab?'black':'#ccc'}}>
            <Text style={{fontWeight:key===tab?'700':'400'}}>{label}</Text><Text>{list.length}</Text></Pressable>)}</View>
          <TextInput style={s.input} accessibilityLabel="Search people" value={search} placeholder="Search people or companies" onChangeText={filter}/>
          <View style={s.row}><Button label="Companies" primary={tab==='companies'} onPress={()=>filterPeople(tab==='companies'?'everyone':'companies')}/>
          <Button label={'Saved profiles · '+savedPeople.length} primary={tab==='saved'} onPress={()=>filterPeople(tab==='saved'?'everyone':'saved')}/></View>
          {tab==='companies'?Object.entries(companies).filter(([,org])=>smartMatch(search,[org.name,org.industry,org.city],[org.publicId])).map(([id,org])=><Pressable accessibilityRole="button" key={id} onPress={()=>router.push({pathname:'/',params:{screen:'company-public',listing:id}})} style={[s.row,{paddingVertical:12,borderBottomWidth:1,borderColor:'#E4E6DF'}]}>
            <Image source={{uri:org.logo}} style={{width:46,height:46}}/><View style={{flex:1}}><Text style={s.section}>{org.name}</Text><Text style={s.muted}>{org.headline||'Hiring'} · {org.industry} · {org.city}</Text></View><Text>›</Text>
          </Pressable>):visiblePeople.map(person)}
          {tab!=='companies'&&!visiblePeople.length&&<EmptyState kind="people" title={search?'No matches':tab==='saved'?'No saved profiles':tab==='following'?'You’re not following anyone yet':tab==='followers'?'No followers yet':'No other members yet'}
            detail={search?'Try a different name.':tab==='followers'?'People who follow you will appear here.':'Discover people and companies to follow.'}
            label={search?'Clear search':tab==='everyone'?'Explore jobs':'Discover people'}
            action={()=>search?filter(''):tab==='everyone'?go('search'):filterPeople('everyone')}/>}
    </>:<>
      {home?<><View style={{gap:5}}>
        <Text style={s.muted}>Good {new Date().getHours()<12?'morning':new Date().getHours()<17?'afternoon':'evening'}, {name(me).split(' ')[0]}</Text>
        <HomeHeadline/>
      </View><View style={s.row}>
        <View style={{flex:1}}><Button glass primary icon="search" label="Find jobs" onPress={()=>go('search')}/></View>
        <View style={{flex:1}}><Button glass dark icon="post" label="Post a vacancy" onPress={create}/></View>
      </View>
      <CategoryGrid go={go}/><TimesEntry/>
      <Pressable accessibilityRole="button" accessibilityLabel="Nearby Services" onPress={()=>router.push('/local-gigs')} style={{flexDirection:'row',alignItems:'center',gap:11,padding:13,backgroundColor:'#F3F8DE',borderRadius:14}}>
        <View style={{width:42,height:42,borderRadius:11,backgroundColor:'#E4F2AD',alignItems:'center',justifyContent:'center'}}><Image source={require('../../assets/swaan/27fdead8b4f295c9.svg')} style={{width:24,height:24}} contentFit="contain"/></View>
        <View style={{flex:1,minWidth:0,gap:3}}><Text style={{fontSize:15,fontWeight:'700',color:'#151515'}}>Swaan Local</Text><Text style={{fontSize:12,lineHeight:17,color:'#454545'}}>Drivers · Electricians · Plumbers · Engineers</Text></View><View style={{width:28,height:28,borderRadius:14,backgroundColor:'white',alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:18,color:'#151515'}}>→</Text></View>
      </Pressable>
      <View style={s.row}>
        <Pressable accessibilityRole="button" style={{flex:1}} onPress={()=>go('my-job-profiles')}>
          <Text style={{fontWeight:'600',fontSize:12}}>{profiles.some(p=>p.visible)?data.available?'My public profiles →':'Availability paused →':'Publish a job profile →'}</Text>
        </Pressable>
        <Button label="All members" onPress={()=>go('connections')}/>
      </View>
      <CandidateHighlight toggle={(peer,saved)=>void save(saved?'unsave-person':'save-person',saved?'Profile removed':'Profile saved',0,{peer})} people={(data.talent||[]).filter(t=>t.available!==0&&t.looking!==0&&(t.featured||t.owner!==me)).sort((a,b)=>(Number(b.featured||0)-Number(a.featured||0))||(Number(b.boosted||0)-Number(a.boosted||0))||Number(b.city===demo.city)-Number(a.city===demo.city)).map(t=>({...t,name:name(t.owner),saved:people.find(p=>p.id===t.owner)?.saved,avatar:people.find(p=>p.id===t.owner)?.avatar}))} visit={visit} seeAll={()=>router.push({pathname:'/',params:{screen:'search',listing:'candidates'}})}/>
      <Spotlight go={go} items={shown.slice(0,6).map(e=>({...e,company:employer(e),logo:e.individual?undefined:companies[e.owner]?.logo}))}
        open={open}/>
      <PlanTeaser open={()=>go('premium')}/>
      <View style={s.row}><Text style={[s.section,{flex:1}]}>Recommended for you</Text>
        <Text accessibilityRole="link" style={s.link} onPress={()=>go('search')}>See all →</Text></View>
      </>:<>
      <Text style={s.title}>{title}</Text>
      {base==='resume-manager'?<Text style={s.muted}>Each job profile has its own PDF or DOCX résumé. Upload or replace a file below.</Text>:category?null:['applications','saved-jobs'].includes(base)?link('Browse jobs','search'):<View style={[s.row,{flexWrap:'wrap'}]}>
        <Button primary label={product?'Add product':personal?'Create job profile':skills?'Offer a skill':'Post a job'} onPress={create}/>
        {personal?link('My courses','courses'):skills?link('Jobs','home'):link('Skills','discover-skills')}
        {link('People','connections')}
      </View>}
      </>}
      {product&&<Button label={allProducts?'My products':'Browse all products'} onPress={()=>browseProducts(v=>!v)}/>}
      {base==='search'&&<><View style={s.row}>{link('Saved jobs','saved-jobs')}{link('Applied jobs','applications')}</View><View style={[s.row,{flexWrap:'wrap',gap:6}]}>{[...cities].map(city=><Pressable key={city} accessibilityRole="tab" accessibilityState={{selected:demo.city===city}} onPress={()=>update({city})} style={{borderWidth:1,borderColor:'#E4E6DF',paddingVertical:7,paddingHorizontal:10,borderRadius:10,backgroundColor:demo.city===city?'#D5F542':'white'}}><Text style={{fontSize:12,color:'#151515'}}>{city}</Text></Pressable>)}</View></>}
      {!personal&&!home&&<TextInput style={s.input} accessibilityLabel="Search" placeholder="Search by title, city or name" value={search} onChangeText={filter}/>}
      {home&&!shown.length&&<Text style={s.muted}>Try another city in the location menu.</Text>}
      {!!category&&!shown.length&&<EmptyState kind="work" title={'No '+categoryName(category)+' jobs found'} detail={'No matching openings in '+demo.city+' or remote right now.'} label={search?'Clear search':'Browse all jobs'} action={()=>search?filter(''):go('search')}/>}
      {base==='resume-manager'&&!shown.length&&<EmptyState kind="work" title="No job profiles yet" detail="Create a job profile to attach your résumé." label="Create job profile" action={()=>go('create-job-profile')}/>}
      {base!=='resume-manager'&&!category&&!shown.length&&!(base==='applications'&&data.archived?.length)&&<Text style={s.muted}>{personal?'Add a profile for each role you want to apply for.':'No matching listings yet.'}</Text>}
      {shown.slice(0,limit).map(e=>base==='resume-manager'?<View key={e.id} style={s.card}>
        <Text style={s.section}>{e.title}</Text><Text style={s.muted}>{e.resume?'Résumé attached':'No résumé attached'}</Text>
        {files(e)}
      </View>:(home||category||base==='saved-jobs')?<View key={e.id} style={[s.card,{gap:8,padding:15}]}>
        {!!e.boostUntil&&<Text style={{alignSelf:'flex-start',fontSize:12,fontWeight:'700',backgroundColor:'#D5F542',padding:5}}>↗ Boosted vacancy</Text>}
        <JobSummary title={e.title} company={employer(e)} city={e.city} pay={e.pay} created={e.created}
          logo={e.individual?undefined:companies[e.owner]?.logo} tags={[e.schedule,e.category?categoryName(e.category):'',e.experience]}
          open={()=>open(e.id)} saved={!!e.saved} toggle={()=>void save(e.saved?'unsave':'save',e.saved?'Removed from saved jobs':'Job saved',e.id)} action={e.owner===me||e.applied?()=>e.owner===me?manage(e.id):track(e.id):undefined} actionLabel={e.owner===me?'View applications':'Track application'}/>
      </View>:<View key={e.id} style={[s.card,{gap:10}]}>
        {personal&&base!=='resume-manager'&&web&&!!e.photo&&<Photo id={e.id} version={version}/>}
        <View style={s.row}>
          {kind==='job'&&(!e.individual&&companies[e.owner]?.logo?<Image source={{uri:companies[e.owner].logo}} style={{width:46,height:46}}/>:<Portrait name={employer(e)} value={people.find(p=>p.id===e.owner)?.avatar} size={46}/>)}
          <View style={{flex:1,gap:4}}><Text numberOfLines={2} style={s.section}>{e.title}</Text><Text style={s.muted}>{employer(e)} · {e.city}</Text></View>
          {e.owner!==me&&!!people.find(p=>p.id===e.owner)&&follow(people.find(p=>p.id===e.owner)!)}
        </View>
        {kind==='job'&&<Text style={{fontWeight:'600'}}>{[e.pay,e.schedule,e.category?categoryName(e.category):''].filter(Boolean).join(' · ')}</Text>}
        {(product||skills)&&!!e.pay&&<Text style={s.section}>{e.pay}</Text>}
        {personal&&<View style={s.row}><Text style={{flex:1,fontWeight:'600'}}>{e.visible?'Discoverable':'Private'}</Text>{member&&<Button label={e.visible?'Hide profile':'Publish profile'} onPress={()=>save('profile-visibility',e.visible?'Profile hidden':'Profile published',e.id,{visible:e.visible?'0':'1'})}/>}</View>}
        {e.kind==='skill'&&(e.boostUntil?<Text style={{fontWeight:'700'}}>↗ Boosted skill</Text>:e.owner===me&&<Button label="Boost skill" onPress={()=>data.canMessage?void save('boost-skill','Skill boosted',e.id,{}):showGate('Boost skill')}/>)}
        {personal&&!!e.visible&&(data.talent?.some(t=>t.profileId===e.id&&(t.featured||t.boosted))?<Text style={{fontWeight:'700'}}>★ Boost active</Text>:<Button label="Boost profile" onPress={()=>data.canMessage?void save('boost','Profile boosted',e.id,{}):showGate('Boost your profile')}/>)}
        {personal&&[e.experience,e.skills,e.schedule,e.availability,e.projects].filter(Boolean).map((v,i)=><Text key={i} style={s.muted}>{v}</Text>)}
        <Text selectable numberOfLines={kind==='job'?3:undefined}>{e.detail}</Text>
        {!!e.applied&&<Text style={s.section}>Application · {e.status||'Submitted'}</Text>}
        {kind==='job'&&<Button primary label={e.owner===me?'View applications':e.applied?'Track application':'View job details'} onPress={()=>e.owner===me?manage(e.id):e.applied?track(e.id):open(e.id)}/>}
        {personal&&(member&&web?<><Text style={s.muted}>Private files · 2 MB each</Text>
          {['photo','resume'].map(type=><View key={type} style={{gap:7,paddingVertical:8}}>
            <Text style={{fontWeight:'600'}}>{type==='photo'?'Profile photo · JPG / PNG':'Résumé · PDF'}</Text>
            <Button primary={type==='resume'} label={type==='resume'?(e.resume?'Replace résumé':'↑  Upload résumé'):(e.photo?'Replace photo':'Upload photo')}
              onPress={()=>{if(!busy)document.getElementById(type+'-'+e.id)?.click();}}/>
            <input hidden id={type+'-'+e.id} type="file" aria-label={type} disabled={busy} accept={type==='photo'?'image/png,image/jpeg':'application/pdf'}
              onChange={ev=>{const file=ev.currentTarget.files?.[0];ev.currentTarget.value='';
                if(file)void save(type,type==='resume'?'Résumé uploaded':'Photo uploaded',e.id,{file});}}/>
            <FieldError message={uploadError?.key===type+'-'+e.id?uploadError.message:undefined}/>
          </View>)}
          {!!e.resume&&<Button label="Download résumé" onPress={()=>download(e.id)}/>}</>:<Text>Use a personal account on the web to manage files.</Text>)}
        {e.owner===me?<><View>
          <Setting icon="edit" title={'Edit '+(e.kind==='job'?'vacancy':e.kind)} action={()=>startEdit(e)}/>
          <Setting icon="delete" title={'Remove '+(e.kind==='job'?'vacancy':e.kind)} disabled={busy} confirm={'Remove “'+e.title+'” from your listings?'} action={()=>save('remove',e.title+' removed',e.id)}/>
        </View>
          {suggestions(e)}
          {applications.filter(a=>a.job===e.id).map(a=><View key={a.applicant} style={s.card}>
            <View style={s.row}><Portrait name={name(a.applicant)} value={people.find(p=>p.id===a.applicant)?.avatar} size={48}/><View style={{flex:1,gap:4}}><Text style={s.section}>{name(a.applicant)}</Text><Text style={s.muted}>{a.title}{a.city?' · '+a.city:''}</Text></View></View>
            <Button label={viewing===e.id+a.applicant?'Hide profile':'View profile'} onPress={async()=>{
              if(viewing===e.id+a.applicant){setViewing('');return;}
              if(await save('view-applicant','Profile opened',e.id,{applicant:a.applicant}))setViewing(e.id+a.applicant);
            }}/>
            {viewing===e.id+a.applicant&&<><Text>{a.detail}</Text>{!!a.hasPhone&&!plan?.contacts?.includes(a.applicant)&&<Button label="Unlock applicant contact" onPress={()=>data.canMessage?void save('unlock','Contact unlocked',0,{peer:a.applicant}):showGate('Contact applicant')}/>}{!!a.applicantPhone&&<Text selectable>Applicant phone · {a.applicantPhone}</Text>}
            <Text style={s.section}>Skills & experience</Text><Text style={s.muted}>{[a.skills,a.experience,a.schedule,a.availability].filter(Boolean).join(' · ')}</Text>{!!a.projects&&<><Text style={s.section}>Projects</Text><Text>{a.projects}</Text></>}</>}
            <Text style={s.section}>Status · {a.status||'Submitted'}</Text>
            <View style={[s.row,{flexWrap:'wrap'}]}>
              {['Shortlisted','Interview','Hired','Declined'].map(status=>
                <Button key={status} primary={a.status===status} label={status}
                  onPress={()=>save('review','Application updated',e.id,{applicant:a.applicant,status})}/>)}
            </View>
            <Text style={s.section}>HR call</Text>
            <View style={[s.row,{flexWrap:'wrap'}]}>{['Call planned','No call planned'].map(plan=><Button key={plan} primary={a.callPlan===plan} label={plan}
              onPress={()=>save('call-plan','Call status updated',e.id,{applicant:a.applicant,plan})}/>)}</View>
            <Button label="Message applicant" onPress={()=>company&&!e.individual?approach(a.applicant,e.id):select(a.applicant)}/></View>)}
        </>:skills?skillActions(e):product?<Button label={'Message '+name(e.owner)} onPress={()=>select(e.owner)}/>:null}
      </View>)}
      {more&&<Button label="Load more" onPress={loadMore}/>}
    </>}
  </ScrollView>;
}
