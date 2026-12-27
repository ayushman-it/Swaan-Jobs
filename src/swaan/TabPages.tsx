import {ProfileLocation} from './ProfileLocation';
import {ProfileQuickActions} from './Discovery';
import {AvatarSetup,Portrait} from './Identity';
import {Threads} from './Activity';
import {router} from 'expo-router';
import {StreetMap} from './StreetMap';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { jobs, screens } from './model';
import { useSession } from './session';
import { ShareApp, Button, s, type Go } from './ui';

export function Chevron({back=false}:{back?:boolean}) {
  return <View style={{width:back?12:8,height:back?12:8,borderTopWidth:back?2:1.5,
    borderRightWidth:back?2:1.5,borderColor:back?'#151515':'#777',marginHorizontal:4,
    transform:[{rotate:back?'-135deg':'45deg'}]}}/>;
}

function Avatar({name,large=false}:{name:string;large?:boolean}) {
  const size=large?64:46;
  return <View style={{width:size,height:size,borderRadius:0,backgroundColor:large?'#151515':'#F5F6F1',
    alignItems:'center',justifyContent:'center'}}>
    <Text style={{fontSize:large?23:15,fontWeight:'700',color:large?'white':'#222'}}>
      {name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()}
    </Text>
  </View>;
}

function Links({title,items,go}:{title:string;items:string[][];go:Go}) {
  return <View>
    <Text style={styles.group}>{title}</Text>
    {items.map(([label,target])=><Pressable accessibilityRole="button" key={target}
      style={({pressed})=>[styles.line,pressed&&styles.pressed]} onPress={()=>go(target)}>
      <Text style={styles.label}>{label}</Text><Chevron/>
    </Pressable>)}
  </View>;
}

export function Hiring({go}:{go:Go}){
  return <ScrollView contentContainerStyle={styles.page}>
    <Text accessibilityRole="header" style={s.title}>Hiring</Text>
    <Button primary label="Post a vacancy" onPress={()=>go('vacancy')}/>
    <Links title="Jobs & applicants" items={[['My job posts','listings'],['Find candidates','candidates'],['Today’s shifts','urgent']]} go={go}/>
    <Links title="Company" items={[['Manage company','business'],['View public profile','company-public'],['Verify company','company-onboarding']]} go={go}/>
  </ScrollView>;
}

export function MenuPage({go}:{go:Go}) {
  const {demo}=useSession();
  const name=demo.forms.setup?.['Full name']||'Alex Morgan';
  const actions=screens.menu.actions;
  return <ScrollView contentContainerStyle={styles.page}>
    <Text accessibilityRole="header" style={s.title}>Menu</Text>
    <Pressable accessibilityRole="button" style={s.row} onPress={()=>go('profile')}>
      <Avatar name={name}/><View style={styles.grow}><Text style={s.section}>{name}</Text>
        <Text style={s.muted}>My account</Text></View><Chevron/>
    </Pressable>
    <Links title="Find work" items={actions.slice(0,3)} go={go}/>
    <Links title="Hiring & services" items={[['Post a vacancy','vacancy'],['My job posts','listings'],['Manage company','business'],['Find candidates','candidates'],...actions.slice(4,6),['Courses','courses']]} go={go}/>
    <Links title="Network" items={[...actions.slice(6,8),['Notifications','alerts']]} go={go}/>
    <ShareApp/>
    <Links title="Account" items={[...actions.slice(8),['Help and support','support']]} go={go}/>
  </ScrollView>;
}

export function Profile({go}:{go:Go}) {
  const {demo,update}=useSession();
  const user=demo.forms.setup||{};
  const prefs=demo.forms['profile-preferences']||{};
  const name=user['Full name']||'Alex Morgan';
  const stats=[['Applications',Object.values(demo.applications).filter(value=>value.startsWith('Applied')).length,'applications'],
    ['Saved jobs',demo.saved.length,'saved-jobs'],['Job profiles',Object.values(demo.forms).filter(f=>f.kind==='profile').length,'my-job-profiles']] as const;
  return <ScrollView contentContainerStyle={styles.page}>
    <View style={s.row}>
      <Text accessibilityRole="header" style={[s.title,styles.grow]}>My profile</Text>
      <Text accessibilityRole="button" style={s.link} onPress={()=>go('profile-preferences')}>Edit preferences</Text>
    </View>
    <View style={[s.row,{gap:16}]}>
      <AvatarSetup name={name} value={demo.statuses.avatar} deviceOnly change={avatar=>update({statuses:{...demo.statuses,avatar}})}/>
      <View style={styles.grow}>
        <Text style={[s.section,{fontSize:18}]}>{name}</Text>
        <Text style={s.muted}>{user['Professional headline']||'Full Stack Developer'}</Text>
        <ProfileLocation/>
      </View>
    </View>
    <View style={[s.row,{gap:0,borderWidth:1,borderColor:'#E4E6DF',paddingVertical:14}]}>
      {stats.map(([label,count,key],i)=><Pressable key={key} accessibilityRole="button" onPress={()=>go(key)}
        style={{alignItems:'center',flex:1,gap:4,borderLeftWidth:i?1:0,borderColor:'#E4E6DF'}}>
        <Text style={s.section}>{count}</Text><Text style={styles.small}>{label}</Text>
      </Pressable>)}
    </View>
<ProfileQuickActions create={()=>go('create-job-profile')} post={()=>go('vacancy')} skills={()=>go('my-skill-listings')} companies={()=>go('business')}/>
    <Links title="Work" items={[['Courses added','courses'],['Products added','products'],['Resume manager','resume-manager'],
      [demo.statuses.availability?'Availability · '+demo.statuses.availability:'Availability','availability'],['Boost profile','boost-profile']]} go={go}/>
    <Links title="Network" items={[['Connections','connections'],['Profile visitors','visitors']]} go={go}/>
    <Links title="Account" items={[['Settings','settings'],['Help and support','support']]} go={go}/>
  </ScrollView>;
}

export function Inbox({go}:{go:Go}) {
  const {demo,update,notify}=useSession();
  const replies=Object.values(demo.forms['demo-cafe']||{});
  const conversations=[
    {name:'Daily Crumb',subject:'Café · Hiring team',body:replies.length?'You: '+replies.at(-1):'Hi! Are you available for a morning shift at our Abids café?',time:'10:36 AM',target:'demo-cafe'},
    {name:'Meera',subject:'Hiring team',body:demo.messages.length?'You: '+demo.messages.at(-1):'Hi Alex, are you available for an interview this week?',time:'10:24 AM',target:'chat'},
  ];
  const rows=conversations.map(c=>({...c,id:0,peer:c.target,folder:demo.statuses['folder-'+c.target]||'Inbox',
    unread:!demo.statuses['read-'+c.target]}));
  return <Threads rows={rows} go={go} demo open={peer=>{
    update({statuses:{...demo.statuses,['read-'+peer]:'yes'}});
    if(peer==='demo-cafe')router.push({pathname:'/',params:{screen:'chat',listing:peer}});
    else go(peer);
  }} move={(r,folder)=>{
    update({statuses:{...demo.statuses,['folder-'+r.peer]:folder}});
    notify({message:folder==='Delete'?'Chat deleted for you':'Moved to '+folder});
  }}/>;
}

// Illustrative positions are limited to the demo catalog.
export function Radar({go}:{go:Go}){
  const {demo,update}=useSession();
  const nearby=jobs.map((j,id)=>({id,title:j.role,company:j.company,city:j.city,pay:j.pay})).filter(j=>j.city===demo.city);
  const samplePoints:Record<string,[number,number][]>={
    Hyderabad:[[17.3925,78.4702],[17.3859,78.4888]],Bengaluru:[[12.9716,77.5946]],
    Bilaspur:[[22.0797,82.14],[22.0814,82.151],[22.0741,82.135],[22.0871,82.141],[22.0887,82.153],[22.074,82.146],[22.077,82.158],[22.0834,82.131],[22.07,82.155],[22.069,82.139],[22.0903,82.134],[22.0712,82.127],[22.0834,82.161]]
  };
  return <StreetMap city={demo.city} jobs={nearby.map((job,i)=>({...job,lat:samplePoints[demo.city]?.[i]?.[0],lon:samplePoints[demo.city]?.[i]?.[1]}))} open={id=>{update({job:id});go('job');}}/>;
}

const styles=StyleSheet.create({
  step:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  page:{padding:18,paddingBottom:36,gap:18},
  grow:{flex:1,minWidth:0},
  small:{fontSize:12,color:'#595959'},
  label:{flex:1,color:'#151515',fontSize:15,fontWeight:'500'},
  group:{fontSize:13,fontWeight:'700',color:'#666',paddingVertical:8},
  line:{flexDirection:'row',alignItems:'center',gap:12,minHeight:50,borderBottomWidth:1,borderColor:'#e6e6e6'},
  pressed:{backgroundColor:'#F5F6F1'},
});
