import {smartMatch,isPublicId} from './search';
import {useState} from 'react';
import {Image} from 'expo-image';
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {Portrait,TalentCard} from './Identity';
import {s} from './ui';
import {JobSummary} from './Jobs';
import {EmptyState} from './EmptyState';
import {cities} from './model';

export type DirectoryItem={created?:string;publicId?:string;userId?:string;bookmark?:()=>void;saved?:boolean;id:string;title:string;subtitle:string;city:string;description?:string;skills?:string;experience?:string;availability?:string;pay?:string;image?:string|number;owner?:boolean;applied?:boolean;detail:()=>void;action?:()=>void;label?:string};
type Group='Jobs'|'Companies'|'Job seekers'|'Freelancers';
export type DirectoryGroups=Record<Group,DirectoryItem[]>;
const groups:Group[]=['Jobs','Companies','Job seekers','Freelancers'];
const groupIcons:Record<Group,string>={
  Jobs:'<rect x="3" y="7" width="18" height="14"/><path d="M8 7V4h8v3M3 13h18m-11 0v2h4v-2"/>',
  Companies:'<path d="M3 21V9h6V3h12v18M2 21h20M12 7h2m3 0h2m-7 4h2m3 0h2m-7 4h2m3 0h2M6 12v2m0 3v2"/>',
  'Job seekers':'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2c0-6 16-6 16 0v2"/>',
  Freelancers:'<path d="m12 2 2.4 6.6 6.6 2.4-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2ZM20 15v6m-3-3h6"/>',
};
export function LineIcon({path,size=20,color='#151515'}:{path:string;size?:number;color?:string}){
  const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="'+color+'" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none">'+path+'</svg>');
  return <Image source={{uri}} style={{width:size,height:size}}/>;
}
export function ExploreSearch({value,change}:{value:string;change:(v:string)=>void}){
  return <View style={{width:'100%',minHeight:48,borderWidth:1,borderColor:'#E4E6DF',flexDirection:'row',gap:10,alignItems:'center',paddingHorizontal:10,backgroundColor:'white'}}>
    <LineIcon path='<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>' size={18}/>
    <TextInput accessibilityLabel="Search Explore" placeholder="Search name, skill or ID" placeholderTextColor="#666" value={value} onChangeText={change}
      style={{flex:1,minWidth:0,minHeight:46,paddingVertical:8,fontSize:16,color:'#151515'}} returnKeyType="search"/>
    {!!value&&<Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={()=>change('')} hitSlop={6}><Text style={{fontSize:19,color:'#555'}}>×</Text></Pressable>}
  </View>;
}
function CompactButton({label,onPress,primary=false}:{label:string;onPress:()=>void;primary?:boolean}){
  return <Pressable accessibilityRole="button" onPress={onPress} hitSlop={3} style={({pressed})=>({minHeight:32,borderRadius:8,paddingHorizontal:10,paddingVertical:7,justifyContent:'center',borderWidth:1,borderColor:primary?'#D5F542':'#ddd',backgroundColor:primary?'#D5F542':'white',opacity:pressed?.65:1})}>
    <Text style={{fontSize:13,fontWeight:'700',color:'#151515'}}>{label}</Text>
  </Pressable>;
}
export function Discovery({items,initialGroup='Jobs',city,applied,saved,headerSearch,onSearch}:{items:DirectoryGroups;initialGroup?:Group;city:string;applied:()=>void;saved:()=>void;headerSearch?:string;onSearch?:(v:string)=>void}){
  const [group,setGroup]=useState<Group>(initialGroup);
  const [localQuery,setLocalQuery]=useState('');
  const query=headerSearch??localQuery;
  const setQuery=onSearch??setLocalQuery;
  const [location,setLocation]=useState(initialGroup==='Jobs'?city:'All');
  const exact=isPublicId(query);
  const visible=(exact?groups.flatMap(g=>items[g]):items[group]).filter(item=>(exact||location==='All'||(item.city||'').toLowerCase()===location.toLowerCase()||(item.city||'').toLowerCase()==='remote')&&
    smartMatch(query,[item.title,item.subtitle,item.city,item.description,item.skills,item.experience],[item.publicId,item.userId]));
  return <View style={s.fill}>
    <View style={{flexDirection:'row',backgroundColor:'white',paddingHorizontal:10,borderBottomWidth:1,borderColor:'#E4E6DF'}}>{groups.map(key=><Pressable accessibilityRole="tab" accessibilityState={{selected:group===key}} key={key} onPress={()=>{setGroup(key);setLocation(key==='Jobs'?city:'All');setQuery('');}}
        style={{flex:1,minHeight:39,paddingVertical:4,gap:2,alignItems:'center',borderBottomWidth:2,borderColor:group===key?'#D5F542':'transparent'}}><LineIcon path={groupIcons[key]} size={16} color={group===key?'#151515':'#777'}/><Text numberOfLines={1} style={{fontSize:11,fontWeight:group===key?'700':'500',color:group===key?'#151515':'#666'}}>{key}</Text></Pressable>)}</View>
    <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:12,paddingTop:8,paddingBottom:96,gap:10}}>
    <View style={{gap:9,paddingBottom:8}}>
      <ExploreSearch value={query} change={setQuery}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0,height:38}} contentContainerStyle={{gap:6,alignItems:'center',paddingVertical:3,paddingRight:12}}>
        {['All',...cities,'Remote'].map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:location===value}} onPress={()=>setLocation(value)} style={{height:32,minWidth:64,flexShrink:0,justifyContent:'center',alignItems:'center',paddingHorizontal:10,backgroundColor:location===value?'#D5F542':'white'}}><Text style={{fontSize:11,color:'#151515'}}>{value==='All'?'All locations':value}</Text></Pressable>)}
      </ScrollView>
      {group==='Jobs'&&<View style={[s.row,{paddingBottom:2}]}><CompactButton label="Applied jobs →" onPress={applied}/><CompactButton label="Saved jobs" onPress={saved}/></View>}
    </View>
      <Text style={[s.muted,{fontSize:12}]}>{visible.length} {exact?'matching records':group.toLowerCase()} found</Text>
      {visible.map(item=>!exact&&group==='Jobs'?<View key={item.id} style={s.card}><JobSummary title={item.title} company={item.subtitle} city={item.city} pay={item.pay} tags={[item.experience]} logo={item.image} created={item.created} saved={item.saved} toggle={item.bookmark} open={item.detail}/>{!!item.action&&<View style={{alignSelf:'flex-end'}}><CompactButton label={item.label||'View job'} onPress={item.action}/></View>}</View>:!exact&&group==='Job seekers'?<TalentCard key={item.id} id={item.id} name={item.subtitle} role={item.title} city={item.city} photo={item.image} skills={item.skills} experience={item.experience} status={item.availability} bookmark={item.bookmark} saved={item.saved} open={item.detail}/>:<View key={item.id} style={[s.card,{gap:8,padding:15}]}>
        <Pressable accessibilityRole="button" onPress={item.detail} style={[s.row,{alignItems:'flex-start'}]}>
          <View style={{width:44,height:44,borderWidth:1,borderColor:'#E4E6DF',borderRadius:8,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>{item.image?<Image source={item.image} style={{width:36,height:36}} contentFit="contain"/>:<Portrait name={item.subtitle||item.title} value="initials" size={42}/>}</View>
          <View style={{flex:1,gap:5}}><Text style={{fontSize:16,fontWeight:'700'}}>{item.title}</Text><Text style={{fontSize:13,color:'#45483E'}}>{item.subtitle}</Text><View style={{flexDirection:'row',alignItems:'center',gap:5}}><LineIcon path='<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>' size={14} color="#62675C"/><Text style={{flex:1,fontSize:12,color:'#62675C'}}>{item.city}</Text></View>
            {!!item.publicId&&<Text selectable style={{fontSize:11,color:'#555'}}>{item.publicId}</Text>}{!!item.availability&&<Text style={{fontSize:12,fontWeight:'600'}}>{item.availability}</Text>}
          </View>
        </Pressable>
        {!!item.pay&&<Text style={{fontWeight:'600'}}>{item.pay}</Text>}
        {!!item.experience&&<Text style={s.muted}>{item.experience}</Text>}
        {!!item.description&&group!=='Jobs'&&<Text numberOfLines={2} style={{lineHeight:19,color:'#444'}}>{item.description}</Text>}
        {!!item.skills&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{item.skills.split(/[,;\n]/).filter(Boolean).slice(0,5).map((skill,i)=><Text key={i} style={{fontSize:11,paddingVertical:5,paddingHorizontal:7,backgroundColor:'#F5F6F1'}}>{skill.trim()}</Text>)}</View>}
        <View style={[s.row,{flexWrap:'wrap'}]}><CompactButton primary label={item.label||(group==='Jobs'?'View job':group==='Companies'?'View company':'View profile')} onPress={item.action||item.detail}/>
          </View>
      </View>)}
      {!visible.length&&<EmptyState kind={group==='Jobs'?'work':'people'} title={'No '+group.toLowerCase()+' found'} detail="Try a different search or location." label="Show all locations" action={()=>{setLocation('All');setQuery('');}}/>}
    </ScrollView>
  </View>;
}
const actionPaths={
  profile:'<rect x="4" y="3" width="16" height="18"/><circle cx="10" cy="9" r="2.4"/><path d="M6 16c0-4 8-4 8 0M16 9h4m-2-2v4"/>',
  vacancy:'<rect x="3" y="7" width="18" height="14"/><path d="M8 7V4h8v3M3 13h18m-11 0v3h4v-3"/>',
  skills:'<path d="m12 2 2.4 6.6 6.6 2.4-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2ZM20 15v6m-3-3h6"/>',
  applications:'<rect x="5" y="3" width="14" height="18"/><path d="m8 11 2 2 5-5M8 17h8"/>',
  company:'<path d="M3 21V9h6V3h12v18M2 21h20M12 7h2m3 0h2m-7 4h2m3 0h2m-7 4h2m3 0h2M6 12v2m0 3v2"/>'
};
function ActionIcon({kind,inverse}:{kind:keyof typeof actionPaths;inverse:boolean}){
  const uri='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="'+(inverse?'white':'#151515')+'" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" fill="none">'+actionPaths[kind]+'</svg>');
  return <Image source={{uri}} style={{width:24,height:24}}/>;
}
export function ProfileQuickActions({create,post,skills,companies,createLabel='Create job profile'}:{create:()=>void;post:()=>void;skills:()=>void;companies:()=>void;createLabel?:string}){
  const actions=[['profile',createLabel,create],['vacancy','Post vacancy',post],['skills','Sell your skills',skills],['company','My company',companies]] as const;
  return <View style={{gap:10}}><Text style={s.section}>Quick actions</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{actions.map(([symbol,label,press],i)=><Pressable key={label} accessibilityRole="button" onPress={press}
      style={{flexBasis:'46%',flexGrow:1,minHeight:62,justifyContent:'space-between',borderWidth:1,borderColor:i===0?'#D5F542':'#ddd',backgroundColor:i===0?'#D5F542':'white',padding:11}}><ActionIcon kind={symbol} inverse={false}/><Text style={{color:'#151515',fontSize:13,fontWeight:'700'}}>{label} ›</Text></Pressable>)}</View>
  </View>;
}
