import {useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Modal,Platform,Pressable,ScrollView,Text,View} from 'react-native';
import {useSession} from './session';

export type GuideStep={target:string;title:string;hindi:string;detail:string;help:string};
export const homeGuide:GuideStep[]=[
 {target:'Find jobs',title:'Find work',hindi:'नौकरी ढूँढें',detail:'Search for a role and open a job to see details and apply.',help:'अपनी पसंद की नौकरी खोजें और आवेदन करें।'},
 {target:'Post a vacancy',title:'Hire someone',hindi:'नौकरी पोस्ट करें',detail:'Add the job title, location, pay and requirements to create a vacancy.',help:'काम, जगह और वेतन की जानकारी देकर नौकरी पोस्ट करें।'},
 {target:'Swaan Local',title:'Find or offer local services',hindi:'अपने पास कामगार खोजें',detail:'Find an electrician or plumber, or create your own service profile.',help:'कामगार खोजें या अपनी सर्विस जोड़ें।'}
];
export const localGuide:GuideStep[]=[
 {target:'Find nearby / खोजें',title:'Find nearby help',hindi:'पास के कामगार खोजें',detail:'Choose a service or search by name. Allow location access to see nearby results.',help:'काम चुनें और पास के कामगार देखने के लिए लोकेशन की अनुमति दें।'},
 {target:'List my service / अपना काम जोड़ें',title:'Offer your own service',hindi:'अपना काम जोड़ें',detail:'Choose your work, enter your contact details and starting price, then submit your ID for review.',help:'अपना काम, मोबाइल नंबर और कीमत भरें। फिर पहचान पत्र की जाँच कराएँ।'},
 {target:'Call / Book service',title:'Contact a professional',hindi:'कामगार से संपर्क करें',detail:'Open a profile to check the price, call or request a booking.',help:'प्रोफाइल खोलकर कीमत देखें, कॉल करें या बुकिंग भेजें।'}
];
const seen=new Set<string>();
export function FirstGuide({scope,steps,active=true}:{scope:string;steps:GuideStep[];active?:boolean}){
 const {accountId,member}=useSession();
 const [visible,setVisible]=useState(false),[step,setStep]=useState(0);
 const animation=useRef(new Animated.Value(1)).current;
 const key='swaan-guide-v1:'+scope+':'+accountId;
 useEffect(()=>{
  if(!active||!member||!accountId){setVisible(false);return;}
  let done=seen.has(key);
  if(Platform.OS==='web'){try{done=done||localStorage.getItem(key)==='1';}catch{}}
  if(!done){setStep(0);setVisible(true);}
 },[active,member,accountId,key]);
 useEffect(()=>{
  if(!visible)return;
  let cancelled=false;
  animation.setValue(1);
  AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
   if(cancelled||reduced)return;
   animation.setValue(0);
   Animated.timing(animation,{toValue:1,duration:220,useNativeDriver:true}).start();
  }).catch(()=>{});
  return()=>{cancelled=true;animation.stopAnimation();};
 },[visible,step,animation]);
 function finish(){
  seen.add(key);
  if(Platform.OS==='web'){try{localStorage.setItem(key,'1');}catch{}}
  setVisible(false);
 }
 if(!active||!member||!accountId)return null;
 const current=steps[step];
 return <>
 <Pressable accessibilityRole="button" accessibilityLabel="Open quick guide" onPress={()=>{setStep(0);setVisible(true);}} style={{minHeight:44,alignSelf:'flex-end',justifyContent:'center',paddingHorizontal:10}}><Text style={{fontSize:13,fontWeight:'700',color:'#354500'}}>Help / मदद</Text></Pressable>
 <Modal visible={visible} transparent animationType="none" onRequestClose={finish}>
 <View style={{flex:1,backgroundColor:'rgba(21,21,21,0.62)',justifyContent:'center',padding:18}}>
 <Animated.View accessibilityViewIsModal style={{width:'100%',maxWidth:420,maxHeight:'85%',alignSelf:'center',backgroundColor:'white',borderWidth:1,borderColor:'#151515',opacity:animation,transform:[{translateY:animation.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}}>
 <ScrollView contentContainerStyle={{padding:20,gap:12}} bounces={false}>
 <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{fontWeight:'700',fontSize:12,color:'#555'}}>QUICK GUIDE · {step+1}/{steps.length}</Text><Pressable accessibilityRole="button" onPress={finish} style={{minHeight:44,justifyContent:'center',paddingHorizontal:8}}><Text style={{fontWeight:'700'}}>Skip / छोड़ें</Text></Pressable></View>
 <View style={{flexDirection:'row',gap:5}}>{steps.map((_,i)=><View key={i} style={{flex:1,height:4,backgroundColor:i<=step?'#789300':'#E4E6DF'}}/>)}</View>
 <View style={{backgroundColor:'#D5F542',borderWidth:1,borderColor:'#151515',padding:12}}><Text style={{fontWeight:'800',fontSize:15,textAlign:'center'}}>{current.target}</Text></View>
 <Text accessibilityRole="header" style={{fontWeight:'800',fontSize:23,color:'#151515'}}>{current.title}</Text>
 <Text style={{fontWeight:'700',fontSize:18,color:'#151515'}}>{current.hindi}</Text>
 <Text style={{fontSize:15,lineHeight:22,color:'#333'}}>{current.detail}</Text><Text style={{fontSize:15,lineHeight:23,color:'#333'}}>{current.help}</Text>
 <View style={{flexDirection:'row',gap:8}}>{step>0&&<Pressable accessibilityRole="button" onPress={()=>setStep(v=>v-1)} style={{minHeight:48,paddingHorizontal:12,borderWidth:1,borderColor:'#151515',justifyContent:'center'}}><Text style={{fontWeight:'700'}}>Back</Text></Pressable>}<Pressable accessibilityRole="button" onPress={()=>step===steps.length-1?finish():setStep(v=>v+1)} style={{flex:1,minHeight:48,backgroundColor:'#D5F542',borderWidth:1,borderColor:'#151515',justifyContent:'center',alignItems:'center'}}><Text style={{fontWeight:'800'}}>{step===steps.length-1?'Done / समझ गया':'Next / आगे'}</Text></Pressable></View>
 </ScrollView></Animated.View></View></Modal></>;
}
