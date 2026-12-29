import {useState,useRef} from 'react';
import {View,Text,TextInput,ScrollView,KeyboardAvoidingView,Platform} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {Button,Logo,s} from '../swaan/ui';
import {api} from '../swaan/session';
export default function Assistant(){
 const [messages,setMessages]=useState<{role:string;text:string}[]>([]);
 const [input,setInput]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 async function send(value:string){
 const message=value.trim();if(!message||lock.current)return;
 lock.current=true;setBusy(true);setInput('');setMessages(old=>[...old,{role:'user',text:message}]);
 try{const res=await fetch(api+'?assistant=1',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Swaan-Preview':'1'},body:JSON.stringify({message})});const d=await res.json();setMessages(old=>[...old,{role:'assistant',text:res.ok?d.reply:d.error||'AI unavailable'}]);}catch{setMessages(old=>[...old,{role:'assistant',text:'Connection unavailable. Please retry.'}]);}finally{lock.current=false;setBusy(false);}
 }
 return <SafeAreaView style={s.fill}><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><View style={{padding:14,backgroundColor:'white',flexDirection:'row',alignItems:'center',gap:10}}><Logo size={90}/><View style={{flex:1}}><Text style={s.section}>Swaan AI</Text><Text style={s.muted}>Work & service assistant</Text></View><Button label="Close" onPress={()=>router.back()}/></View><ScrollView contentContainerStyle={{padding:14,gap:12}}><Text style={s.title}>Namaste! कैसे मदद करूँ?</Text><Text style={s.muted}>Ask about jobs, local services or your profile.</Text>{messages.length===0&&['How do I find jobs?','How do I find an electrician?','Help me create a profile','How does ID verification work?'].map(v=><Button key={v} label={v} onPress={()=>void send(v)}/>)}{messages.map((m,i)=><View key={i} style={[s.card,{backgroundColor:m.role==='user'?'#E9F5B5':'white'}]}><Text style={s.section}>{m.role==='user'?'You':'Swaan AI'}</Text><Text style={{fontSize:15,lineHeight:22}}>{m.text}</Text></View>)}{busy&&<Text style={s.muted}>Swaan AI is thinking…</Text>}</ScrollView><View style={{padding:12,gap:8,backgroundColor:'white'}}><View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><TextInput style={s.input} value={input} onChangeText={setInput} placeholder="Ask Swaan AI…" maxLength={600}/></View><Button primary label={busy?'Wait':'Send'} onPress={()=>void send(input)}/></View><Button label="New chat" onPress={()=>{if(!lock.current)setMessages([]);}}/></View></KeyboardAvoidingView></SafeAreaView>;
}
