import {Image} from 'expo-image';
import {Linking,View,Text,ScrollView,Pressable,Animated,AccessibilityInfo} from 'react-native';
import {useState,useEffect,useRef} from 'react';
import {Button,s,PremiumDetails} from './ui';
import {Panel} from './Motion';
import {EmptyState} from './EmptyState';

type Profile={id:number;title:string;skills?:string;detail:string;resume:number};
type Job={id:number;title:string;skills?:string;city:string};
export type AppliedJob={id:number;title:string;owner:string;city:string;removed:number;individual:number;status:string;profile:string;appliedAt?:string;updatedAt?:string};
const tokens=(value?:string)=>Array.from(new Set((value||'').split(/[,;\n]/).map(v=>v.trim().toLowerCase()).filter(Boolean)));
export function skillMatch(required?:string,skills?:string){
  const requirements=tokens(required),provided=new Set(tokens(skills));
  const matched=requirements.filter(skill=>provided.has(skill));
  return {score:requirements.length?Math.round(matched.length/requirements.length*100):null,matched,requirements};
}
export function ApplyReview({download,job,profiles,current,pick,busy,submit,close,create,error}:{download?:(id:number)=>void;job:Job;profiles:Profile[];current?:Profile;pick:(id:number)=>void;busy:boolean;submit:()=>void;close:()=>void;create:()=>void;error?:string}){
  const match=skillMatch(job.skills,current?.skills);
  return <ScrollView contentContainerStyle={{padding:20,gap:16}}>
    <Text style={s.title}>Review your application</Text><Text style={s.muted}>{job.title} · {job.city}</Text>
    {current?<><View style={s.card}>
      <Text style={{fontSize:38,fontWeight:'700'}}>{match.score===null?'—':match.score+'%'}</Text>
      <Text style={s.section}>Profile skills match</Text>
      <View style={{height:6,backgroundColor:'#eee'}}><View style={{height:6,width:(match.score||0)+'%',backgroundColor:'#151515'}}/></View>
      <Text style={s.muted}>{match.score===null?'This employer has not listed required skills.':match.matched.length+' of '+match.requirements.length+' listed skills match your profile.'}</Text>
      <Text style={s.muted}>Based on listed skills. Hiring decisions are made by the employer.</Text>
    </View>
    <Text style={s.section}>Apply with</Text>
    {profiles.map(p=><Pressable key={p.id} accessibilityRole="radio" accessibilityState={{checked:current.id===p.id}} onPress={()=>pick(p.id)} style={[s.card,s.row]}>
      <Text style={{fontSize:18}}>{current.id===p.id?'◉':'○'}</Text><View style={{flex:1,gap:4}}><Text style={s.section}>{p.title}</Text><Text style={s.muted}>{p.resume?'Résumé uploaded':'No résumé attached'}</Text></View>
    </Pressable>)}
    {!!current.resume&&download&&<Button label="Download selected résumé" onPress={()=>download(current.id)}/>}
    <Text style={s.muted}>The employer receives a copy of this profile. Later edits won’t change this application.</Text>
    {!!error&&<Text accessibilityRole="alert" style={{color:'#ab1424'}}>{error}</Text>}
    <Button primary label={busy?'Applying…':'Apply now'} onPress={()=>{if(!busy)submit();}}/></>:<EmptyState kind="work" title="No available job profile" detail="Create a profile or activate an existing one before applying." label="Manage profiles" action={create}/>}
    <Button label="Back to job" onPress={close}/>
  </ScrollView>;
}
export function ApplySuccess({job,track,browse}:{job:Job;track:()=>void;browse:()=>void}){
  return <View style={{flex:1,padding:24,justifyContent:'center',gap:18,alignItems:'center'}}>
    <View style={{width:76,height:76,alignItems:'center',justifyContent:'center',backgroundColor:'#151515'}}><Text style={{color:'white',fontSize:38}}>✓</Text></View>
    <Text style={[s.title,{textAlign:'center'}]}>Congratulations!</Text>
    <Text style={{textAlign:'center',lineHeight:22}}>Your application for {job.title} has been submitted.</Text>
    <View style={{width:'100%',gap:10}}><Button primary label="Track application" onPress={track}/><Button label="Explore more jobs" onPress={browse}/></View>
  </View>;
}
export type ApplicationEvent={job:number;action:string;created:string;id:number};
type Step={title:string;description:string;time?:string;state:'done'|'current'|'pending'|'closed'};
function timestamp(raw?:string){
  if(!raw)return '';
  const parsed=new Date(raw.includes('T')?raw:raw.replace(' ','T')+'Z');
  if(!Number.isFinite(parsed.getTime()))return '';
  return parsed.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})+' · '+parsed.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
}
const terminal=(job:AppliedJob)=>Boolean(job.removed)||['Hired','Declined'].includes(job.status);
const decisionLabels:Record<string,string>={Shortlisted:'Shortlisted',Interview:'Interview requested',Hired:'Selected for the job',Declined:'Not selected'};
function statusLabel(job:AppliedJob){
  if(job.removed)return 'Job closed';
  if(job.status==='Viewed')return 'Under review';
  return decisionLabels[job.status]||'Application sent';
}
export function applicationTimeline(job:AppliedJob,history:ApplicationEvent[]):Step[]{
  const events=history.filter(event=>event.job===job.id);
  const event=(action:string)=>events.filter(e=>e.action===action).at(-1);
  const viewed=events.find(e=>e.action==='Viewed');
  const decision=decisionLabels[job.status];
  const closed=terminal(job);
  const call=events.filter(e=>['Call planned','No call planned'].includes(e.action)).at(-1);
  const steps:Step[]=[
    {title:'Application submitted',description:'Sent to the employer',time:timestamp(job.appliedAt),state:'done'},
    viewed?{title:'Profile viewed',description:'The recruiter opened your application.',time:timestamp(viewed.created),state:'done'}:
      job.status==='Viewed'?{title:'Profile viewed',description:'The recruiter opened your application.',time:timestamp(job.updatedAt),state:'done'}:
      {title:'Recruiter review',description:decision?'A profile-view time is unavailable.':closed?'Review was not recorded.':'Waiting for the recruiter to view your application.',state:decision||closed?'pending':'current'},
  ];
  const shortlist=event('Shortlisted');
  if(shortlist&&job.status!=='Shortlisted')steps.push({title:'Shortlisted',description:'Your application was shortlisted.',time:timestamp(shortlist.created),state:'done'});
  if(decision){
    const descriptions:Record<string,string>={Shortlisted:'The employer has shortlisted your application.',Interview:'The employer requested an interview. Check HR messages for the schedule.',Hired:'The employer marked your application as hired.',Declined:'The employer decided not to proceed.'};
    steps.push({title:decision,description:descriptions[job.status],time:timestamp(event(job.status)?.created||job.updatedAt),state:job.status==='Declined'?'closed':job.status==='Hired'?'done':'current'});
  }else {
    steps.push({title:'Shortlist decision',description:closed?'No shortlist decision recorded.':'Awaiting shortlist decision.',state:job.status==='Viewed'&&!closed?'current':'pending'});
  }
  if(call){
    steps.push({title:call.action==='Call planned'?'HR call planned':'No HR call planned',
      description:call.action==='Call planned'?'The employer plans to contact you. Call timing will be shared by HR.':'The employer indicated that a call is not planned.',
      time:timestamp(call.created),state:call.action==='Call planned'&&!closed?'current':'done'});
  }else{
    steps.push({title:'HR call / interview',description:closed?'No call plan recorded.':'HR has not confirmed a call yet.',state:'pending'});
  }
  if(!closed)steps.push({title:'Final selection',description:'Waiting for the employer’s final hiring decision.',state:'pending'});
  if(job.removed)steps.push({title:'Job closed',description:'The employer removed this listing.',state:'closed'});
  return steps;
}
function Pulse(){const pulse=useRef(new Animated.Value(1)).current;useEffect(()=>{let run:Animated.CompositeAnimation|undefined;let mounted=true;AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(mounted&&!reduced){run=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:.4,duration:700,useNativeDriver:true}),Animated.timing(pulse,{toValue:1,duration:700,useNativeDriver:true})]));run.start();}}).catch(()=>{});return()=>{mounted=false;run?.stop();};},[pulse]);return <Animated.View style={{width:8,height:8,borderRadius:4,backgroundColor:'#A7C21D',opacity:pulse}}/>;}
function Timeline({steps}:{steps:Step[]}){
  return <View accessibilityLabel="Application timeline" style={{paddingTop:4}}>
    {steps.map((step,i)=>{
      const active=step.state==='current', complete=step.state==='done', closed=step.state==='closed';
      return <View key={step.title+i} style={{flexDirection:'row',gap:13}}>
        <View style={{width:24,alignItems:'center'}}>
          <View style={{width:24,height:24,borderRadius:12,borderWidth:active?2:1,borderColor:complete||active||closed?'#151515':'#bbb',backgroundColor:complete||closed?'#151515':'white',alignItems:'center',justifyContent:'center'}}>
            {complete||closed?<Text style={{fontSize:13,fontWeight:'700',color:'white'}}>{closed?'×':'✓'}</Text>:active?<Pulse/>:null}
          </View>
          {i<steps.length-1&&<View style={{flex:1,width:1,backgroundColor:complete?'#151515':'#ddd',minHeight:16}}/>}
        </View>
        <View style={{flex:1,paddingBottom:i===steps.length-1?4:16,gap:4}}>
          <Text style={{fontSize:15,fontWeight:'700',color:step.state==='pending'?'#666':'#151515'}}>{step.title}</Text>
          {!!step.time&&<Text style={{fontSize:12,fontWeight:'600',color:'#555'}}>{step.time}</Text>}
          <Text style={{fontSize:13,lineHeight:19,color:'#666'}}>{step.description}</Text>
        </View>
      </View>;
    })}
  </View>;
}
export function Tracking({premium,phone,jobs,history=[],selectedJob,company,logo,open,contact,go,status}:{premium?:boolean;phone?:(id:number)=>string|undefined;jobs:AppliedJob[];history?:ApplicationEvent[];selectedJob?:string;company:(j:AppliedJob)=>string;logo?:(j:AppliedJob)=>string|undefined;open:(id:number)=>void;contact:(id:string)=>void;go:()=>void;status?:React.ReactNode}){
  const [filter,set]=useState('All');
  const [expanded,expand]=useState<number|null>(jobs.find(j=>String(j.id)===selectedJob)?.id??jobs[0]?.id??null);
  const [hr,showHR]=useState<AppliedJob>();
  const active=jobs.filter(j=>!terminal(j));
  const visible=jobs.filter(j=>filter==='All'||(filter==='Active'?!terminal(j):terminal(j)));
  const current=expanded===null?null:visible.some(j=>j.id===expanded)?expanded:visible[0]?.id;
  return <View style={s.fill}>
    <ScrollView style={{flex:1}} contentContainerStyle={{padding:14,paddingBottom:30,gap:14,flexGrow:1}} showsVerticalScrollIndicator>
    <View style={{gap:9,paddingBottom:10,borderBottomWidth:1,borderColor:'#E4E6DF'}}>
      <Text accessibilityRole="header" style={s.title}>Applied jobs</Text>
      <View style={{flexDirection:'row',backgroundColor:'#F5F6F1',paddingVertical:9}}>
        {[[jobs.length,'Applied'],[active.length,'In progress'],[jobs.length-active.length,'Closed']].map(([count,label],i)=><View key={label} style={{flex:1,alignItems:'center',borderLeftWidth:i?1:0,borderColor:'#E4E6DF',gap:4}}>
          <Text style={{fontSize:20,fontWeight:'700'}}>{count}</Text><Text style={{fontSize:12,color:'#666'}}>{label}</Text>
        </View>)}
      </View>
      <View style={{flexDirection:'row',gap:8}}>{['All','Active','Closed'].map(f=><Pressable accessibilityRole="tab" accessibilityState={{selected:filter===f}} key={f} onPress={()=>{set(f);expand(0);}} style={{paddingVertical:7,paddingHorizontal:13,borderRadius:10,borderWidth:1,borderColor:filter===f?'#D5F542':'#ddd',backgroundColor:filter===f?'#D5F542':'white'}}><Text style={{fontSize:13,fontWeight:'600',color:'#151515'}}>{f}</Text></Pressable>)}</View>
    </View>
      {status}
      {!visible.length&&<EmptyState kind="work" title="No applications here" detail="Jobs you apply to will appear here with their latest status." label="Browse jobs" action={go}/>}
      {visible.map(j=>{
        const isOpen=current===j.id;
        const call=history.filter(e=>e.job===j.id&&['Call planned','No call planned'].includes(e.action)).at(-1);
        return <View style={{backgroundColor:'white'}} key={j.id}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Track '+j.title} accessibilityState={{expanded:isOpen}} onPress={()=>expand(isOpen?null:j.id)} style={{padding:14,gap:10}}>
            <View style={s.row}>{logo?.(j)?<Image source={{uri:logo(j)}} style={{width:42,height:42}}/>:<View style={{width:42,height:42,backgroundColor:'#151515',alignItems:'center',justifyContent:'center'}}><Text style={{color:'white',fontSize:18,fontWeight:'700'}}>{company(j).charAt(0).toUpperCase()}</Text></View>}
              <View style={{flex:1,gap:4}}><Text style={s.section}>{j.title}</Text><Text numberOfLines={1} style={s.muted}>{company(j)} · {j.city}</Text></View>
              <Text style={{fontSize:20,color:'#555'}}>{isOpen?'−':'+'}</Text>
            </View>
            <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
              <Text style={{paddingHorizontal:8,paddingVertical:5,backgroundColor:'#eee',fontSize:12,fontWeight:'700'}}>{statusLabel(j)}</Text>
              <Text style={{fontSize:12,color:'#666'}}>{timestamp(j.appliedAt)?'Applied '+timestamp(j.appliedAt):'Applied'}</Text>
            </View>
          </Pressable>
          {isOpen&&<View style={{padding:12,paddingTop:10,borderTopWidth:1,borderColor:'#E4E6DF',gap:12}}>
            <View style={{gap:4}}><Text style={s.muted}>Applied with</Text><Text style={{fontWeight:'600'}}>{j.profile}</Text></View>
            <Text accessibilityRole="header" style={s.section}>Application timeline</Text>
            <Timeline steps={applicationTimeline(j,history)}/>
            {call?.action==='Call planned'&&!terminal(j)&&<View style={{backgroundColor:'#F5F6F1',padding:12,gap:5}}><Text style={{fontWeight:'700'}}>Keep an eye on your inbox</Text><Text style={s.muted}>HR plans to contact you. The call time has yet to be confirmed.</Text></View>}
            <View style={[s.row,{flexWrap:'wrap',gap:8}]}>{!j.removed&&<Button label="View job" onPress={()=>open(j.id)}/>}<Button label="Call HR" onPress={()=>showHR(j)}/><Button primary label="Message HR" onPress={()=>contact(j.owner)}/></View>
          </View>}
        </View>;
      })}
    </ScrollView>
    <Panel open={!!hr} close={()=>showHR(undefined)}><ScrollView contentContainerStyle={{padding:20,gap:14}}>
      <Text style={s.title}>Contact HR</Text><Text style={s.section}>{hr&&company(hr)}</Text><Text style={s.muted}>{hr?.title}</Text>
      {premium?(hr&&phone?.(hr.id)?<Button primary label="Call recruiter" onPress={()=>void Linking.openURL('tel:'+phone(hr.id)).catch(()=>showHR(undefined))}/>:<Text>HR has not shared a phone number for this role.</Text>):<PremiumDetails/>}
      <Button primary label="Message HR" onPress={()=>{if(hr)contact(hr.owner);showHR(undefined);}}/><Button label="Close" onPress={()=>showHR(undefined)}/>
    </ScrollView></Panel>
  </View>;
}
