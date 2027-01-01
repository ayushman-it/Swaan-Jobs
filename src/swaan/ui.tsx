
import { Image } from 'expo-image';
import { useEffect, useState, useRef } from 'react';
import { Animated, AccessibilityInfo, Easing, Modal, Platform, Share, Pressable, StyleSheet, Text, View, ScrollView } from 'react-native';

export type Go = (id:string)=>void;
const buttonIcons={search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14 M15 15l6 6',post:'M3 7h18v14H3zM8 7V3h8v4M8 14h8m-4-4v8',phone:'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 2-2 2-4 2C9 20 4 15 3 7c0-2 0-4 2-4z',bookmark:'M6 3h12v18l-6-4-6 4z',check:'M4 12l5 5L20 6',share:'M12 16V3 M7 8l5-5 5 5 M5 12v9h14v-9',calendar:'M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18',star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'} as const;
export function Button({label,onPress,icon,dark=false,primary=false,glass=false,disabled=false,compact=false}:{label:string;onPress:()=>void;icon?:keyof typeof buttonIcons;dark?:boolean;primary?:boolean;glass?:boolean;disabled?:boolean;compact?:boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled}} onPress={onPress} hitSlop={4}
    style={({pressed})=>[s.button,icon&&{flexDirection:"row",gap:5},primary && {backgroundColor:'#D5F542',borderColor:'#D5F542'},dark && {backgroundColor:'#151515',borderColor:'#151515'},glass&&{borderRadius:10,minHeight:44,borderWidth:1,borderColor:dark?'#151515':primary?'#D5F542':'#E4E6DF'},compact&&{minHeight:32,paddingVertical:5,paddingHorizontal:9},disabled&&{opacity:.45},pressed && {opacity:0.6}]}>
    {icon&&<Image style={{width:16,height:16}} source={{uri:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+(dark?'white':'#151515')+'" stroke-width="2">'+
      '<path d="'+buttonIcons[icon]+'" stroke-linecap="round" stroke-linejoin="round"/>'+'</svg>')}}/>}
    <Text style={{flexShrink:1,color:dark?'white':'#151515',fontSize:compact?11:13,fontWeight:'700',textAlign:'center'}}>{label}</Text>
  </Pressable>;
}
export function Logo({size=116}:{size?:number}) {
  if(Platform.OS==='web'&&size<=116){
    const svg=require('../../assets/swaan/639db7bbf1a69171.svg');
    const url=typeof svg==='string'?svg:svg?.uri||svg?.default?.uri;
    if(typeof url==='string')return <img alt="Swaan Jobs" src={url} width={size} height={Math.round(size*.218)} style={{display:'block',objectFit:'contain'}}/>;
  }
  return <Image accessibilityLabel="Swaan Jobs" contentFit="contain" style={{width:size,height:Math.round(size*0.218)}}
    source={size===240?require('../../assets/swaan/8afe1830213f0a22.svg'):size===170?require('../../assets/swaan/59db27492bca56a4.svg'):require('../../assets/swaan/639db7bbf1a69171.svg')} />;
}

const art = [
  {source:require('../../assets/swaan/7425f487841a119e.svg'), style:{left:40.6,top:30.7,width:213.72,height:150.83}},
  {source:require('../../assets/swaan/0800153d2092eb0c.svg'), style:{left:36,top:156.4,width:68.95,height:77.74}},
  {source:require('../../assets/swaan/5626b7bba1c8dda4.svg'), style:{left:32.5,top:96.6,width:75.8,height:63.7}},
  {source:require('../../assets/swaan/ca3e7000d1936681.svg'), style:{left:51,top:49.2,width:41.64,height:58.76}},
  {source:require('../../assets/swaan/03c90293425e99c4.svg'), style:{left:51.9,top:100.75,width:44.98,height:70.85}},
  {source:require('../../assets/swaan/5494305e4ddd2656.svg'), style:{left:166.1,top:150.7,width:84.63,height:83.98}},
  {source:require('../../assets/swaan/516b2a7ee8007646.svg'), style:{left:176.1,top:96.6,width:66.82,height:67.15}},
  {source:require('../../assets/swaan/688a8dff3159f9ea.svg'), style:{left:192.3,top:50.85,width:35.57,height:57.96}},
  {source:require('../../assets/swaan/6f168946f30de5b0.svg'), style:{left:118.5,top:59.2,width:61.96,height:99.45}},
  {source:require('../../assets/swaan/de6f38c9a8caff75.svg'), style:{left:99.7,top:103.4,width:87.49,height:27.24}},
  {source:require('../../assets/swaan/67542d46ee2a4d6f.svg'), style:{left:106,top:78.5,width:79.56,height:94.12}},
];
export function Introduction({go,splash}:{go:Go;splash:boolean}) {
  const [progress,setProgress]=useState(0);
  useEffect(()=>{
    if(!splash)return;
    const start=Date.now();
    const timer=setInterval(()=>setProgress(Math.min(100,Math.floor((Date.now()-start)/19))),40);
    return ()=>clearInterval(timer);
  },[splash]);
  if(splash) return <Pressable accessibilityRole="button" accessibilityLabel="Welcome to Swaan Jobs. Tap to continue" onPress={()=>go('welcome')} style={[s.fill,{alignItems:'center',justifyContent:'center',paddingBottom:66}]}>
    <Logo size={240}/><Text style={[s.muted,{marginTop:18}]}>Good work. Great people.</Text>
    <View style={{position:'absolute',bottom:'13.6%',width:90,height:3,backgroundColor:'#E4E6DF'}}><View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:progress}} style={{width:progress*0.9,height:3,backgroundColor:'#151515'}}/></View>
  </Pressable>;
  return <ScrollView style={s.fill} contentContainerStyle={{flexGrow:1,justifyContent:'center',paddingHorizontal:20,paddingVertical:36}}>
    <View style={{width:'100%',alignSelf:'center',maxWidth:350,alignItems:'center'}}>
      <Logo size={170}/>
      <View style={{width:291.2,height:260,marginTop:30,marginBottom:20}}>
        {art.map((piece,i)=><Image key={i} source={piece.source} style={[{position:'absolute'},piece.style]}/>)}
      </View>
      <Text style={[s.title,{textAlign:'center'}]}>Work, closer to you.</Text>
      <Text style={[s.muted,{fontSize:15,textAlign:'center',marginTop:14}]}>Discover local jobs, remote work and people who match your goals.</Text>
      <View style={{width:'100%',gap:12,marginTop:26}}>
        <Button primary label="Create an account" onPress={()=>go('sign-up')}/>
        <Button label="Sign in" onPress={()=>go('sign-in')}/>
        <InstallApp/>
      </View>
      <Text style={[s.muted,{fontSize:12,marginTop:18}]}>Free to join • Your location is optional</Text>
    </View>
  </ScrollView>;
}

export function postedLabel(value?:string,now=Date.now()){
  if(!value)return '';
  const normalized=value.trim().replace(' ','T');
  const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(normalized)?normalized:/(Z|[+-]\d{2}:?\d{2})$/i.test(normalized)?normalized:normalized+'Z');
  if(!Number.isFinite(date.getTime()))return '';
  const days=Math.max(0,Math.floor((now-date.getTime())/86400000));
  return days===0?'Posted today':days===1?'Posted 1 day ago':days<30?'Posted '+days+' days ago':'Posted '+date.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
}
export const softCardShadow={shadowColor:'#151515',shadowOpacity:0.07,shadowRadius:12,shadowOffset:{width:0,height:5},elevation:2} as const;
export const s = StyleSheet.create({
  fill:{flex:1,backgroundColor:'white'},
  row:{flexDirection:'row',alignItems:'center',gap:10},
  link:{fontWeight:'700',color:'#151515',paddingVertical:12},
  title:{fontWeight:'700',fontSize:21,lineHeight:27,color:'#151515',letterSpacing:-0.45},
  section:{fontWeight:'700',fontSize:15,lineHeight:20,color:'#151515'},
  muted:{color:'#737373',fontSize:12,lineHeight:17},
  button:{minHeight:36,borderRadius:10,paddingVertical:7,paddingHorizontal:10,borderWidth:1,borderColor:'#E4E6DF',alignItems:'center',justifyContent:'center',backgroundColor:'white'},
  card:{padding:13,gap:7,backgroundColor:'white',borderRadius:14,...softCardShadow},
  input:{minHeight:46,borderWidth:1,borderColor:'#adadad',borderRadius:0,paddingHorizontal:12,backgroundColor:'#fcfcfc',fontSize:16,color:'#151515'},
  nav:{borderColor:'#E4E6DF',borderTopWidth:1,flexDirection:'row',backgroundColor:'white'},
});

declare global {
  interface Window {
    swaanInstall?: {installed:boolean;ready:boolean;prompt:()=>Promise<string>};
  }
}
export function InstallApp(){
  const [visible,setVisible]=useState(false);
  const [platform,setPlatform]=useState<'ios'|'android'|'desktop'>('desktop');
  const [help,setHelp]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    if(Platform.OS!=='web'||typeof window==='undefined'||!window.swaanInstall)return;
    const standalone=window.matchMedia('(display-mode: standalone)');
    const nav=navigator as Navigator & {standalone?:boolean};
    const ios=/iPhone|iPad|iPod/i.test(nav.userAgent)||(/Macintosh/.test(nav.userAgent)&&nav.maxTouchPoints>1);
    setPlatform(ios?'ios':/Android/i.test(nav.userAgent)?'android':'desktop');
    const sync=()=>{const installed=standalone.matches||nav.standalone||window.matchMedia('(display-mode: fullscreen)').matches||window.swaanInstall?.installed;setVisible(!installed);if(installed)setHelp(false);};
    sync();
    window.addEventListener('swaan-install-change',sync);
    window.addEventListener('pageshow',sync);
    window.addEventListener('focus',sync);
    standalone.addEventListener?.('change',sync);
    return ()=>{
      window.removeEventListener('swaan-install-change',sync);
      window.removeEventListener('pageshow',sync);
      window.removeEventListener('focus',sync);
      standalone.removeEventListener?.('change',sync);
    };
  },[]);
  async function install(){
    if(busy)return;
    if(!window.swaanInstall?.ready){setHelp(true);return;}
    setBusy(true);
    try{
      const choice=await window.swaanInstall.prompt();
      if(choice==='unavailable')setHelp(true);
      if(choice==='accepted')setVisible(false);
    }catch{setHelp(true);}finally{setBusy(false);}
  }
  if(!visible)return null;
  const steps=platform==='ios'?[
    'Open Swaan Jobs in Safari and tap Share. If needed, tap the More menu first.',
    'Choose Add to Home Screen. Scroll down or use Edit Actions if it is hidden.',
    'Turn on Open as Web App if shown, then tap Add.'
  ]:platform==='android'?[
    'Open this site in Chrome on your phone.',
    'Tap the three-dot menu and choose Add to Home screen or Install app.',
    'Choose Install and confirm. If already installed, open Swaan Jobs from your app list.'
  ]:[
    'Open this site in Chrome or Edge.',
    'Select the install icon in the address bar or the install option in the browser menu.',
    'If your browser does not offer installation, open the site on your phone in Chrome or Safari.'
  ];
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Install Swaan Jobs" disabled={busy} onPress={install}
      style={[s.row,{justifyContent:'center',minHeight:46,borderColor:'#ccc',borderWidth:1,paddingHorizontal:10}]}>
      <Image source={{uri:'/pwa/swaan-64.png'}} style={{width:30,height:30}}/>
      <Text style={{fontSize:15,fontWeight:'700'}}>{busy?'Opening install…':'Install Swaan Jobs'}</Text>
    </Pressable>
    {help&&<Modal transparent visible animationType="fade" onRequestClose={()=>setHelp(false)}>
      <View style={{flex:1,backgroundColor:'rgba(0,0,0,.5)',justifyContent:'center',alignItems:'center',padding:20}}>
        <View accessibilityViewIsModal style={[s.card,{width:'100%',maxWidth:390,padding:22,gap:18}]}>
          <Logo size={170}/>
          <Text accessibilityRole="header" style={s.title}>{'Install Swaan Jobs'}</Text>
          {steps.map((step,i)=><View key={step} style={[s.row,{alignItems:'flex-start'}]}>
            <Text style={{fontWeight:'700',lineHeight:21}}>{i+1}.</Text><Text style={{flex:1,fontSize:15,lineHeight:21}}>{step}</Text>
          </View>)}
          <Button primary label="Got it" onPress={()=>setHelp(false)}/>
        </View>
      </View>
    </Modal>}
  </>;
}

export function ShareApp(){
  const [hint,setHint]=useState('');
  const url='https://swaanjobs.cuboidsoft.in/';
  async function share(){
    try{
      const title='Swaan Jobs',text='Explore nearby jobs on an interactive map, build your professional profile and apply for work. Employers can post openings and connect with local talent on Swaan Jobs.';
      if(Platform.OS!=='web')await Share.share({title,message:text+' '+url});
      else if(navigator.share){
        await navigator.share({title,text,url});
      }else{await navigator.clipboard.writeText(title+'\n'+text+'\n'+url);setHint('Description and link copied');}
    }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setHint(url);}
  }
  return <View style={{gap:10}}><InstallApp/><Button label="Share Swaan Jobs" onPress={share}/>{!!hint&&<Text selectable style={s.muted}>{hint}</Text>}</View>;
}

function PreviewReply(){
  const [sent,setSent]=useState(false);
  return sent?<Text style={{backgroundColor:'#D5F542',padding:12,alignSelf:'flex-end'}}>Yes, what time works for you?</Text>:<Button primary label="Try a sample reply" onPress={()=>setSent(true)}/>;
}
const celebrationBits=Array.from({length:20},(_,i)=>({x:Math.cos(i*2.399)* (64+i%4*13),y:Math.sin(i*2.399)*(46+i%5*9),color:['#D5F542','#8CA900','#151515','#E7F3AC'][i%4],turn:i%2?100:-120}));
export function PremiumDetails({active=false,onExplore}:{active?:boolean;onExplore?:()=>void}={}){
  const [open,setOpen]=useState(true);
  const entrance=useRef(new Animated.Value(1)).current;
  const burst=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    let alive=true;let animation:Animated.CompositeAnimation|undefined;
    if(open)AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
      if(!alive||reduced)return;
      entrance.setValue(0);burst.setValue(0);
      animation=Animated.parallel([
        Animated.timing(entrance,{toValue:1,duration:420,easing:Easing.out(Easing.back(1.2)),useNativeDriver:true}),
        Animated.sequence([Animated.delay(140),Animated.timing(burst,{toValue:1,duration:1250,easing:Easing.out(Easing.cubic),useNativeDriver:true})])
      ]);
      animation.start();
    }).catch(()=>{});
    return ()=>{alive=false;animation?.stop();};
  },[open,entrance,burst]);
  function close(){setOpen(false);onExplore?.();}
  const gift='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="#151515" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 22h30v19H9zM6 15h36v7H6zM24 15v26M24 15C9 15 10 3 17 7c4 2 7 8 7 8Zm0 0C39 15 38 3 31 7c-4 2-7 8-7 8ZM5 5l3 3m35-3-3 3"/></svg>');
  return <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
    <View style={{flex:1,backgroundColor:'rgba(0,0,0,.55)',justifyContent:'center',alignItems:'center',padding:20}}>
      <Animated.View accessibilityViewIsModal style={[s.card,{width:'100%',maxWidth:420,padding:24,gap:12,alignItems:'center',transform:[{scale:entrance.interpolate({inputRange:[0,1],outputRange:[0.88,1]})}]}]}>
        <View style={{width:'100%',height:100,alignItems:'center',justifyContent:'center'}}>
          {celebrationBits.map((b,i)=><Animated.View pointerEvents="none" key={i} style={{position:'absolute',width:i%3===0?7:4,height:i%3===0?7:11,backgroundColor:b.color,opacity:burst.interpolate({inputRange:[0,.15,.72,1],outputRange:[0,1,1,0]}),transform:[{translateX:burst.interpolate({inputRange:[0,1],outputRange:[0,b.x]})},{translateY:burst.interpolate({inputRange:[0,1],outputRange:[0,b.y]})},{rotate:burst.interpolate({inputRange:[0,1],outputRange:['0deg',b.turn+'deg']})}]}}/>)}
          <Animated.View style={{backgroundColor:'#D5F542',width:72,height:72,alignItems:'center',justifyContent:'center',transform:[{scale:entrance.interpolate({inputRange:[0,1],outputRange:[0.65,1]})}]}}><Image source={{uri:gift}} style={{width:48,height:48}} contentFit="contain"/></Animated.View>
        </View>
        <Text accessibilityRole="header" style={[s.title,{textAlign:'center'}]}>Congratulations!</Text>
        <Text style={s.section}>Everything is FREE.</Text>
        <Text style={[s.muted,{textAlign:'center'}]}>No premium subscription needed. Explore all Swaan Jobs features for free.</Text>
        <Text style={{textAlign:'center',fontSize:14}}>अब सभी सुविधाएँ बिल्कुल मुफ्त हैं!</Text>
        <View style={{alignSelf:'stretch',marginTop:4}}><Button primary label="Just Explore Now" onPress={close}/></View>
      </Animated.View>
    </View>
  </Modal>;
}

export function FormStepper({step,steps}:{step:number;steps:readonly string[]}){return <View style={{gap:7}}><Text style={{fontSize:12,color:'#62675C',fontWeight:'600'}}>Step {step+1} of {steps.length} · {steps[step]}</Text><View style={{flexDirection:'row',gap:4}}>{steps.map((label,i)=><View key={label} style={{height:4,flex:1,backgroundColor:i<=step?'#D5F542':'#E4E6DF'}}/>)}</View></View>}
