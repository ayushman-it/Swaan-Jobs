import {Portrait} from './Identity';
import {useState,type ReactNode} from 'react';
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {Image} from 'expo-image';
import {EmptyState} from './EmptyState';
import {Panel} from './Motion';
import {s,type Go} from './ui';

function Action({label,press,danger=false}:{label:string;press:()=>void;danger?:boolean}){
  return <Pressable accessibilityRole="button" onPress={press}
    style={({pressed})=>({paddingVertical:15,borderTopWidth:1,borderColor:'#E4E6DF',backgroundColor:pressed?'#eee':'white'})}>
    <Text style={{fontSize:16,fontWeight:'600',color:danger?'#aa2323':'#151515'}}>{label}</Text>
  </Pressable>;
}

function Heading({title,options,value,change,children}:{title:string;options:string[];value:string;change:(v:string)=>void;children?:ReactNode}){
  const [open,set]=useState(false);
  return <View style={{paddingHorizontal:16,paddingTop:14,paddingBottom:8,backgroundColor:'white',borderBottomWidth:1,borderColor:'#E4E6DF'}}>
    <View style={[s.row,{minHeight:36}]}>
      <Text accessibilityRole="header" style={[s.title,{flex:1,fontSize:20}]}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={'Filter '+title+' · '+value} onPress={()=>set(true)}
        style={[s.row,{minHeight:36,paddingHorizontal:10,gap:6,borderWidth:1,borderColor:'#E4E6DF',backgroundColor:value===options[0]?'#F5F6F1':'#D5F542'}]}>
        <View style={{alignItems:'center',gap:2.5}}>{[14,10,6].map(width=><View key={width} style={{width,height:1.8,backgroundColor:'#151515'}}/>)}</View>
        <Text style={{fontSize:12,fontWeight:'700',color:'#151515'}}>{value===options[0]?'Filter':value}</Text>
      </Pressable>
    </View>
    {children}
    <Panel open={open} close={()=>set(false)}>
      <ScrollView contentContainerStyle={{padding:20}}>
        <Text style={[s.section,{paddingBottom:16}]}>Filter {title.toLowerCase()}</Text>
        {options.map(o=><Action key={o} label={o+(o===value?'   ✓':'')} press={()=>{change(o);set(false);}}/>)}
        <Action label="Cancel" press={()=>set(false)}/>
      </ScrollView>
    </Panel>
  </View>;
}
export function localTime(raw:string){
  const date=new Date(raw.replace(' ','T')+'Z');
  if(!Number.isFinite(+date))return raw;
  const time=date.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'});
  return date.toDateString()===new Date().toDateString()?time:date.toLocaleDateString('en-IN',{day:'numeric',month:'short'})+' · '+time;
}

const localNotices:Record<string,string>={"local-booking-requested":"New service booking request.","local-booking-accepted":"Your service booking was accepted.","local-booking-rejected":"Your service booking was declined.","local-booking-work_done":"Your provider marked work done. Please confirm completion.","local-booking-completed":"Your customer confirmed service completion.","local-booking-cancelled":"A service booking was cancelled.","local-review":"You received a new customer review.","local-id-approved":"Your Swaan Local ID verification was approved.","local-id-rejected":"Your Swaan Local ID verification was rejected. Please review your profile."};
type Notice={id:number;actor:string;action:string;job:number;seen:number;created:string;profileId?:number;route?:string};
export function Notifications({events,name,jobTitle,open,read,go,status}:{events:Notice[];name:(id:string)=>string;jobTitle:(id:number)=>string|undefined;open:(e:Notice)=>void;read:()=>void;go:Go;status?:ReactNode}){
  const [filter,set]=useState('All');
  const category=(e:Notice)=>e.action.startsWith('times-')?'Swaan Times':e.action.startsWith('local-booking-')?'Bookings':e.action==='local-review'?'Reviews':e.action.startsWith('local-id-')?'Verification':(e.action==='job-match'||e.action==='candidate-match')?'Job matches':e.action==='message'?'Messages':e.action==='follow'?'Followers':'Applications';
  const visible=events.filter(e=>filter==='All'||(filter==='Unread'?!e.seen:category(e)===filter));
  const count=events.filter(e=>!e.seen).length;
  return <View style={s.fill}>
    <Heading title="Notifications" value={filter} change={set} options={['All','Unread','Job matches','Applications','Messages','Followers','Swaan Times','Bookings','Reviews','Verification']}>
      {!!events.length&&<View style={[s.row,{paddingTop:4}]}>
        <Text style={[s.muted,{flex:1,fontSize:12}]}>{count?count+' unread':'All caught up'}</Text>
        {!!count&&<Pressable accessibilityRole="button" onPress={read} style={{paddingVertical:4}}><Text style={{fontSize:12,fontWeight:'700',color:'#151515'}}>Mark all as read</Text></Pressable>}
      </View>}
    </Heading>
    <ScrollView contentContainerStyle={{paddingBottom:24,flexGrow:1}}>
      {!!status&&<View style={{paddingHorizontal:16,paddingTop:10}}>{status}</View>}
      {!visible.length&&<View style={{flex:1,justifyContent:'center',paddingHorizontal:16}}><EmptyState kind="alerts"
        title={filter==='All'?'No notifications yet':filter==='Unread'?'No unread notifications':'No notifications here'}
        detail={filter==='All'?'New followers, messages and application updates will appear here.':'Try another filter to see more updates.'}
        label={filter==='All'?'Explore jobs':'Show all'} action={()=>filter==='All'?go('search'):set('All')}/></View>}
      {visible.map(e=>{
        const timesMessages:Record<string,string>={'times-post':'published a new post','times-like':'liked your post','times-comment':'commented on your post','times-share':'shared your post','times-subscribe':'subscribed to your posts','times-follow':'followed you on Swaan Times'};
        const text=timesMessages[e.action]||localNotices[e.action]|| (e.action==='candidate-match'
          ?'— Matching candidate nearby! An available candidate matches your job requirements.'
          :e.action==='job-match'
            ?(e.route?'— New opportunity near you! A nearby recruiter is looking for someone with your skills.':'has a job matching your skills · '+(jobTitle(e.job)||'Job no longer available'))
            :e.action==='message'?'sent you a message':e.action==='follow'?'followed you':e.action==='applied'?'applied for '+(jobTitle(e.job)||'your job'):'updated your application for '+(jobTitle(e.job)||'a job')+' · '+e.action);
        return <Pressable key={e.id} accessibilityRole="button" onPress={()=>open(e)}
          style={({pressed})=>[s.row,{backgroundColor:pressed?'#EFF1E9':e.seen?'#fff':'#F8FCE8',paddingHorizontal:16,paddingVertical:12,gap:12,alignItems:'flex-start',borderBottomWidth:1,borderColor:'#E4E6DF'}]}>
          <Portrait name={e.action.startsWith('local-id-')?'Swaan Local':name(e.actor)} value="initials" size={38}/>
          <View style={{flex:1,minWidth:0,gap:3}}>
            <Text style={{fontSize:14,lineHeight:19,color:'#151515',fontWeight:e.seen?'400':'600'}}>{localNotices[e.action]?text:name(e.actor)+' '+text}</Text>
            <Text style={{fontSize:11,color:'#63665E'}}>{category(e)} · {localTime(e.created)}</Text>
          </View>
          {!e.seen&&<View style={{paddingTop:6}}><Dot/></View>}
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
function Dot(){return <View accessibilityLabel="Unread" style={{width:8,height:8,backgroundColor:'#D5F542',borderWidth:1,borderColor:'#819530'}}/>}
function ChatAvatar({item}:{item:Thread}){
  return item.logo?<Image source={{uri:item.logo}} contentFit="contain" style={{width:44,height:44}}/>:<Portrait size={44} name={item.name} value={item.avatar||'initials'}/>;
}

type Thread={avatar?:string;peer:string;id:number;name:string;body:string;time:string;logo?:string;folder:string;unread:boolean};
export function Threads({viewProfile,mutual=[],rows,go,open,move,status,demo=false}:{viewProfile?:(id:string)=>void;mutual?:{id:string;name:string;avatar?:string}[];rows:Thread[];go:Go;open:(peer:string)=>void;move:(row:Thread,folder:string)=>void;status?:ReactNode;demo?:boolean}){
  const [filter,set]=useState('Inbox');
  const [query,search]=useState('');
  const [row,select]=useState<Thread>();
  const [confirm,ask]=useState('');
  const close=()=>{select(undefined);ask('');};
  const visible=rows.filter(r=>(filter==='Unread'?r.unread&&r.folder==='Inbox':r.folder===filter)&&
    (r.name+' '+r.body).toLowerCase().includes(query.trim().toLowerCase()));
  const connections=filter==='Inbox'?mutual.filter(p=>p.name.toLowerCase().includes(query.trim().toLowerCase())):[];
  const reset=filter!=='Inbox'||!!query;
  const apply=(folder:string)=>{if(row)move(row,folder);close();};
  const showChat=(item:Thread)=>{close();open(item.peer)};
  const renderRow=(item:Thread)=>{
    const fresh=!item.id;
    return <View key={item.peer} style={[s.row,{backgroundColor:item.unread?'#F8FCE8':'#fff',gap:0,borderBottomWidth:1,borderColor:'#E4E6DF'}]}>
      <Pressable nativeID="chat-list-item" accessibilityRole="button" accessibilityLabel={(fresh?'Message ':'Open chat with ')+item.name}
        accessibilityHint="Hold for options" delayLongPress={400} onPress={()=>open(item.peer)} onLongPress={()=>select(item)}
        style={({pressed})=>[s.row,{flex:1,minWidth:0,gap:12,paddingLeft:16,paddingRight:4,paddingVertical:12,userSelect:'none',backgroundColor:pressed?'#EFF1E9':'transparent'}]}>
        <ChatAvatar item={item}/>
        <View style={{flex:1,minWidth:0,gap:3}}>
          <View style={[s.row,{gap:8}]}>
            <Text selectable={false} numberOfLines={1} style={{flex:1,fontSize:14,fontWeight:'700',color:'#151515'}}>{item.name}</Text>
            {!!item.time&&<Text selectable={false} style={{fontSize:11,color:'#737373'}}>{item.time}</Text>}
          </View>
          <View style={[s.row,{gap:8}]}>
            <Text selectable={false} numberOfLines={1} style={{flex:1,fontSize:13,color:item.unread?'#151515':'#63665E',fontWeight:item.unread?'600':'400'}}>{fresh?'Start a conversation':item.body}</Text>
            {item.unread&&<Dot/>}
          </View>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'Chat actions for '+item.name} onLongPress={()=>select(item)} onPress={()=>select(item)}
        style={{width:36,minHeight:48,justifyContent:'center',alignItems:'center'}}><Text selectable={false} style={{fontSize:18,fontWeight:'600',color:'#555'}}>⋯</Text></Pressable>
    </View>
  };
  return <View style={s.fill}>
    <Heading title="Inbox" value={filter} change={set} options={['Inbox','Unread','Archived','Spam']}>
      <View style={[s.row,{marginTop:10,marginBottom:2,gap:8}]}>
        <View style={[s.row,{flex:1,minWidth:0,backgroundColor:'#F5F6F1',borderWidth:1,borderColor:'#E4E6DF',paddingHorizontal:10,height:42}]}>
          <TextInput style={{flex:1,minWidth:0,fontSize:14,height:40,color:'#151515'}} value={query} onChangeText={search} placeholder="Search messages" placeholderTextColor="#666" accessibilityLabel="Search messages" returnKeyType="search"/>
          {!!query&&<Pressable accessibilityLabel="Clear search" accessibilityRole="button" onPress={()=>search('')} hitSlop={10}><Text style={{fontSize:18}}>×</Text></Pressable>}
        </View>
        {!demo&&<Pressable accessibilityRole="button" accessibilityLabel="New message" onPress={()=>go('connections')} style={{backgroundColor:'#D5F542',borderRadius:10,height:42,justifyContent:'center',paddingHorizontal:12}}><Text style={{fontSize:13,fontWeight:'700',color:'#151515'}}>＋ New</Text></Pressable>}
      </View>
    </Heading>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingBottom:100,flexGrow:1}}>
      {!!status&&<View style={{paddingHorizontal:16,paddingTop:10}}>{status}</View>}
      {!!visible.length&&<Text style={{fontSize:11,fontWeight:'700',letterSpacing:0.8,color:'#63665E',paddingHorizontal:16,paddingTop:14,paddingBottom:6,textTransform:'uppercase'}}>{filter==='Inbox'?'Recent chats':filter}</Text>}
      {visible.map(renderRow)}
      {!!connections.length&&<>
        <Text style={{fontSize:11,fontWeight:'700',letterSpacing:0.8,color:'#63665E',paddingHorizontal:16,paddingTop:16,paddingBottom:6,textTransform:'uppercase'}}>Mutual connections</Text>
        {connections.map(p=>renderRow({id:0,peer:p.id,name:p.name,avatar:p.avatar,body:'',time:'',unread:false,folder:'Inbox'}))}
      </>}
      {!connections.length&&!visible.length&&<View style={{flex:1,justifyContent:'center',paddingHorizontal:16}}><EmptyState kind="inbox"
        title={query?'No matching messages':filter==='Inbox'?'No messages yet':filter==='Spam'?'No spam messages':'No '+filter.toLowerCase()+' messages'}
        detail={reset?'Try another search or filter.':'Conversations with companies and members will appear here.'}
        label={reset?'Show inbox':demo?'Explore jobs':'Find people'} action={()=>{if(reset){set('Inbox');search('');}else go(demo?'search':'connections');}}/></View>}
    </ScrollView>
    <Panel open={!!row} close={close}>
      {row&&<ScrollView contentContainerStyle={{padding:20,paddingBottom:34}}>
        <View style={[s.row,{paddingBottom:16,gap:12}]}><ChatAvatar item={row}/><View style={{flex:1,gap:4}}><Text style={s.section}>{row.name}</Text><Text style={s.muted}>{row.id?'Conversation options':'Mutual connection'}</Text></View></View>
        {confirm?<><Text style={[s.muted,{paddingBottom:16}]}>{confirm==='Delete'?'Delete this chat for you? The other person keeps their copy.':demo?'Move this sample chat to Spam? No report will be sent.':'Report this conversation and move it to Spam?'}</Text>
          <Action danger label={confirm==='Delete'?'Delete for me':demo?'Move to Spam':'Report and move to Spam'} press={()=>apply(confirm)}/></>:
        <>
          <Action label={row.id?'Open chat':'Send message'} press={()=>showChat(row)}/>
          {viewProfile&&!row.logo&&<Action label="View profile" press={()=>{close();viewProfile(row.peer)}}/>}
          {!!row.id&&<>
            <Action label={row.folder==='Inbox'?'Archive':'Move to inbox'} press={()=>apply(row.folder==='Inbox'?'Archived':'Inbox')}/>
            {row.folder!=='Spam'&&<Action label="Report as spam" press={()=>ask('Spam')}/>}
            <Action label="Delete chat" danger press={()=>ask('Delete')}/>
          </>}
        </>}
        <Action label="Cancel" press={close}/>
      </ScrollView>}
    </Panel>
  </View>;
}
