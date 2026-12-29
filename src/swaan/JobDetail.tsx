import {IconActions} from './Identity';
import {ApplyReview,ApplySuccess} from './Application';
import {useState,type ReactNode} from 'react';
import {Platform,ScrollView,Share,Text,View} from 'react-native';
import {Image} from 'expo-image';
import {jobs} from './model';
import {useSession} from './session';
import {Button,s,type Go} from './ui';

type Job={publicId?:string;title:string;city:string;detail:string;pay?:string;schedule?:string;experience?:string;skills?:string};
type Props={job:Job;company:string;logo?:number|string;listing:string;following:boolean;saved:boolean;
  follow?:()=>void;save:()=>void;apply:()=>void;label:string;children?:ReactNode};
export function JobDetail({job,company,logo,listing,following,saved,follow,save,apply,label,children}:Props){
  const {notify}=useSession();
  const [copy,setCopy]=useState('');
  async function share(){
    const url=(Platform.OS==='web'?location.origin:'https://swaanjobs.cuboidsoft.in')+'/?screen=job&listing='+encodeURIComponent(listing);
    const text=job.title+' at '+company+' · '+job.city;
    try{
      if(Platform.OS!=='web')await Share.share({message:text+' '+url});
      else if(navigator.share)await navigator.share({title:job.title,text,url});
      else{await navigator.clipboard.writeText(url);notify({message:'Job link copied'});}
    }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setCopy(url);}
  }
  return <View style={s.fill}>
    <ScrollView contentContainerStyle={{padding:20,gap:18,paddingBottom:38}}>
      <View style={s.row}>
        {logo?<Image source={typeof logo==='string'?{uri:logo}:logo} style={{width:44,height:44,borderRadius:0}}/>:
          <View style={{width:44,height:44,backgroundColor:'#eaf1ff',alignItems:'center',justifyContent:'center',borderRadius:0}}>
            <Text style={s.section}>{company[0]?.toUpperCase()}</Text></View>}
        <Text style={[s.section,{flex:1}]}>{company}</Text>
        {follow&&<Button label={following?'Following':'＋ Follow'} onPress={follow}/>}
      </View>
      <View style={{gap:8}}>
        <Text accessibilityRole="header" style={s.title}>{job.title}</Text>{job.publicId&&<Text selectable style={{fontSize:11,color:'#555'}}>{job.publicId}</Text>}
        <Text style={s.muted}>{job.city}   ·   Applications open</Text>
      </View>
      <View style={{flexDirection:'row',flexWrap:'wrap',backgroundColor:'#f5f7fa',padding:16,borderRadius:0,gap:18}}>
        {[['Salary',job.pay],['Schedule',job.schedule],['Experience',job.experience],['Location',job.city]].map(([k,v])=>
          <View key={k} style={{width:'45%',gap:5}}><Text style={s.muted}>{k}</Text>
            <Text style={{fontWeight:'600',lineHeight:21}}>{v||'Not specified'}</Text></View>)}
      </View>
      <Text style={s.section}>About the role</Text>
      <Text selectable style={{lineHeight:24,fontSize:16,color:'#30363e'}}>{job.detail}</Text>
      {!!job.skills&&<><Text style={s.section}>Skills & requirements</Text>
        <View style={[s.row,{flexWrap:'wrap'}]}>{job.skills.split(',').map((v,i)=>
          <Text key={i} style={{backgroundColor:'#edf3ff',borderRadius:0,paddingHorizontal:12,paddingVertical:8,color:'#194778'}}>{v.trim()}</Text>)}</View></>}
      {children}
    </ScrollView>
    {!!copy&&<Text selectable style={s.card}>{copy}</Text>}
    <View style={[s.nav,{paddingHorizontal:12,paddingVertical:8,gap:6,flexShrink:0,alignItems:'center'}]}>
      <View style={{flex:1}}><Button primary label={label} onPress={apply}/></View>
      <IconActions saved={saved} share={share} save={save}/>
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
