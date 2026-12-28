import {useState,useEffect,useRef} from 'react';
import {Text,View,ScrollView,TextInput,Pressable,Linking,Platform} from 'react-native';
import {router} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import {StreetMap} from '@/swaan/StreetMap';
import {api,useSession} from '@/swaan/session';
import {s,Button} from '@/swaan/ui';
type Point={lat:number;lon:number};
type Worker=Point & {name:string;area:string;phone:string;distance:number};
const categories=['electrician','plumber','driver','carpenter'];
export default function LocalGigs(){
 const {signedIn}=useSession();
 const [category,setCategory]=useState(categories[0]),[city,setCity]=useState(''),[area,setArea]=useState(''),[phone,setPhone]=useState('');
 const [point,setPoint]=useState<Point|null>(null),[radius,setRadius]=useState(5),[workers,setWorkers]=useState<Worker[]>([]),[message,setMessage]=useState(''),[online,setOnline]=useState(false),[consent,setConsent]=useState(false);
 const active=useRef(false);
 const [mode,setMode]=useState<'find'|'offer'>('find'),[view,setView]=useState<'list'|'map'>('list');
 async function request(cat:string,params:Record<string,string>,body?:object){
  const q=new URLSearchParams({gigs:'1',category:cat,...params});
  const res=await fetch(api+'?'+q.toString(),{credentials:'include',method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Swaan-Preview':'1'},body:body?JSON.stringify(body):undefined});
  const data=await res.json();if(!res.ok)throw new Error(data.error||'Request failed');return data;
 }
 function locate(){
  if(Platform.OS!=='web'||!navigator.geolocation){setMessage('GPS is available on the web app.');return;}
  navigator.geolocation.getCurrentPosition(p=>{setPoint({lat:p.coords.latitude,lon:p.coords.longitude});setMessage('Location ready');},()=>setMessage('Allow location access and retry.'),{enableHighAccuracy:true,timeout:15000});
 }
 async function search(){
  if(!point)return setMessage('Use GPS first.');
  try{const data=await request(category,{city,area,lat:String(point.lat),lon:String(point.lon),radius:String(radius)});setWorkers(data.workers);setMessage(data.workers.length?'':'No available workers found.');}catch(e){setMessage(String(e));}
 }
 async function availability(next:boolean){
  if(next&&(!point||!consent))return setMessage('GPS and sharing consent required.');
  try{await request(category,{},next?{online:true,consent,city,area,phone,...point}:{online:false});active.current=next;setOnline(next);setMessage(next?'Available now':'Offline');}catch(e){setMessage(String(e));}
 }
 useEffect(()=>{if(!online)return;const t=setInterval(()=>{if(active.current)void availability(true);},60000);return()=>clearInterval(t);},[online,category,city,area,phone,point,consent]);
 if(!signedIn)return <SafeAreaView><Button label="Sign in" onPress={()=>router.replace('/')} /></SafeAreaView>;
 return <SafeAreaView style={{flex:1,backgroundColor:'#F5F6F1'}}><ScrollView contentContainerStyle={{padding:16,gap:12,maxWidth:620,width:'100%',alignSelf:'center'}}>
 <View style={{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:"white",padding:12}}><Pressable accessibilityLabel="Back" onPress={()=>router.back()}><Text style={{fontSize:26}}>‹</Text></Pressable><Text style={s.title}>Nearby Services</Text></View>
 <Text style={{color:"#595959"}}>Find local professionals for your everyday needs</Text>
 <View style={{flexDirection:"row",gap:8}}>{(["find","offer"] as const).map(m=><Pressable key={m} onPress={()=>setMode(m)} style={{flex:1,padding:14,backgroundColor:mode===m?"#D5F542":"white",borderWidth:1,borderColor:"#E4E6DF"}}><Text style={{fontWeight:"700",textAlign:"center"}}>{m==="find"?"Find a service":"Offer a service"}</Text></Pressable>)}</View>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{categories.map(c=><Pressable key={c} disabled={online} onPress={()=>{setCategory(c);setWorkers([]);}} style={{padding:16,width:'47%',borderWidth:1,borderColor:'#E4E6DF',backgroundColor:c===category?'#D5F542':'white'}}><Text style={{fontWeight:"700",textTransform:"capitalize"}}>{c}</Text></Pressable>)}</View>
 <TextInput style={s.input} placeholder="City" value={city} editable={!online} onChangeText={setCity}/><TextInput style={s.input} placeholder="Area" value={area} editable={!online} onChangeText={setArea}/>
 <Button label="Use current GPS location" onPress={locate}/>
 {mode==="find"&&<><Text style={{fontWeight:"700"}}>Search radius</Text><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{[1,3,5,10,25].map(k=><Pressable key={k} onPress={()=>setRadius(k)} style={{padding:10,backgroundColor:k===radius?'#D5F542':'white'}}><Text>{k} km</Text></Pressable>)}</View>
 <Button primary label="Find available workers" onPress={()=>void search()}/>
 <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Text style={{fontWeight:"700"}}>{workers.length} available nearby</Text><Pressable onPress={()=>setView(view==="list"?"map":"list")}><Text style={{fontWeight:"700"}}>{view==="list"?"View map →":"View list →"}</Text></Pressable></View>
 {view==="map"&&point&&<View style={{height:300}}><StreetMap key={point.lat+":"+point.lon+":"+workers.length} city={city} initial={point} jobs={view==="list"&&workers.map((w,i)=>({id:i+1,title:w.name,company:w.area,pay:w.distance+" km",lat:w.lat,lon:w.lon}))} open={id=>{const w=workers[id-1];if(w)setMessage(w.name+" · "+w.distance+" km · "+w.area);}}/></View>}
 {workers.map((w,i)=><View key={i} style={{backgroundColor:'white',padding:12,gap:8}}><Text style={s.title}>{w.name}</Text><Text>{w.area} · {w.distance} km</Text><Button label="Call" onPress={()=>void Linking.openURL('tel:+91'+w.phone)}/><Button label="View on map" onPress={()=>void Linking.openURL('https://www.openstreetmap.org/?mlat='+w.lat+'&mlon='+w.lon+'#map=15/'+w.lat+'/'+w.lon)}/></View>)}
 </>}
 {mode==="offer"&&<><Text style={s.title}>Offer your service</Text><TextInput style={s.input} placeholder="10-digit mobile number" keyboardType="phone-pad" value={phone} editable={!online} onChangeText={setPhone}/>
 <Pressable disabled={online} onPress={()=>setConsent(!consent)}><Text>{consent?'☑':'☐'} Share phone and approximate location with nearby signed-in users while online.</Text></Pressable>
 <Button label={online?'Go offline':'Go online'} onPress={()=>void availability(!online)}/></>}
 <Text accessibilityLiveRegion="polite">{message}</Text>
 </ScrollView></SafeAreaView>;
}
