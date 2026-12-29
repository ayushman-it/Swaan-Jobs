import {useState,useRef} from 'react';
import {View,Text,Pressable,PanResponder,useWindowDimensions,ScrollView,TextInput} from 'react-native';
import {usePathname,router} from 'expo-router';
import {api,useSession} from './session';
import {Logo,Button,s} from './ui';
export function AssistantWidget(){
 const {member}=useSession(),path=usePathname(),{width,height}=useWindowDimensions();
 const [open,setOpen]=useState(false),[large,setLarge]=useState(false),[offset,setOffset]=useState({x:0,y:0});
 const [input,setInput]=useState(''),[busy,setBusy]=useState(false),[messages,setMessages]=useState<{role:string;text:string}[]>([]);
 const lock=useRef(false),start=useRef(offset),scroll=useRef<ScrollView>(null);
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
 <View style={{backgroundColor:'#D5F542',padding:10,flexDirection:'row',alignItems:'center',gap:8}}><Logo size={55}/><View style={{flex:1}}><Text style={s.section}>Swaan AI</Text><Text style={{fontSize:11}}>Your work assistant</Text></View><Pressable accessibilityLabel="Resize chat" onPress={()=>setLarge(v=>!v)} style={{padding:8}}><Text style={{fontSize:20}}>{large?'−':'+'}</Text></Pressable><Pressable accessibilityLabel="Full screen chat" onPress={()=>router.push('/assistant')} style={{padding:8}}><Text style={{fontSize:18}}>↗</Text></Pressable><Pressable accessibilityLabel="Minimize chat" onPress={()=>setOpen(false)} style={{padding:8}}><Text style={{fontSize:22}}>×</Text></Pressable></View>
 <ScrollView ref={scroll} onContentSizeChange={()=>scroll.current?.scrollToEnd({animated:true})} contentContainerStyle={{padding:12,gap:8}}>
 {messages.length===0?<><Text style={s.section}>Namaste! How can I help?</Text><Text style={s.muted}>Jobs, local services, hiring and profiles.</Text>{['Find jobs','Find local professionals','Create my profile'].map(v=><Button key={v} label={v} onPress={()=>void send(v)}/>)}</>:messages.map((m,i)=><View key={i} style={{padding:10,backgroundColor:m.role==='user'?'#E9F5B5':'#F5F6F1'}}><Text style={{fontSize:11,fontWeight:'700'}}>{m.role==='user'?'You':'Swaan AI'}</Text><Text style={{fontSize:14,lineHeight:20}}>{m.text}</Text></View>)}{busy&&<Text style={s.muted}>Thinking…</Text>}</ScrollView>
 <View style={{padding:8,flexDirection:'row',alignItems:'center',gap:6,borderTopWidth:1,borderColor:'#ddd'}}><TextInput style={[s.input,{flex:1}]} value={input} onChangeText={setInput} maxLength={600} placeholder="Ask anything…" onSubmitEditing={()=>void send(input)}/><Button primary label={busy?'Wait':'Send'} onPress={()=>void send(input)}/></View>
 </View>:<View {...drag.panHandlers} style={{transform:[{translateX:Math.max(-width+80,offset.x)},{translateY:Math.max(-height+180,offset.y)}]}}><Pressable accessibilityLabel="Open Swaan AI" onPress={()=>setOpen(true)} style={{backgroundColor:'#D5F542',borderWidth:1,borderColor:'#151515',width:64,height:64,alignItems:'center',justifyContent:'center',elevation:8}}><Logo size={46}/><Text style={{fontSize:10,fontWeight:'700'}}>AI</Text></Pressable></View>}
 </View>;
}
