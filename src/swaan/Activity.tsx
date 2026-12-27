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
  return <View style={{paddingHorizontal:18,paddingTop:10}}>
    <View style={s.row}>
      <Text accessibilityRole="header" style={[s.title,{flex:1}]}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={'Filter '+title+' · '+value} onPress={()=>set(true)}
        style={[s.row,{minHeight:44,gap:7}]}>
        <View style={{alignItems:'center',gap:3}}>{[18,12,6].map(width=><View key={width} style={{width,height:2,backgroundColor:'#151515'}}/>)}</View>
        <Text style={{fontWeight:'600'}}>{value===options[0]?'Filter':value}</Text>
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

type Notice={id:number;actor:string;action:string;job:number;seen:number;created:string;profileId?:number;route?:string};
export function Notifications({events,name,jobTitle,open,read,go,status}:{events:Notice[];name:(id:string)=>string;jobTitle:(id:number)=>string|undefined;open:(e:Notice)=>void;read:()=>void;go:Go;status?:ReactNode}){
  const [filter,set]=useState('All');
  const category=(e:Notice)=>(e.action==='job-match'||e.action==='candidate-match')?'Job matches':e.action==='message'?'Messages':e.action==='follow'?'Followers':'Applications';
  const visible=events.filter(e=>filter==='All'||(filter==='Unread'?!e.seen:category(e)===filter));
  const count=events.filter(e=>!e.seen).length;
  return <View style={s.fill}>
    <Heading title="Notifications" value={filter} change={set} options={['All','Unread','Job matches','Applications','Messages','Followers']}>
      {!!events.length&&<View style={s.row}>
        <Text style={[s.muted,{flex:1}]}>{count?count+' unread':'All caught up'}</Text>
        {!!count&&<Pressable accessibilityRole="button" onPress={read} style={{paddingVertical:12}}><Text style={{fontWeight:'600'}}>Mark all as read</Text></Pressable>}
      </View>}
    </Heading>
    <ScrollView contentContainerStyle={{paddingHorizontal:18,paddingBottom:24,flexGrow:1}}>
      {status}
      {!visible.length&&<View style={{flex:1,justifyContent:'center'}}><EmptyState kind="alerts"
        title={filter==='All'?'No notifications yet':filter==='Unread'?'No unread notifications':'No notifications here'}
        detail={filter==='All'?'New followers, messages and application updates will appear here.':'Try another filter to see more updates.'}
        label={filter==='All'?'Explore jobs':'Show all'} action={()=>filter==='All'?go('search'):set('All')}/></View>}
      {visible.map(e=>{
        const text=e.action==='candidate-match'
          ?'— Matching candidate nearby! An available candidate matches your job requirements.'
          :e.action==='job-match'
            ?(e.route?'— New opportunity near you! A nearby recruiter is looking for someone with your skills.':'has a job matching your skills · '+(jobTitle(e.job)||'Job no longer available'))
            :e.action==='message'?'sent you a message':e.action==='follow'?'followed you':e.action==='applied'?'applied for '+(jobTitle(e.job)||'your job'):'updated your application for '+(jobTitle(e.job)||'a job')+' · '+e.action;
        return <Pressable key={e.id} accessibilityRole="button" onPress={()=>open(e)}
          style={({pressed})=>[s.row,{backgroundColor:pressed?'#eee':'#fff',paddingVertical:16,borderBottomWidth:1,borderColor:'#E4E6DF'}]}>
          <Portrait name={name(e.actor)} value="initials" size={42}/>
          <View style={{flex:1,gap:5}}>
            <Text style={{fontSize:15,lineHeight:21,fontWeight:e.seen?'400':'600'}}>{name(e.actor)} {text}</Text>
            <Text style={s.muted}>{category(e)} · {localTime(e.created)}</Text>
          </View>
          {!e.seen&&<Dot/>}
        </Pressable>;
      })}
    </ScrollView>
  </View>;
}
function Dot(){return <View accessibilityLabel="Unread" style={{width:8,height:8,backgroundColor:'#D5F542',borderWidth:1,borderColor:'#819530'}}/>}
function ChatAvatar({item}:{item:Thread}){
  return item.logo?<Image source={{uri:item.logo}} contentFit="contain" style={{width:46,height:46}}/>:<Portrait size={46} name={item.name} value={item.avatar||'initials'}/>;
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
    return <View key={item.peer} style={[s.row,{backgroundColor:'#fff',gap:0,borderBottomWidth:1,borderColor:'#E4E6DF'}]}>
      <Pressable nativeID="chat-list-item" accessibilityRole="button" accessibilityLabel={(fresh?'Message ':'Open chat with ')+item.name}
        accessibilityHint="Hold for options" delayLongPress={400} onPress={()=>open(item.peer)} onLongPress={()=>select(item)}
        style={({pressed})=>[s.row,{flex:1,minWidth:0,gap:12,paddingLeft:12,paddingVertical:14,userSelect:'none',backgroundColor:pressed?'#EFF1E9':'white'}]}>
        <ChatAvatar item={item}/>
        <View style={{flex:1,minWidth:0,gap:5}}>
          <View style={[s.row,{gap:6}]}>
            <Text selectable={false} numberOfLines={1} style={{flex:1,fontSize:15,fontWeight:'700'}}>{item.name}</Text>
            {item.unread&&<Dot/>}
          </View>
          <Text selectable={false} numberOfLines={1} style={{fontSize:13,color:item.unread?'#151515':'#63665E',fontWeight:item.unread?'600':'400'}}>{fresh?'Start a conversation':item.body}</Text>
          {!!item.time&&<Text selectable={false} style={{fontSize:11,color:'#737373'}}>{item.time}</Text>}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={'Chat actions for '+item.name} onLongPress={()=>select(item)} onPress={()=>select(item)}
        style={{width:44,minHeight:52,justifyContent:'center',alignItems:'center'}}><Text selectable={false} style={{fontSize:20,fontWeight:'600'}}>⋯</Text></Pressable>
    </View>
  };
  return <View style={s.fill}>
    <Heading title="Inbox" value={filter} change={set} options={['Inbox','Unread','Archived','Spam']}>
      <View style={[s.row,{marginVertical:10,gap:8}]}>
        <View style={[s.row,{flex:1,minWidth:0,backgroundColor:'white',paddingHorizontal:12,minHeight:46}]}>
          <TextInput style={{flex:1,minWidth:0,fontSize:16,height:46,color:'#151515'}} value={query} onChangeText={search} placeholder="Search messages" accessibilityLabel="Search messages" returnKeyType="search"/>
          {!!query&&<Pressable accessibilityLabel="Clear search" accessibilityRole="button" onPress={()=>search('')} hitSlop={10}><Text style={{fontSize:20}}>×</Text></Pressable>}
        </View>
        {!demo&&<Pressable accessibilityRole="button" accessibilityLabel="New message" onPress={()=>go('connections')} style={{backgroundColor:'#D5F542',height:46,justifyContent:'center',paddingHorizontal:14}}><Text style={{fontSize:14,fontWeight:'700'}}>＋ New</Text></Pressable>}
      </View>
    </Heading>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingHorizontal:18,paddingBottom:105,flexGrow:1}}>
      {status}
      {!!visible.length&&<Text style={[s.section,{marginVertical:10}]}>{filter==='Inbox'?'Recent chats':filter}</Text>}
      {visible.map(renderRow)}
      {!!connections.length&&<>
        <Text style={[s.section,{marginTop:16,marginBottom:10}]}>Mutual connections</Text>
        {connections.map(p=>renderRow({id:0,peer:p.id,name:p.name,avatar:p.avatar,body:'',time:'',unread:false,folder:'Inbox'}))}
      </>}
      {!connections.length&&!visible.length&&<View style={{flex:1,justifyContent:'center'}}><EmptyState kind="inbox"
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
