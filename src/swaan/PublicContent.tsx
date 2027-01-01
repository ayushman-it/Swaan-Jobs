import {useEffect,useState} from 'react';
import {Platform,ScrollView,Share,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {Image} from 'expo-image';
import {api,useSession} from './session';
import {Button,Logo,s} from './ui';
type Content={id:string|number;title:string;name:string;detail:string;city?:string;pay?:string;skills?:string;experience?:string;schedule?:string;image?:string;topics?:string[];likes?:number;comments?:number;projects?:string;headline?:string;certificates?:string;subtitle?:string};
export function PublicContent({screen,listing}:{screen:string;listing:string}){
 const kind=screen==='job'?'job':screen==='company-public'?'company':'profile';
 const {notify}=useSession();
 const [item,setItem]=useState<Content>(),[error,setError]=useState('');
 useEffect(()=>{let alive=true;setItem(undefined);setError('');fetch(api+'?public-share=1&kind='+kind+'&id='+encodeURIComponent(listing.split(':apply')[0]),{credentials:'include',headers:{'X-Swaan-Preview':'1'}}).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error||'Content unavailable');if(alive)setItem(data.content)}).catch(e=>{if(alive)setError(String(e.message||'Content unavailable'))});return()=>{alive=false}},[kind,listing]);
 const auth=(signup=false,apply=false)=>router.push({pathname:'/',params:{screen:signup?'sign-up':'sign-in',returnTo:screen,listing:String(item?.id||listing)+(apply&&kind==='job'?':apply':'')}});
 async function share(){if(!item)return;const url='https://swaanjobs.cuboidsoft.in/?screen='+screen+'&listing='+encodeURIComponent(String(item.id));const message=[item.title,item.name,item.city,item.pay,item.detail].filter(Boolean).join(' · ').slice(0,600);try{if(Platform.OS==='web'){if(navigator.share)await navigator.share({title:item.title,text:message,url});else{await navigator.clipboard.writeText(message+'\n'+url);notify({message:'Content and link copied'});}}else await Share.share({message:message+'\n'+url});}catch{}}
 return <SafeAreaView style={{flex:1,backgroundColor:'#F7F8F5'}}><ScrollView contentContainerStyle={{padding:16,gap:14,width:'100%',maxWidth:620,alignSelf:'center'}}>
 <View style={[s.row,{justifyContent:'space-between'}]}><Logo size={108}/><Button label="Sign in" onPress={()=>auth()}/></View>
 {error?<View style={s.card}><Text style={s.title}>Content unavailable</Text><Text>{error}</Text><Button label="Go to Swaan" onPress={()=>router.replace({pathname:'/',params:{screen:'home'}})}/></View>:!item?<Text style={s.muted}>Loading shared content…</Text>:<>
 <View style={[s.card,{gap:12,padding:16}]}>{item.image?.startsWith('data:image/')&&<Image source={{uri:item.image}} contentFit="cover" style={{width:88,height:88,borderRadius:18}}/>}<Text style={s.muted}>{kind==='job'?'SWAAN JOBS':kind==='company'?'SWAAN COMPANY':'SWAAN PROFILE'}</Text><Text style={s.title}>{kind==='profile'?item.name:item.title}</Text><Text style={s.section}>{kind==='profile'?item.title:item.name}</Text><Text style={s.muted}>{[item.city,item.pay,item.schedule,item.subtitle].filter(Boolean).join(' · ')}</Text>
 <View style={[s.row,{flexWrap:'wrap'}]}><Button label="Follow" onPress={()=>auth()}/><Button label="Save" onPress={()=>auth()}/><Button label="Share" onPress={()=>void share()}/></View></View>
 <View style={[s.card,{gap:10}]}><Text style={s.section}>{kind==='job'?'About the role':'About'}</Text><Text selectable style={{lineHeight:22}}>{item.detail}</Text>{[['Experience',item.experience],['Skills',item.skills],['Projects',item.projects],['Certificates',item.certificates]].map(([label,value])=>value?<View key={label} style={{gap:4}}><Text style={s.section}>{label}</Text><Text selectable style={{lineHeight:21}}>{value}</Text></View>:null)}</View>
 <Button primary label={kind==='job'?'Apply now':'Message'} onPress={()=>auth(false,kind==='job')}/><Button label="Create an account" onPress={()=>auth(true)}/></>}
 </ScrollView></SafeAreaView>;
}
