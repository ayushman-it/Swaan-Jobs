import {glassSurface,glassWeb} from './glass';
import {PlanTeaser} from './Plans';
import {EmptyState} from './EmptyState';
import {router} from 'expo-router';
import {mark,Portrait,type Talent} from './Identity';
import { Image } from 'expo-image';
import { AccessibilityInfo, Animated, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { type ComponentRef, useState, useRef, useEffect } from 'react';
import { jobs, ids, screens,demoCandidates } from './model';
import { useSession } from './session';
import { Button, s, type Go } from './ui';

export const categories = ids.filter(id=>id.startsWith('explore-') && id!=='explore-categories');
const icons = [
  require('../../assets/swaan/233fae8273136265.svg'),
  require('../../assets/swaan/e36061e3ea822729.svg'),
  require('../../assets/swaan/21f96fb12eeae3b1.svg'),
  require('../../assets/swaan/b1d7d4692c0d13e9.svg'),
  require('../../assets/swaan/9d8069de957cfc90.svg'),
  require('../../assets/swaan/964772992b9b3e63.svg'),
  require('../../assets/swaan/406f590665473606.svg'),
  require('../../assets/swaan/a9f1c52c0f73ed55.svg'),
  require('../../assets/swaan/c1c6f54579e6237c.svg'),
  require('../../assets/swaan/dbb3e9ce49714f89.svg'),
  require('../../assets/swaan/ca1b23271298cfee.svg'),
  require('../../assets/swaan/f5037c3a426ffe39.svg'),
];


const promotions=[
  ['Build your tech career','Explore jobs','search'],
  ['Find work near you','Open Job Map','radar'],
  ['Put your skills to work','Explore skills','discover-skills'],
  ['Show your ad here','Reach local talent','']
] as const;

// Seasonal greeting is intentionally limited to New Year week, India time.
const newYearWeek=()=>{const now=Date.now();return now>=Date.parse('2026-12-31T00:00:00+05:30')&&now<Date.parse('2027-01-08T00:00:00+05:30');};
const confetti=Array.from({length:18},(_,i)=>({x:((i*37+13)%93),y:((i*23+9)%96),angle:i*39,size:3+i%4}));
export function NewYearCard({go}:{go:Go}){
 const [visible,setVisible]=useState(newYearWeek);
 const phase=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
   if(!visible)return;
   let active=true;let animation:Animated.CompositeAnimation|undefined;
   const media=Platform.OS==='web'&&typeof window!=='undefined'?window.matchMedia?.('(prefers-reduced-motion: reduce)'):undefined;
   if(Platform.OS==='web'&&typeof window!=='undefined'&&window.sessionStorage?.getItem('swaan-new-year-2027-dismissed')==='yes'){setVisible(false);return;}
   const stop=()=>{animation?.stop();phase.setValue(0);};
   const start=()=>{stop();if(!active||media?.matches)return;animation=Animated.loop(Animated.sequence([Animated.timing(phase,{toValue:1,duration:2200,useNativeDriver:Platform.OS!=='web',isInteraction:false}),Animated.timing(phase,{toValue:0,duration:2200,useNativeDriver:Platform.OS!=='web',isInteraction:false})]));animation.start();};
   AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(active&&!reduced)start();}).catch(()=>{});
   const change=()=>{if(media?.matches)stop();};media?.addEventListener?.('change',change);
   const timer=setInterval(()=>{if(!newYearWeek())setVisible(false);},60000);
   return ()=>{active=false;clearInterval(timer);media?.removeEventListener?.('change',change);stop();};
 },[phase,visible]);
 if(!visible)return null;
 return <View style={{marginTop:10,backgroundColor:'#151515',borderWidth:1,borderColor:'#4B532C',borderRadius:14,overflow:'hidden',minHeight:150,padding:16,justifyContent:'center',gap:5}}>
   <View pointerEvents="none" style={{position:'absolute',right:-32,top:-52,width:206,height:206,borderRadius:103,borderWidth:1,borderColor:'rgba(213,245,66,.28)'}}/>
   <Animated.View pointerEvents="none" style={{position:'absolute',right:-20,top:-35,width:170,height:170,borderRadius:85,borderWidth:1,borderColor:'#D5F542',opacity:phase.interpolate({inputRange:[0,1],outputRange:[.16,.48]}),transform:[{scale:phase.interpolate({inputRange:[0,1],outputRange:[.95,1.08]})}]}}/>
   {confetti.map((p,i)=><Animated.View key={i} pointerEvents="none" style={{position:'absolute',left:(p.x+'%') as `${number}%`,top:(p.y+'%') as `${number}%`,width:p.size,height:i%3===0?p.size*2:p.size,borderRadius:i%3===0?1:p.size/2,backgroundColor:i%3===0?'white':'#D5F542',opacity:phase.interpolate({inputRange:[0,1],outputRange:[i%2?.14:.45,i%2?.5:.12]}),transform:[{translateY:phase.interpolate({inputRange:[0,1],outputRange:[0,i%2?8:-8]})},{rotate:p.angle+'deg'}]}}/>)}
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{fontSize:10,fontWeight:'700',letterSpacing:1.8,color:'#D5F542',flex:1}}>SWAAN JOBS · NEW YEAR</Text><Pressable accessibilityRole="button" accessibilityLabel="Dismiss New Year greeting" hitSlop={8} onPress={()=>{setVisible(false);if(Platform.OS==='web'&&typeof window!=='undefined'){try{window.sessionStorage.setItem('swaan-new-year-2027-dismissed','yes');}catch{}}}} style={{width:30,height:30,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(255,255,255,.22)',borderRadius:15}}><Text style={{fontSize:20,color:'white'}}>×</Text></Pressable></View>
   <Text accessibilityRole="header" style={{fontSize:24,lineHeight:29,fontWeight:'800',color:'white',letterSpacing:-.6}}>Happy New Year <Text style={{color:'#D5F542'}}>2027</Text></Text>
   <Text style={{fontSize:12,lineHeight:18,color:'#E4E6DF',maxWidth:280}}>New year. New opportunities. A brighter career.</Text>
   <Pressable accessibilityRole="button" onPress={()=>go('search')} style={{alignSelf:'flex-start',marginTop:4,minHeight:36,justifyContent:'center',paddingHorizontal:12,backgroundColor:'#D5F542',borderRadius:7}}><Text style={{fontSize:12,fontWeight:'700',color:'#151515'}}>Explore opportunities →</Text></Pressable>
 </View>;
}
export function SponsoredBanner({inset,go}:{inset:number;go:Go}){
  const slides=useRef<ComponentRef<typeof ScrollView>>(null);
  const [width,measure]=useState(0);
  const [page,select]=useState(0);
  return <><NewYearCard go={go}/><View style={{marginHorizontal:0,height:116,backgroundColor:'#151515',borderRadius:12,overflow:'hidden',marginTop:10,borderWidth:1,borderColor:'rgba(255,255,255,.35)'}}
    onLayout={e=>{measure(e.nativeEvent.layout.width);select(0);}}>
    {width>0&&<ScrollView ref={slides} key={width} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
      scrollEventThrottle={32} onScroll={e=>select(Math.min(3,Math.max(0,Math.round(e.nativeEvent.contentOffset.x/width))))}>
      {promotions.map(([title,cta,target],i)=><Pressable key={title} disabled={!target} accessibilityRole={target?'button':'text'}
        onPress={()=>target&&go(target)} style={{width,flexDirection:'row',backgroundColor:i===3?'#D5F542':'#151515'}}>
        <View style={{flex:1,paddingHorizontal:16,paddingTop:11,gap:4}}>
          <Text style={{fontSize:10,letterSpacing:1,color:i===3?'#151515':'#ddd'}}>SPONSORED · SAMPLE</Text>
          <Text numberOfLines={2} style={{fontSize:17,lineHeight:19,fontWeight:'700',color:i===3?'#151515':'white'}}>{title}</Text>
          <Text style={{fontSize:12,fontWeight:'600',color:i===3?'#151515':'#D5F542'}}>{cta}{target?' →':''}</Text>
        </View>
        <View style={{width:108,overflow:'hidden'}}>
          <Image source={require('../../assets/swaan/f4540b6694c868ee.png')} contentFit="fill" style={{width:432,height:144,left:-108*[1,0,2,3][i]}}/>
        </View>
      </Pressable>)}
    </ScrollView>}
    <View style={{position:'absolute',bottom:0,left:11,flexDirection:'row'}}>
      {promotions.map(([title],i)=><Pressable key={title} accessibilityRole="button" accessibilityLabel={'Slide '+(i+1)} accessibilityState={{selected:i===page}}
        onPress={()=>slides.current?.scrollTo({x:i*width,animated:true})} style={{paddingHorizontal:5,paddingVertical:9}}>
        <View style={{height:3,width:18,borderRadius:2,backgroundColor:page===3?'#151515':'#D5F542',opacity:page===i?1:.32}}/>
      </Pressable>)}
    </View>
  </View></>;
}

export function JobSummary({title,company,city,pay,tags,open,logo,saved,toggle,created}:{
 title:string;company:string;city:string;pay?:string;tags:(string|undefined)[];open:()=>void;logo?:string|number;saved:boolean;toggle:()=>void;created?:string;
}){
 return <View style={{flexDirection:'row',gap:10,alignItems:'flex-start'}}>
  <Pressable accessibilityRole="button" onPress={open} style={{flex:1,flexDirection:'row',gap:11,alignItems:'flex-start'}}>
    <View style={{width:44,height:44,borderRadius:8,borderWidth:1,borderColor:'#E4E6DF',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>{logo?<Image source={typeof logo==='string'?{uri:logo}:logo} contentFit="contain" style={{width:36,height:36}}/>:<Portrait value="initials" name={company} size={42}/>}</View>
    <View style={{flex:1,minWidth:0,gap:5}}><Text numberOfLines={2} style={{fontSize:15,lineHeight:20,fontWeight:'800',color:'#151515'}}>{title}</Text><Text numberOfLines={1} style={{fontSize:13,color:'#45483E'}}>{company}</Text>
    <View style={{flexDirection:'row',alignItems:'center',gap:5,marginTop:4}}><Image source={{uri:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#62675C" stroke-width="1.8"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>')}} style={{width:15,height:15}}/><Text numberOfLines={2} style={{flex:1,fontSize:12,color:'#62675C'}}>{city}</Text></View>
    <Text numberOfLines={1} style={{fontSize:12,color:'#62675C'}}>{[pay,...tags.filter(Boolean).slice(0,2)].filter(Boolean).join(' · ')||'Salary not disclosed'}</Text>
    {!!created&&<Text style={{fontSize:11,color:'#73766E',marginTop:4}}>Posted {created.slice(0,10)}</Text>}
    </View>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={saved?'Unsave job':'Save job'} accessibilityState={{selected:saved}} onPress={toggle} hitSlop={5} style={{padding:5}}><Image source={{uri:mark(saved)}} style={{width:19,height:19}}/></Pressable>
 </View>;
}

export function TimesEntry(){return <Pressable accessibilityRole="button" accessibilityLabel="Swaan Times" onPress={()=>router.push('/times')} style={{backgroundColor:'#151515',borderRadius:10,padding:13,flexDirection:'row',alignItems:'center',gap:9}}><View style={{width:37,height:37,backgroundColor:'#D5F542',borderRadius:8,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:21,fontWeight:'800'}}>T</Text></View><View style={{flex:1}}><Text style={{fontSize:16,fontWeight:'800',color:'white'}}>Swaan <Text style={{color:'#D5F542'}}>Times</Text></Text><Text style={{fontSize:11,color:'#E4E6DF'}}>Career tips · Hiring updates · Creator posts</Text></View><Text style={{fontSize:20,color:'#D5F542'}}>→</Text></Pressable>;}
export function CategoryGrid({go}:{go:Go}){
  return (
      <View style={[s.card,glassSurface,{padding:10,gap:8,borderRadius:14}]}>
        <Text style={[s.section,{paddingHorizontal:3,paddingVertical:3,fontSize:16}]}>Explore categories</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:6}}>
          {categories.map((key,i)=><Pressable accessibilityRole="button" key={key} onPress={()=>go(key)}
            style={({pressed})=>({width:'24%',minHeight:60,alignItems:'center',justifyContent:'center',paddingVertical:8,gap:5,borderWidth:1,borderColor:'rgba(21,21,21,.07)',backgroundColor:pressed?'rgba(213,245,66,.25)':'rgba(255,255,255,.86)',borderRadius:8,...glassWeb(6)})}>
            <Image source={icons[i]} style={{width:24,height:24}}/><Text style={{fontSize:11,textAlign:'center'}}>{screens[key].name.split(' / ')[1]}</Text>
          </Pressable>)}
        </View>
      </View>
  );
}
export const categoryName=(id:string)=>screens[id]?.name.split(' / ')[1]||'Other';
type SpotlightPerson=Talent&{name:string;avatar?:string;saved?:number};
export function CandidateHighlight({people,visit,seeAll,toggle}:{people:SpotlightPerson[];visit:(id:string)=>void;seeAll:()=>void;toggle?:(id:string,saved:boolean)=>void}){
  const {demo,update,notify}=useSession();
  if(!people.length)return null;
  return <View style={{gap:10,paddingVertical:6}}>
    <View style={s.row}><Text style={[s.section,{flex:1}]}>Talent in the spotlight</Text><Pressable accessibilityRole="button" onPress={seeAll}><Text style={{fontWeight:'600',fontSize:13}}>See all →</Text></Pressable></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10}}>
      {people.slice(0,8).map(person=>{
        const id=person.owner+(person.profileId?':'+person.profileId:'');
        const key='saved-'+person.owner;
        const saved=toggle?!!person.saved:demo.statuses[key]==='yes';
        function bookmark(){
          if(toggle)return toggle(person.owner,saved);
          update({statuses:{...demo.statuses,[key]:saved?'no':'yes'}});
          notify({message:saved?'Profile removed':'Profile saved'});
        }
        const sample=person.owner.startsWith('sample-');
        return <View key={id} style={{width:144,backgroundColor:'white',borderWidth:1,borderColor:'#E4E6DF',borderRadius:10,overflow:'hidden'}}>
          <Pressable accessibilityRole="button" accessibilityLabel={'View profile '+person.name} onPress={()=>visit(id)}>
            <View style={{width:'100%',height:116,backgroundColor:'#E4E6DF',overflow:'hidden',alignItems:'center',justifyContent:'center'}}>
              {person.avatar?.startsWith('data:')?<>
                <Image accessible={false} source={{uri:person.avatar}} contentFit="cover" blurRadius={18}
                  style={{position:'absolute',width:'130%',height:'140%'}}/>
                <Image source={{uri:person.avatar}} contentFit="contain" style={{width:'100%',height:'100%'}}/>
              </>:
                sample?<Image source={require('../../assets/swaan/f4540b6694c868ee.png')} contentFit="fill" style={{width:576,height:192,position:'absolute',top:0,left:person.owner==='sample-developer'?-144:0}}/>:
                <Portrait name={person.name} value={person.avatar||'initials'} size={76}/>}
            </View>
            <Text numberOfLines={1} style={{backgroundColor:'#D5F542',color:'#151515',fontSize:12,fontWeight:'600',textAlign:'center',padding:6}}>{person.premium?'✦ Swaan Premium':person.boosted?'Boosted':person.headline||'Available for work'}</Text>
            <View style={{padding:10,gap:6}}>
              <Text numberOfLines={2} style={{fontSize:13,lineHeight:16,fontWeight:'700'}}>{person.name.split(' · Sample')[0]}</Text>
              <Text style={{fontSize:13,lineHeight:17}}>{person.title}</Text>
              <View style={s.row}><Text numberOfLines={1} style={{flex:1,color:'#737373',fontSize:12}}>{person.city}{sample?' · Sample':''}</Text><Text>↗</Text></View>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={saved?'Unsave profile':'Save profile'} accessibilityState={{selected:saved}} onPress={bookmark} hitSlop={5} style={{position:'absolute',right:6,top:6,padding:6,backgroundColor:saved?'#D5F542':'white'}}>
            <Image source={{uri:mark(saved)}} style={{width:17,height:17}}/>
          </Pressable>
        </View>;
      })}
    </ScrollView>
  </View>;
}
export function Spotlight({items,open,go}:{go:Go;items:{boostUntil?:number;id:number;title:string;company:string;city:string;pay?:string;logo?:string}[];open:(id:number)=>void}){
  const roles=items.slice(0,6).map((item,i)=><Pressable key={'job-'+item.id} accessibilityRole="button" onPress={()=>open(item.id)}
        style={{width:169,borderWidth:1,borderColor:'#E4E6DF',backgroundColor:'white',borderRadius:10,overflow:'hidden'}}>
        <View style={{height:116,overflow:'hidden'}}>
          <Image contentFit="fill" style={{width:668,height:223,left:-167*(/cook|cafe|barista/i.test(item.title)?0:/design|software|developer/i.test(item.title)?1:(i+2)%4)}} source={require('../../assets/swaan/f4540b6694c868ee.png')}/>
          {!!item.boostUntil&&<Text style={{position:'absolute',left:0,top:0,padding:6,fontSize:11,fontWeight:'700',backgroundColor:'#D5F542'}}>↗ Boosted</Text>}
          {!!item.logo&&<Image source={{uri:item.logo}} contentFit="contain" style={{backgroundColor:'white',position:'absolute',bottom:6,left:8,width:36,height:36,borderWidth:2,borderColor:'white'}}/>}
        </View>
        <View style={{padding:10,gap:5,flex:1}}>
          <Text numberOfLines={2} style={{fontSize:13,lineHeight:16,minHeight:32,fontWeight:'700'}}>{item.title}</Text>
          <Text style={{fontSize:11,lineHeight:15,color:'#555'}}>{item.company} · {item.city}</Text>
          <Text numberOfLines={1} style={{fontSize:12}}>{item.pay||'Salary not listed'}</Text>
          <Text style={{backgroundColor:'#D5F542',color:'#151515',padding:8,marginTop:'auto',textAlign:'center'}}>View job</Text>
        </View>
      </Pressable>);
  const discover=[
    ['Explore local jobs','Browse all roles','search'],
    ['Offer your skills','Find people nearby','discover-skills'],
    ['Build your profile','Get ready to apply','my-job-profiles'],
    ['Explore the Job Map','See the map','radar'],
  ].slice(0,Math.max(0,4-items.length));
  return <View style={{gap:12}}>
    <Text style={s.section}>In the spotlight</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12}}>
      {roles}
      {discover.map(([title,detail,target],i)=><Pressable key={target} accessibilityRole="button" onPress={()=>go(target)}
        style={{width:169,borderWidth:1,borderColor:'#E4E6DF',backgroundColor:'white'}}>
        <View style={{height:116,overflow:'hidden'}}>
          <Image contentFit="fill" style={{width:668,height:223,left:-167*[0,2,3,1][i]}} source={require('../../assets/swaan/f4540b6694c868ee.png')}/>
        </View>
        <View style={{padding:10,gap:5,flex:1}}>
          <Text numberOfLines={2} style={{fontSize:13,lineHeight:16,minHeight:32,fontWeight:'700'}}>{title}</Text>
          <Text numberOfLines={1} style={{fontSize:11,color:'#555'}}>SWAAN JOBS</Text>
          <Text numberOfLines={1} style={{fontSize:12}}>{detail}</Text>
          <Text style={{backgroundColor:'#D5F542',color:'#151515',padding:8,marginTop:'auto',textAlign:'center'}}>Explore →</Text>
        </View>
      </Pressable>)}
    </ScrollView>
  </View>;
}
export function Jobs({id,go}:{id:string;go:Go}) {
  const {demo,update,notify} = useSession();
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('All locations');
  const open = (job:number) => {
    update({job});
    go(id==='applications'?'application-details':'job');
  };
  const home = id==='home';
  const search = id==='search'||categories.includes(id);
  const category = categories.indexOf(id);
  const detail = ['job','application-details','application-success','saved-confirmation','withdraw-application','select-profile'].includes(id);
  if(!home&&!search&&!detail&&!['applications','saved-jobs','matches'].includes(id)) return null;
  const results = jobs.map((job,index)=>({...job,index})).filter(j=>{
    if(detail) return j.index===demo.job;
    if(id==='applications') return !!demo.applications[j.index];
    if(id==='saved-jobs') return demo.saved.includes(j.index);
    if(!search) return j.index<4;
    if(category>=0&&category<11&&j.role!==jobs[category===10?3:7+category].role)return false;
    return (filter==='All locations'||j.city===filter) && [j.role,j.city,j.company,j.tag].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });
  return <>
    {home && <>
      <View style={s.row}><View style={{flex:1}}><Button glass primary icon="search" label="Find jobs" onPress={()=>go('search')}/></View>
        <View style={{flex:1}}><Button glass dark icon="post" label="Post a vacancy" onPress={()=>go('vacancy')}/></View></View>
      <CategoryGrid go={go}/><TimesEntry/>
      <CandidateHighlight people={[...demoCandidates].sort((a,b)=>Number(b.city===demo.city)-Number(a.city===demo.city))} visit={id=>router.push({pathname:'/',params:{screen:'candidate-public',listing:id}})} seeAll={()=>router.push({pathname:'/',params:{screen:'search',listing:'candidates'}})}/>
      <View><Text style={s.section}>In the spotlight</Text><Text style={s.muted}>Sponsored jobs · Swipe to explore</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12}}>
        {[4,1,2,3].map((index,i)=><Pressable accessibilityRole="button" key={index} onPress={()=>open(index)} style={{width:169,borderWidth:1,borderColor:'#E4E6DF'}}>
          <View style={{height:130,overflow:'hidden'}}><Image contentFit="fill" style={{width:668,height:223,left:-167*i}} source={require('../../assets/swaan/f4540b6694c868ee.png')}/></View>
          <View style={{padding:9,gap:4,flex:1}}>
            <Text numberOfLines={1} style={{fontSize:9,lineHeight:12}}>SPONSORED · HIRING NOW</Text>
            <Text numberOfLines={2} style={{fontWeight:'700',fontSize:13,lineHeight:16,minHeight:32}}>{jobs[index].role}</Text>
            <Text numberOfLines={1} style={{fontSize:11,color:'#595959'}}>{jobs[index].company} · {jobs[index].city}</Text>
            <Text numberOfLines={1} style={{fontSize:12,marginBottom:'auto'}}>{jobs[index].pay}</Text>
            <Text style={{backgroundColor:'#D5F542',color:'#151515',textAlign:'center',padding:7}}>View job</Text></View>
        </Pressable>)}
      </ScrollView>
      <PlanTeaser open={()=>go('premium')}/>
      <View style={[s.row,{justifyContent:'space-between'}]}><Text style={s.section}>Recommended for you</Text><Text accessibilityRole="link" style={s.link} onPress={()=>go('search')}>See all →</Text></View>
    </>}
    {search && <>
      <TextInput accessibilityLabel="Search jobs" style={s.input} placeholderTextColor="#595959" placeholder="Search skills, roles or location" value={query} onChangeText={setQuery}/>
      <View style={[s.row,{flexWrap:'wrap'}]}>{['All locations','Remote',demo.city].map(item=><Pressable key={item} accessibilityRole="tab" accessibilityState={{selected:filter===item}} onPress={()=>setFilter(item)} style={{borderWidth:1,borderColor:'#E4E6DF',paddingHorizontal:10,paddingVertical:7,backgroundColor:filter===item?'#D5F542':'white'}}><Text style={{fontSize:12,color:'#151515'}}>{item}</Text></Pressable>)}</View>
    </>}
    {!results.length && <EmptyState kind="work" title="No jobs found" detail="Try a different category or location." label="Browse all jobs" action={()=>{setQuery('');setFilter('All locations');go('search');}}/>}
    {results.map(job=>home||search?<View style={[s.card,{borderWidth:1,borderColor:'#E4E6DF',borderRadius:10,padding:13}]} key={job.index}>
      <JobSummary title={job.role} company={job.company} city={job.city} pay={job.pay} tags={['Full-time',job.tag]} logo={job.logo}
        open={()=>open(job.index)} saved={demo.saved.includes(job.index)} toggle={()=>{
          const saved=demo.saved.includes(job.index);
          update({saved:saved?demo.saved.filter(i=>i!==job.index):[...demo.saved,job.index]});
          notify({message:saved?'Removed from saved jobs':'Job saved'});
        }}/>
    </View>:<View key={job.index} style={s.card}>
      <Pressable accessibilityRole="button" disabled={detail} onPress={()=>open(job.index)} style={s.row}>
        {!!job.logo && <Image source={job.logo} style={{width:42,height:42}}/>}
        <View style={{flex:1,gap:4}}>
          <Text style={s.section}>{job.role}</Text><Text style={s.muted}>{job.company} · {job.city}</Text>
          <Text style={{fontWeight:'700'}}>{job.pay}</Text><Text style={s.muted}>Full-time · {job.tag}</Text>
          {!!demo.applications[job.index]&&<Text>{demo.applications[job.index]}</Text>}
        </View>
      </Pressable>
      {id==='job' && <Text style={s.muted}>Join the {job.company} team in a {job.role.toLowerCase()} role. Select a job profile to share your skills and experience in this demo.</Text>}
      {id==='saved-jobs'&&<Button label="Remove" onPress={()=>{
        update({saved:demo.saved.filter(i=>i!==job.index)});
        notify({message:'Removed from saved jobs',undo:()=>update({saved:demo.saved})});
      }}/>}
    </View>)}
  </>;
}
