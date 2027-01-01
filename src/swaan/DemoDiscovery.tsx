import {Linking,ScrollView,Text,View} from 'react-native';
import {Portrait,Career,ProfileActions} from './Identity';
import {Button,s} from './ui';
import {router} from 'expo-router';
import {Discovery,type DirectoryGroups} from './Discovery';
import {Tracking,type AppliedJob} from './Application';
import {jobs,demoCandidates} from './model';
import {useSession} from './session';
import type {Go} from './ui';

export function DemoExplore({go,listing,headerSearch,onSearch}:{go:Go;listing?:string;headerSearch?:string;onSearch?:(v:string)=>void}){
  const {demo,update}=useSession();
  const open=(i:number,apply=false)=>{update({job:i});router.push({pathname:'/',params:{screen:'job',listing:'demo-'+i+(apply?':apply':'')}});};
  const companies=Array.from(new Set(jobs.map(j=>j.company))).map(company=>{
    const i=jobs.findIndex(j=>j.company===company),j=jobs[i];
    return {id:company,title:company,subtitle:'Sample company',city:j.city,image:j.logo||undefined,availability:jobs.filter(job=>job.company===company).length+' openings',detail:()=>{update({job:i});go('company-public');}};
  });
  const profiles=Object.entries(demo.forms).filter(([key,p])=>key.startsWith('portfolio-')&&p.kind==='profile'&&p.visible==='1');
  const skills=Object.entries(demo.forms).filter(([key,p])=>key.startsWith('portfolio-')&&p.kind==='skill');
  const groups:DirectoryGroups={
    Jobs:jobs.map((j,i)=>({id:String(i),title:j.role,subtitle:j.company+' · Sample',city:j.city,pay:j.pay,image:j.logo||undefined,detail:()=>open(i),label:demo.applications[i]?.startsWith('Applied')?'Track application':'Apply now',action:()=>demo.applications[i]?.startsWith('Applied')?(update({job:i}),go('applications')):open(i,true)})),
    Companies:companies,
    'Job seekers':[...demoCandidates.map(t=>({id:t.owner,saved:demo.statuses["saved-"+t.owner]==="yes",bookmark:()=>update({statuses:{...demo.statuses,["saved-"+t.owner]:demo.statuses["saved-"+t.owner]==="yes"?"no":"yes"}}),title:t.title,subtitle:t.name,city:t.city,description:t.detail,skills:t.skills,experience:t.experience,availability:t.availability,detail:()=>router.push({pathname:'/',params:{screen:'candidate-public',listing:t.owner}})})),...profiles.map(([key,p])=>({id:key,title:p.title,subtitle:demo.forms.setup?.['Full name']||'Your sample profile',city:p.city,description:p.detail,skills:p.skills,experience:p.experience,detail:()=>go('my-job-profiles')}))],
    Freelancers:skills.map(([key,p])=>({id:key,title:p.title,subtitle:'Your sample service',city:p.city,description:p.detail,detail:()=>go('my-skill-listings')})),
  };
  return <Discovery items={groups} headerSearch={headerSearch} onSearch={onSearch} city={demo.city} initialGroup={listing==='companies'?'Companies':listing==='candidates'?'Job seekers':listing==='freelancers'?'Freelancers':'Jobs'} applied={()=>go('applications')} saved={()=>go('saved-jobs')}/>;
}

export function DemoTracking({go,listing}:{go:Go;listing?:string}){
  const {demo,update}=useSession();
  const applied:AppliedJob[]=Object.entries(demo.applications).filter(([key,value])=>value.startsWith('Applied')&&!!jobs[Number(key)]).map(([key,value])=>{
    const id=Number(key),j=jobs[id];
    return {id,title:j.role,owner:j.company,city:j.city,removed:0,individual:0,status:'Submitted',profile:demo.statuses['applied-profile-'+id]||value.replace(/^Applied · /,'')||'Sample job profile',appliedAt:demo.statuses['applied-at-'+id]};
  });
  return <Tracking jobs={applied} selectedJob={listing||String(demo.job)} company={j=>j.owner} open={id=>{update({job:id});router.push({pathname:'/',params:{screen:'job',listing:'demo-'+id}});}} contact={()=>go('chat')} go={()=>go('search')}/>;
}

export function DemoCandidate({listing,go}:{listing?:string;go:Go}){
 const {demo,update,notify}=useSession();
 const candidate=demoCandidates.find(t=>t.owner===listing);
 if(!candidate)return <View style={{padding:20}}><Button label="Browse candidates" onPress={()=>router.push({pathname:'/',params:{screen:'search',listing:'candidates'}})}/></View>;
 const key='follow-'+candidate.owner,following=demo.statuses[key]==='yes';
 const bookmark="saved-"+candidate.owner;
 const saved=demo.statuses[bookmark]==="yes";
 return <View style={{flex:1,backgroundColor:'white'}}><ScrollView style={{flex:1}} contentContainerStyle={{padding:16,gap:12}}>
   <View style={[s.card,s.row]}><View style={{borderRadius:10,overflow:'hidden'}}><Portrait name={candidate.name} size={60}/></View><View style={{flex:1,gap:4}}><Text style={s.title}>{candidate.name}</Text><Text style={s.muted}>{candidate.city}</Text></View></View>
   <View style={[s.card,s.row,{backgroundColor:'#F3F7E3',borderWidth:1,borderColor:'#E0E8C5',borderRadius:10}]}><Text style={{flex:1,fontWeight:'600'}}>{following?1:0} followers</Text><Text style={{flex:1}}>0 following</Text></View>
   <Button primary label={following?'Following ✓':'+ Follow'} onPress={()=>{update({statuses:{...demo.statuses,[key]:following?'no':'yes'}});notify({message:following?'Unfollowed sample candidate':'Following sample candidate'});}}/>
   <Career profile={candidate}/>
 </ScrollView>
 <View style={{backgroundColor:'white',padding:10,borderTopWidth:1,borderColor:'#E4E6DF'}}>
   <ProfileActions name={candidate.name} id={candidate.owner} saved={saved}
     save={()=>{update({statuses:{...demo.statuses,[bookmark]:saved?'no':'yes'}});notify({message:saved?'Profile removed':'Profile saved'});}}
     download={()=>Linking.openURL('https://swaanjobs.cuboidsoft.in/pwa/'+candidate.owner+'.pdf').catch(()=>notify({message:'CV unavailable'}))}/>
 </View></View>;
}
