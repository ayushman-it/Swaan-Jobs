import {type ComponentRef,useRef,useState} from 'react';
import {Image} from 'expo-image';
import {router} from 'expo-router';
import type {Company} from './Company';
import {Panel} from './Motion';
import {Linking,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {s,Button,PremiumDetails} from './ui';
import {useSession} from './session';

type Line={jobId?:number;vacancy?:string;body:string;mine:boolean;time?:string;intro?:Company};
export type RecruiterContact={hasPhone?:number;hasWhatsapp?:number;id:number;owner:string;kind:string;title:string;contactPhone:string;whatsapp:string;hrNote:string};
type Props={unlock?:()=>Promise<boolean>;prefill?:boolean;sender?:string;contacts?:RecruiterContact[];outreach?:boolean;company?:Company;name:string;lines:Line[];send?:(v:string)=>Promise<boolean>;
  canMessage?:boolean;busy?:boolean;error?:string;subtitle:string};
const ink='#151515';
function Contact({company,mine,press}:{company:Company;mine:boolean;press:(label:string)=>void}){
  return <View style={{gap:8,backgroundColor:mine?'#ECEEE6':'white',padding:11,width:'88%',maxWidth:320,
    alignSelf:mine?'flex-end':'flex-start',borderWidth:1,borderColor:'#E4E6DF',borderLeftColor:ink,borderLeftWidth:3}}>
    <Text style={{fontSize:10,fontWeight:'700',color:'#60635B',letterSpacing:0.8}}>AUTOMATED · COMPANY PROFILE</Text>
    <View style={[s.row,{gap:10}]}>
      {!!company.logo&&<Image source={{uri:company.logo}} style={{width:36,height:36}}/>}
      <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={1} style={{fontSize:14,fontWeight:'700',color:ink}}>{company.name}</Text>
        <Text numberOfLines={1} style={{fontSize:12,color:'#60635B'}}>{[company.industry,company.city].filter(Boolean).join(' · ')}</Text></View>
    </View>
    {!!company.about&&<Text numberOfLines={2} style={{fontSize:13,lineHeight:18,color:'#444'}}>{company.about}</Text>}
    {!mine&&<View style={{flexDirection:'row',borderTopWidth:1,borderColor:'#E4E6DF',marginTop:2}}>
      {['Call HR','Message HR','WhatsApp'].map((label,i)=><Pressable key={label} accessibilityRole="button" onPress={()=>press(label)}
        style={{flex:1,paddingTop:9,paddingBottom:3,borderLeftWidth:i?1:0,borderColor:'#E4E6DF'}}><Text style={{fontSize:12,fontWeight:'700',color:ink,textAlign:'center'}}>{label}</Text></Pressable>)}
    </View>}
  </View>;
}
function timestamp(value?:string){
  if(!value)return {date:'',time:''};
  const date=new Date(value);
  if(Number.isNaN(date.getTime()))return {date:'',time:value};
  return {date:date.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}),
    time:date.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',hour12:true})};
}
export function Conversation({unlock,prefill,sender,contacts=[],outreach=false,name,lines,send,busy,error,subtitle,company,canMessage=false}:Props){
  const [draft,write]=useState(()=>sender&&prefill&&(outreach||canMessage)?'Hi '+name.split(' ')[0]+', your profile caught our attention. We’re hiring for '+sender+'. Would you be interested in discussing this opportunity?':'');
  const [action,show]=useState('');
  const list=useRef<ComponentRef<typeof ScrollView>>(null);
  const input=useRef<ComponentRef<typeof TextInput>>(null);
  const {notify}=useSession();
  const dial=(url:string)=>{void Linking.openURL(url).catch(()=>notify({message:'Unable to open this contact on your device'}));};
  const contact=(label:string,jobId?:number)=>{

    const c=!jobId&&contacts.length===1?contacts[0]:contacts.find(item=>item.id===jobId);
    if(canMessage&&unlock&&label!=='Message HR'){
      const available=(c?[c]:contacts).some(item=>label==='WhatsApp'?item.hasWhatsapp:item.hasPhone);
      if(!available){notify({message:'This contact method is not available'});return;}
      show('Unlock contact');return;
    }
    if(canMessage&&label==='WhatsApp'){
      if(c?.whatsapp)dial('https://wa.me/'+c.whatsapp.slice(1)+'?text='+encodeURIComponent('Hello, I am interested in '+c.title+' on Swaan Jobs.'));
      else notify({message:'WhatsApp is not shared for this vacancy'});
      return;
    }
    if(canMessage&&label==='Call HR'&&jobId){
      if(c?.contactPhone)dial('tel:'+c.contactPhone);
      else notify({message:'HR phone is not shared for this vacancy'});
      return;
    }
    if(canMessage&&label==='Call HR'&&contacts.filter(c=>c.contactPhone).length===1){dial('tel:'+contacts.find(c=>c.contactPhone)!.contactPhone);return;}
    if(canMessage&&label==='Message HR'){input.current?.focus();return;}
    show(label);
  };
  async function submit(){
    if(busy)return;
    if((!canMessage&&!outreach)||!send){show('Send messages');return;}
    if(draft.trim()&&await send(draft.trim()))write('');
  }
  const firstIncoming=lines.findIndex(m=>!m.mine);
  const fallback=company&&!lines.some(l=>!l.mine&&l.intro);
  return <View style={[s.fill,{backgroundColor:'#F5F6F1'}]}>
    <View style={[s.row,{minHeight:56,paddingHorizontal:10,paddingVertical:8,backgroundColor:ink,gap:8}]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" style={{width:36,height:36,alignItems:'center',justifyContent:'center'}}
        onPress={()=>router.canGoBack()?router.back():router.replace({pathname:'/',params:{screen:'inbox-list'}})}>
        <View style={{width:11,height:11,borderColor:'white',borderLeftWidth:2,borderBottomWidth:2,transform:[{rotate:'45deg'}]}}/>
      </Pressable>
      {company?.logo?<Image source={{uri:company.logo}} style={{width:36,height:36}}/>:
        <View style={{backgroundColor:'#383838',width:36,height:36,alignItems:'center',justifyContent:'center'}}>
          <Text style={{color:'white',fontSize:15,fontWeight:'700'}}>{name[0]?.toUpperCase()}</Text></View>}
      <View style={{flex:1,minWidth:0,paddingLeft:2}}><Text numberOfLines={1} style={{fontSize:15,fontWeight:'700',color:'white'}}>{name}</Text>
        <Text numberOfLines={1} style={{fontSize:11,color:'#cfcfcf',marginTop:1}}>{subtitle}</Text></View>
    </View>
    {!!sender&&<View style={{paddingHorizontal:14,paddingVertical:8,backgroundColor:'#D5F542',gap:2}}><Text style={{fontSize:12,fontWeight:'700',color:ink}}>Sending as {sender}</Text><Text style={{fontSize:11,color:'#2f3512'}}>Only send messages about this vacancy.</Text></View>}
    <ScrollView ref={list} style={{flex:1}} contentContainerStyle={{paddingHorizontal:12,paddingVertical:12,gap:8}} onContentSizeChange={()=>list.current?.scrollToEnd({animated:false})}>
      {!lines.length&&<Text style={{alignSelf:'center',fontSize:12,color:'#60635B',backgroundColor:'#fff',borderWidth:1,borderColor:'#E4E6DF',paddingHorizontal:12,paddingVertical:8}}>
        {outreach?'Send a free company introduction':canMessage?'Start a conversation':'Direct messaging requires Premium'}</Text>}
      {lines.map((m,i)=>{
        const {date,time}=timestamp(m.time);
        const card=m.intro||(fallback&&firstIncoming===i?company:undefined);
        return <View key={i} style={{gap:6}}>
          {!!date&&date!==timestamp(lines[i-1]?.time).date&&<Text style={{alignSelf:'center',fontSize:11,fontWeight:'600',backgroundColor:'white',borderWidth:1,borderColor:'#E4E6DF',color:'#60635B',paddingHorizontal:10,paddingVertical:4,marginVertical:4}}>{date}</Text>}
          <View style={{alignSelf:m.mine?'flex-end':'flex-start',maxWidth:'80%',backgroundColor:m.mine?'#D5F542':'white',borderWidth:1,borderColor:m.mine?'#C6E634':'#E4E6DF',paddingHorizontal:12,paddingVertical:8,gap:3}}>
            {!!m.vacancy&&<Text style={{fontSize:12,fontWeight:'700',color:ink}}>{m.intro?.name} · {m.vacancy}</Text>}
            <Text selectable style={{fontSize:14,lineHeight:20,color:ink}}>{m.body}</Text>
            {!!time&&<Text style={{color:m.mine?'#49511F':'#737373',fontSize:10,textAlign:'right',marginTop:1}}>{time}</Text>}
          </View>
          {!!card&&<Contact company={card} mine={m.mine} press={label=>contact(label,m.jobId)}/>}
        </View>;
      })}
      {contacts.filter(c=>c.hrNote||!lines.some(l=>l.jobId===c.id)).map(c=><View key={c.id} style={[s.card,{padding:12,gap:8}]}><Text style={{fontSize:14,fontWeight:'700'}}>{c.title}</Text>{!!c.hrNote&&<Text style={{fontSize:13,lineHeight:19}}>{c.hrNote}</Text>}{!lines.some(l=>l.jobId===c.id)&&<View style={[s.row,{flexWrap:'wrap',gap:6}]}>{['Call HR','Message HR','WhatsApp'].map(label=><Button key={label} label={label} onPress={()=>contact(label,c.id)}/>)}</View>}</View>)}
    </ScrollView>
    {!!error&&<Text accessibilityRole="alert" style={{paddingHorizontal:12,paddingVertical:6,fontSize:12,color:'#A32424',fontWeight:'600'}}>{error}</Text>}
    {!!unlock&&!outreach&&<Text style={{fontSize:11,color:'#60635B',paddingHorizontal:12,paddingVertical:4}}>First message or call uses 1 monthly contact unlock. Repeat contact this month is included.</Text>}
    <View style={[s.row,{paddingHorizontal:10,paddingTop:8,paddingBottom:12,backgroundColor:'white',borderTopWidth:1,borderColor:'#E4E6DF',gap:8,alignItems:'flex-end'}]}>
      <TextInput ref={input} style={[s.input,{flex:1,minWidth:0,minHeight:42,backgroundColor:'#F5F6F1',fontSize:15,borderWidth:1,borderColor:'#E4E6DF',paddingHorizontal:12,paddingVertical:8,...(sender?{height:76}:{})}]} editable={!busy} maxLength={2000}
        multiline={!!sender} accessibilityLabel="Message" placeholder="Write a message" placeholderTextColor="#666" value={draft} onChangeText={write} onSubmitEditing={sender?undefined:submit}/>
      <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={busy} onPress={submit}
        style={{height:42,minWidth:64,paddingHorizontal:12,alignItems:'center',justifyContent:'center',backgroundColor:'#D5F542',borderWidth:1,borderColor:'#C6E634'}}>
        <Text style={{color:'#151515',fontSize:13,fontWeight:'700'}}>{busy?'…':'Send ➤'}</Text></Pressable>
    </View>
    <Panel open={!!action} close={()=>show('')}>
      <ScrollView contentContainerStyle={{padding:20,gap:16}}>
        <View style={s.row}><Text style={{flex:1,fontSize:12,letterSpacing:2,fontWeight:'700'}}>SWAAN PREMIUM</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={()=>show('')} hitSlop={10}><Text style={{fontSize:24}}>×</Text></Pressable>
        </View>
        <Text style={s.title}>{action==='Call HR'?'Call the hiring team':'Message '+name}</Text>
        {action==='Unlock contact'&&unlock?<Button primary label="Use 1 contact unlock" onPress={async()=>{if(await unlock())show('');}}/>:canMessage?<View style={{gap:10}}>{contacts.some(c=>c.contactPhone)?contacts.filter(c=>c.contactPhone).map(c=><Button key={c.id} label={'Call · '+c.title} onPress={()=>dial('tel:'+c.contactPhone)}/>):<Text>No phone number shared. Message the hiring team here.</Text>}</View>:<PremiumDetails/>}
        <Button primary label="Back to chat" onPress={()=>show('')}/>
      </ScrollView>
    </Panel>
  </View>;
}
export function DemoConversation({second=false}:{second?:boolean}){
  const {demo}=useSession();
  if(second)return <Conversation name="Daily Crumb" subtitle="Hiring team · Demo conversation"
    company={{name:'Daily Crumb',industry:'Café',city:'Hyderabad',about:'We serve fresh bread and breakfast in Abids.'}}
    lines={[{body:'Hi! Are you available for a morning shift at our Abids café?',mine:false},
      ...Object.values(demo.forms['demo-cafe']||{}).map(body=>({body,mine:true}))]}/>;
  return <Conversation name="Meera" subtitle="Hiring team · Demo conversation" lines={[
    {body:'Hi Alex, are you available for an interview this week?',mine:false,time:'10:24 AM'},
    ...demo.messages.map(body=>({body,mine:true}))]}/>;
}

