import {router} from 'expo-router';
import {PlanTeaser} from './Plans';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {Panel} from './Motion';
import {Chevron,MenuPage} from './TabPages';
import {initial,useSession} from './session';
import {Logo,ShareApp,type Go} from './ui';

const groups=[
  ['Find work',[['Explore jobs','search'],['Saved jobs','saved-jobs'],['My applications','applications']]],
  ['Hiring',[['My job posts','listings'],['Manage company','business'],['Find candidates','candidates']]],
  ['My work',[['Job profiles','my-job-profiles'],['Résumés','resume-manager'],['Skills I offer','my-skill-listings'],['Products','products'],['Courses','courses']]],
  ['Network',[['People','connections'],['Inbox','inbox-list'],['Notifications','alerts']]]
] as const;

export function SideMenu({open,close,go,base,plans}:{plans:()=>void;open:boolean;close:()=>void;go:Go;base:string}){
  const {member,update}=useSession();
  const navigate:Go=target=>{close();go(target);};
  const row=(label:string,target:string)=><Pressable key={target} accessibilityRole="button" accessibilityState={{selected:base===target}}
    onPress={()=>navigate(target)} style={({pressed})=>({paddingHorizontal:20,minHeight:44,flexDirection:'row',alignItems:'center',backgroundColor:pressed||base===target?'#eee':'white'})}>
    <Text style={{flex:1,fontSize:15,fontWeight:base===target?'700':'500'}}>{label}</Text><Chevron/>
  </Pressable>;
  return <Panel side open={open} close={close}>
    <View style={{paddingLeft:20,paddingRight:8,minHeight:60,borderBottomWidth:1,borderColor:'#E4E6DF',flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
      <Logo size={110}/><Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={close}
        style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:24}}>×</Text></Pressable>
    </View>
    <View style={{paddingHorizontal:16,paddingVertical:6}}><PlanTeaser compact open={plans}/></View>
    {member?<ScrollView contentContainerStyle={{paddingVertical:8}}>
      {row('My profile','profile')}
      <Pressable accessibilityRole="button" onPress={()=>{close();router.push('/property');}} style={{paddingHorizontal:20,minHeight:44,flexDirection:'row',alignItems:'center'}}><Text style={{flex:1,fontSize:15,fontWeight:'700'}}>Swaan Property</Text><Chevron/></Pressable>
      {groups.map(([title,items])=><View key={title}>
        <Text accessibilityRole="header" style={{paddingHorizontal:20,paddingTop:16,paddingBottom:6,color:'#666',letterSpacing:1,fontWeight:'700',fontSize:11}}>{title.toUpperCase()}</Text>
        {items.map(([label,id])=>row(label,id))}
      </View>)}
      <View style={{padding:18,gap:8}}><ShareApp/></View>
      <Pressable accessibilityRole="button" onPress={()=>{close();update(initial);}} style={{padding:20}}><Text style={{fontWeight:'600'}}>Sign out</Text></Pressable>
    </ScrollView>:<MenuPage go={navigate}/>}
  </Panel>;
}
