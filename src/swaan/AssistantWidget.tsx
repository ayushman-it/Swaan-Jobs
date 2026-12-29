import {useState,useRef,useEffect,type ComponentRef} from 'react';
import {View,Text,Pressable,PanResponder,useWindowDimensions,ScrollView,TextInput,Animated,AccessibilityInfo} from 'react-native';
import {Image} from 'expo-image';
import {usePathname,router} from 'expo-router';
import {api,useSession} from './session';
import {Logo,s} from './ui';
const paths={expand:'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5',shrink:'M3 8h5V3 M16 3v5h5 M21 16h-5v5 M8 21v-5H3',external:'M13 3h8v8 M21 3l-12 12 M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5',minus:'M5 12h14',send:'M22 2L9 15 M22 2l-7 20-6-7-7-6z',chat:'M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4z',briefcase:'M3 7h18v14H3z M8 7V3h8v4 M3 12h18',people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8',profile:'M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5'};
function Glyph({name,size=20}:{name:keyof typeof paths;size?:number}){return <Image source={{uri:'data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>')}} style={{width:size,height:size}} contentFit="contain"/>;}
export function AssistantWidget(){
 const {member}=useSession(),path=usePathname(),{width,height}=useWindowDimensions();
 const pulse=useRef(new Animated.Value(0)).current;
 useEffect(()=>{let animation:Animated.CompositeAnimation|undefined;let active=true;
 AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(!active||reduced||!member||path==='/assistant')return;animation=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:1400,useNativeDriver:true}),Animated.timing(pulse,{toValue:0,duration:1400,useNativeDriver:true})]));animation.start();}).catch(()=>{});
 return ()=>{active=false;animation?.stop();pulse.setValue(0);};},[member,path,pulse]);
 const [open,setOpen]=useState(false),[large,setLarge]=useState(false),[offset,setOffset]=useState({x:0,y:0});
 const [input,setInput]=useState(''),[busy,setBusy]=useState(false),[messages,setMessages]=useState<{role:string;text:string}[]>([]);
 const lock=useRef(false),start=useRef(offset),scroll=useRef<ComponentRef<typeof ScrollView>>(null);
 const drag=PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)+Math.abs(g.dy)>8,onPanResponderGrant:()=>{start.current=offset;},onPanResponderMove:(_,g)=>setOffset({x:Math.max(-width+80,Math.min(0,start.current.x+g.dx)),y:Math.max(-height+180,Math.min(0,start.current.y+g.dy))})});
 async function send(value:string){
 const message=value.trim();if(!message||lock.current)return;
 lock.current=true;setBusy(true);setInput('');setMessages(old=>[...old,{role:'user',text:message}]);
 try{const r=await fetch(api+'?assistant=1',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Swaan-Preview':'1'},body:JSON.stringify({message})});const d=await r.json();setMessages(old=>[...old,{role:'assistant',text:r.ok?d.reply:d.error||'AI unavailable'}]);}catch{setMessages(old=>[...old,{role:'assistant',text:'Connection unavailable. Try again.'}]);}finally{lock.current=false;setBusy(false);}
 }
 if(!member||path==='/assistant')return null;
 const panelWidth=Math.min(width-24,large?520:350),panelHeight=Math.min(height-140,large?650:400);
 return <View pointerEvents="box-none" style={{position:'absolute',right:12,bottom:90,zIndex:100,elevation:12}}>
 {open?<View style={{width:panelWidth,height:panelHeight,backgroundColor:'white',borderWidth:1,borderColor:'#151515',elevation:12}}>
 <View style={{backgroundColor:'#D5F542',padding:10,flexDirection:'row',alignItems:'center',gap:8}}><Logo size={55}/><View style={{flex:1}}><Text style={s.section}>Vayu</Text><Text style={{fontSize:11}}>AI assistant by Swaan</Text></View><Pressable accessibilityLabel="Resize chat" onPress={()=>setLarge(v=>!v)} style={{padding:8}}><Glyph name={large?'shrink':'expand'}/></Pressable><Pressable accessibilityLabel="Full screen chat" onPress={()=>router.push('/assistant')} style={{padding:8}}><Glyph name="external"/></Pressable><Pressable accessibilityLabel="Minimize chat" onPress={()=>setOpen(false)} style={{padding:8}}><Glyph name="minus"/></Pressable></View>
 <ScrollView ref={scroll} onContentSizeChange={()=>scroll.current?.scrollToEnd({animated:true})} contentContainerStyle={{padding:12,gap:8}}>
 {messages.length===0?<><Text style={s.section}>Namaste! How can I help?</Text><Text style={s.muted}>Jobs, local services, hiring and profiles.</Text>{(['Find jobs','Find local professionals','Create my profile'] as const).map((v,i)=><Pressable key={v} onPress={()=>void send(v)} style={{minHeight:40,borderWidth:1,borderColor:'#ddd',padding:9,flexDirection:'row',alignItems:'center',gap:9}}><Glyph name={(['briefcase','people','profile'] as const)[i]}/><Text style={{fontWeight:'600',fontSize:13,flex:1}}>{v}</Text><Glyph name="external" size={14}/></Pressable>)}</>:messages.map((m,i)=><View key={i} style={{padding:10,backgroundColor:m.role==='user'?'#E9F5B5':'#F5F6F1'}}><Text style={{fontSize:11,fontWeight:'700'}}>{m.role==='user'?'You':'Vayu'}</Text><Text style={{fontSize:14,lineHeight:20}}>{m.text}</Text></View>)}{busy&&<Text style={s.muted}>Thinking…</Text>}</ScrollView>
 <View style={{padding:8,flexDirection:'row',alignItems:'center',gap:6,borderTopWidth:1,borderColor:'#ddd'}}><TextInput style={[s.input,{flex:1}]} value={input} onChangeText={setInput} maxLength={600} placeholder="Ask anything…" onSubmitEditing={()=>void send(input)}/><Pressable accessibilityLabel="Send message" disabled={busy||!input.trim()} onPress={()=>void send(input)} style={{width:46,height:46,backgroundColor:'#D5F542',alignItems:'center',justifyContent:'center',opacity:busy||!input.trim()?0.5:1}}><Glyph name="send"/></Pressable></View>
 </View>:<View {...drag.panHandlers} style={{transform:[{translateX:Math.max(-width+80,offset.x)},{translateY:Math.max(-height+180,offset.y)}]}}><Animated.View pointerEvents="none" style={{position:'absolute',right:-4,top:-4,width:72,height:72,borderWidth:2,borderColor:'#D5F542',borderRadius:36,opacity:pulse.interpolate({inputRange:[0,1],outputRange:[0.65,0.05]}),transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.22]})}]}}/><Pressable accessibilityLabel="Open Vayu" onPress={()=>router.push('/assistant')} style={{backgroundColor:'#D5F542',borderWidth:1,borderColor:'#151515',width:64,height:64,borderRadius:32,alignItems:'center',justifyContent:'center',elevation:8}}><Logo size={46}/><View style={{flexDirection:'row',alignItems:'center',gap:3}}><Glyph name="chat" size={12}/><Text style={{fontSize:10,fontWeight:'700'}}>VAYU</Text></View></Pressable></View>}
 </View>;
}
