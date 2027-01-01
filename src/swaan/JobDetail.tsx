import {IconActions} from './Identity';
import {ApplyReview,ApplySuccess} from './Application';
import {useState,type ReactNode} from 'react';
import {Platform,Pressable,ScrollView,Share,Text,View} from 'react-native';
import {Image} from 'expo-image';
import {router} from 'expo-router';
import {jobs} from './model';
import {useSession} from './session';
import {Button,s,postedLabel,type Go} from './ui';

type Job={publicId?:string;title:string;city:string;detail:string;pay?:string;schedule?:string;experience?:string;skills?:string;created?:string;applicantCount?:number};
type Props={job:Job;company:string;logo?:number|string;listing:string;following:boolean;saved:boolean;
  follow?:()=>void;save:()=>void;apply:()=>void;label:string;similar?:()=>void;children?:ReactNode};
export function JobDetail({job,company,logo,listing,following,saved,follow,save,apply,label,similar,children}:Props){
  const {notify}=useSession();
  const [copy,setCopy]=useState('');
  const [tab,setTab]=useState<'Job Details'|'About Company'>('Job Details');
  async function share(){
    const url=(Platform.OS==='web'?location.origin:'https://swaanjobs.cuboidsoft.in')+'/?screen=job&listing='+encodeURIComponent(listing);
    const text=[job.title+' at '+company,job.city,job.pay,job.detail.slice(0,240)].filter(Boolean).join('\n');
    try{
      if(Platform.OS!=='web')await Share.share({message:text+' '+url});
      else if(navigator.share)await navigator.share({title:job.title,text,url});
      else{await navigator.clipboard.writeText(text+'\n'+url);notify({message:'Job link copied'});}
    }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setCopy(url);}
  }
  const metadata=[['Experience',job.experience,'M3 7h18v14H3zM8 7V3h8v4'],['Location',job.city,'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0zM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],['Salary',job.pay,'M5 4h14M5 9h14M7 4c12 0 12 10 0 10l10 7'],['Schedule',job.schedule,'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2']];
  return <View style={[s.fill,{backgroundColor:'white',minHeight:0}]}>
    <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:12,minHeight:54,borderBottomWidth:1,borderColor:'#E4E6DF'}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={()=>router.canGoBack()?router.back():router.replace({pathname:'/',params:{screen:'home'}})} style={{width:44,height:44,justifyContent:'center'}}><Image source={{uri:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="1.8" stroke-linecap="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg>')}} style={{width:24,height:24}}/></Pressable>
      <View style={{flex:1}}/><IconActions saved={saved} share={share} save={save}/>
    </View>
    <ScrollView style={{flex:1}} contentContainerStyle={{paddingBottom:24}}>
      <View style={{paddingHorizontal:16,paddingTop:18,paddingBottom:16,gap:8}}>
        <View style={{width:60,height:60,borderWidth:1,borderColor:'#E4E6DF',borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:'white',overflow:'hidden'}}>
          {logo?<Image source={typeof logo==='string'?{uri:logo}:logo} contentFit="contain" style={{width:48,height:48}}/>:<Text style={{fontSize:23,fontWeight:'800'}}>{company[0]?.toUpperCase()}</Text>}
        </View>
        <Text accessibilityRole="header" style={{fontSize:21,lineHeight:27,fontWeight:'700',color:'#151515'}}>{job.title}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{flex:1,fontSize:15,color:'#4C5048'}}>{company}</Text>{follow&&<Button label={following?'Following':'Follow'} onPress={follow}/>}</View>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6}}><Text style={s.muted}>{job.applicantCount!==undefined?job.applicantCount+' applicants':job.city}</Text>{!!postedLabel(job.created)&&<Text style={{fontSize:11,color:'#62675C'}}>{postedLabel(job.created)}</Text>}</View>
        {!!job.publicId&&<Text selectable style={{fontSize:11,color:'#62675C'}}>{job.publicId}</Text>}
      </View>
      <View style={{flexDirection:'row',borderBottomWidth:1,borderColor:'#E4E6DF',paddingHorizontal:16,gap:22}}>
       {(['Job Details','About Company'] as const).map(item=><Pressable key={item} accessibilityRole="tab" accessibilityState={{selected:tab===item}} onPress={()=>setTab(item)} style={{paddingVertical:12,borderBottomWidth:3,borderBottomColor:tab===item?'#151515':'transparent'}}><Text style={{fontSize:14,fontWeight:tab===item?'700':'500',color:tab===item?'#151515':'#62675C'}}>{item}</Text></Pressable>)}
      </View>
      <View style={{padding:16,gap:18}}>
       {tab==='Job Details'?<>
        <View style={{backgroundColor:'#F3F7E3',borderColor:'#E0E8C5',borderWidth:1,borderRadius:10,padding:14,gap:8}}><Text style={s.section}>Job highlights</Text><Text numberOfLines={5} style={{fontSize:14,lineHeight:21,color:'#45483E'}}>{job.detail||'See the role information below.'}</Text></View>
        <View style={{gap:11}}>{metadata.map(([key,value,path])=><View key={key} style={{flexDirection:'row',alignItems:'center',gap:9}}><Image source={{uri:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#62675C" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>')}} style={{width:19,height:19}}/><Text style={{flex:1,fontSize:14,color:'#151515'}}>{value||key+' not disclosed'}</Text></View>)}</View>
        <View style={{borderTopWidth:1,borderColor:'#E4E6DF',paddingTop:15,gap:8}}><Text style={s.section}>About the role</Text><Text selectable style={{lineHeight:22,fontSize:14,color:'#30332D'}}>{job.detail}</Text></View>
        <Text style={s.section}>Skills &amp; requirements</Text>{!!job.skills?<View style={[s.row,{flexWrap:'wrap'}]}>{job.skills.split(',').filter(v=>v.trim()).map((v,i)=><Text key={i} style={{backgroundColor:'#F5F6F1',borderWidth:1,borderColor:'#E4E6DF',borderRadius:6,paddingHorizontal:10,paddingVertical:6,color:'#151515',fontSize:12}}>{v.trim()}</Text>)}</View>:<Text style={s.muted}>Not specified</Text>}
       </>:<><Text style={s.section}>About {company}</Text>{children||<Text style={s.muted}>Company information is not available.</Text>}</>}
       {tab==='Job Details'&&children}
      </View>
    </ScrollView>
    {!!copy&&<Text selectable style={s.card}>{copy}</Text>}
    <View style={[s.nav,{paddingHorizontal:12,paddingVertical:10,gap:10,flexShrink:0,alignItems:'center',backgroundColor:'white',borderTopWidth:1,borderColor:'#E4E6DF'}]}>
      <View style={{flex:1}}><Button glass label="Similar jobs" onPress={similar||(()=>router.push({pathname:'/',params:{screen:'search'}}))}/></View>
      <View style={{flex:1.4}}><Button glass primary label={label} onPress={apply}/></View>
    </View>
  </View>;
}

const samples=[
  ['Analyse sales trends, investigate changes in performance and turn your findings into recommendations. Build weekly reports and review them with operations leads.','SQL, Spreadsheets, Data visualisation'],
  ['Interview shoppers and map the steps from product discovery to checkout. Prototype mobile flows and test them with users before handoff.','Figma, Prototyping, User research'],
  ['Coordinate daily dispatches, track late deliveries and resolve order exceptions. Keep shift records and hand over open issues to the next team.','Inventory, Excel, Coordination'],
  ['Build and maintain application features with a product team. Review code, write automated tests and investigate issues after release.','Programming, Testing, Git'],
];
export function DemoJob({go,listing}:{go:Go;listing?:string}){
  const {demo,update,notify}=useSession();
  const n=listing?.startsWith('demo-')?Number(listing.slice(5).split(':')[0]):demo.job;
  const [stage,setStage]=useState(listing?.endsWith(':apply')?'review':'job');
  const [selected,pick]=useState(0);
  const job=jobs[n];
  if(!job)return <Button label="Browse available jobs" onPress={()=>go('search')}/>;
  const [detail,skills]=samples[n]||['Work as a '+job.role.toLowerCase()+' in '+job.city+'. Coordinate assigned tasks with the shift lead, follow safety procedures and report issues at handover.','Communication, Teamwork, Time management'];
  const key='follow-'+job.company;
  const following=demo.statuses[key]==='yes',saved=demo.saved.includes(n);
  const applied=demo.applications[n]?.startsWith('Applied');
  const profiles=Object.entries(demo.forms).filter(([key,f])=>key.startsWith('portfolio-')&&f.kind==='profile').map(([key,f])=>({id:Number(key.slice(10)),title:f.title||'Job profile',detail:f.detail||'',skills:f.skills,resume:0}));
  const current=profiles.find(p=>p.id===selected)||profiles[0];
  const record={id:n,title:job.role,city:job.city,skills};
  if(stage==='success')return <ApplySuccess job={record} track={()=>go('applications')} browse={()=>go('search')}/>;
  if(stage==='review'&&!applied)return <ApplyReview job={record} profiles={profiles} current={current} pick={pick} busy={false} close={()=>setStage('job')} create={()=>go('create-job-profile')} submit={()=>{if(!current)return;update({job:n,applications:{...demo.applications,[n]:'Applied · '+current.title},statuses:{...demo.statuses,['applied-at-'+n]:new Date().toISOString(),['applied-profile-'+n]:current.title}});setStage('success');}}/>;
  return <JobDetail job={{...job,title:job.role,detail,skills,schedule:'Full-time',experience:'1–3 years'}} logo={job.logo}
    listing={'demo-'+n} company={job.company} following={following} saved={saved}
    follow={()=>{update({statuses:{...demo.statuses,[key]:following?'no':'yes'}});notify({message:following?'Unfollowed '+job.company:'Following '+job.company});}}
    save={()=>{update({saved:saved?demo.saved.filter(i=>i!==n):[...demo.saved,n]});notify({message:saved?'Removed from saved jobs':'Job saved',undo:()=>update({saved:demo.saved})});}}
    label={applied?'Track application':'Apply Now'} apply={()=>{update({job:n});if(applied)go('applications');else setStage('review');}}>
    <Text style={s.section}>How to apply</Text><Text style={s.muted}>Choose a job profile and review the information you want to share. This is a sample vacancy.</Text>
    <Button label="Message recruiter" onPress={()=>go('chat')}/>
    <Button label="View company" onPress={()=>{update({job:n});go('company-public');}}/>
  </JobDetail>;
}

export function DemoCompany({go}:{go:Go}){
  const {demo,update,notify}=useSession();
  const org=jobs[demo.job]||jobs[0];
  const key='follow-'+org.company;
  const following=demo.statuses[key]==='yes';
  return <ScrollView contentContainerStyle={{padding:20,gap:16}}>
    <Image source={org.logo} contentFit="contain" style={{width:64,height:64}}/>
    <Text accessibilityRole="header" style={s.title}>{org.company}</Text>
    <Text style={s.muted}>{org.city} · {org.tag}</Text>
    <Button primary={!following} label={following?'Unfollow':'+ Follow'} onPress={()=>{
      update({statuses:{...demo.statuses,[key]:following?'no':'yes'}});
      notify({message:(following?'Unfollowed ':'Following ')+org.company});
    }}/>
    <Text style={s.section}>Open positions</Text>
    {jobs.map((j,i)=>j.company===org.company?<View key={i} style={s.card}>
      <Text style={s.section}>{j.role}</Text><Text>{j.city} · {j.pay}</Text>
      <Button label="View job" onPress={()=>{update({job:i});go('job');}}/>
    </View>:null)}
  </ScrollView>;
}
