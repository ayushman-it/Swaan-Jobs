import {useEffect,useRef,useState} from 'react';
import {View,Text,TextInput,Pressable,ScrollView,Platform,Linking} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {router} from 'expo-router';
import {Image} from 'expo-image';
import {api,useSession} from '@/swaan/session';
import {StreetMap,centerOf,type Point} from '@/swaan/StreetMap';
import {Button,Logo,s} from '@/swaan/ui';
import {matchingProperties,generateRectangularDraft,geographicPlots,type PropertyKind,type PropertyListing} from '@/swaan/propertyTools';

type Layout={geo?:{lat:number;lon:number;bearing:number;confirmed:true}|null;width:number;depth:number;plotWidth:number;plotDepth:number;statuses:('available'|'booked'|'sold')[]};
type Listing=PropertyListing & {title:string;locality:string;description:string;facilities:string;areaSqFt:number;seller:string;phone:string;mine:boolean;sample?:boolean;sellerId?:string;layout?:Layout|null};
const samples:Listing[]=[{id:'DEMO-OFFICE',city:'Bilaspur',kind:'office',offer:'rent',price:15000,photos:['https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=640'],location:{lat:22.0797,lon:82.14},published:true,title:'Demo office space',locality:'Illustrative map location',description:'Sample listing for UI testing only. Not available for rent.',facilities:'Illustrative workspace',areaSqFt:650,seller:'Demo only',phone:'',mine:false,sample:true},{id:'DEMO-PLOT',city:'Bilaspur',kind:'plot',offer:'sale',price:1200000,photos:[],location:{lat:22.085,lon:82.145},published:true,title:'Demo residential plot',locality:'Illustrative map location',description:'Sample listing for UI testing only. Not available for sale.',facilities:'Illustrative plot',areaSqFt:1200,seller:'Demo only',phone:'',mine:false,sample:true}];
const kinds:PropertyKind[]=['office','home','flat','plot','commercial'];
const money=(n:number)=>'₹'+n.toLocaleString('en-IN');
const price=(p:Listing)=>money(p.price)+(p.offer==='rent'?'/mo':'');
const field={borderWidth:1,borderColor:'#DCE0D6',paddingHorizontal:10,minHeight:44,fontSize:14,color:'#151515',backgroundColor:'white'} as const;
function Chip({label,active,onPress}:{label:string;active?:boolean;onPress:()=>void}){return <Pressable accessibilityRole="button" accessibilityState={{selected:!!active}} onPress={onPress} style={{minHeight:44,justifyContent:'center',paddingHorizontal:10,borderWidth:1,borderColor:'#DCE0D6',backgroundColor:active?'#D5F542':'white'}}><Text style={{fontSize:12,fontWeight:'700'}}>{label}</Text></Pressable>}
async function request(query:string,method='GET',data?:unknown){const response=await fetch(api+'?property=1&'+query,{method,credentials:'include',headers:{'X-Swaan-Preview':'1','Content-Type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Property service unavailable');return result;}
function locate():Promise<Point>{return new Promise((resolve,reject)=>{if(Platform.OS!=='web'||!navigator.geolocation){reject(new Error('Location is available in the web app'));return;}navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lon:p.coords.longitude}),()=>reject(new Error('Allow location access and retry')),{timeout:15000,enableHighAccuracy:true});});}
export default function Property(){
 const {signedIn,loading,demo,accountId}=useSession();
 return <SafeAreaView style={{flex:1,backgroundColor:'white'}}>{loading?<Text>Loading…</Text>:signedIn?<PropertyContent key={accountId} cityDefault={demo.city}/>:<Button label="Sign in" onPress={()=>router.replace('/')}/>}</SafeAreaView>;
}
function PropertyContent({cityDefault}:{cityDefault:string}){
 const [page,setPage]=useState<'map'|'detail'|'mine'|'form'|'plots'>('map');
 const [city,setCity]=useState(cityDefault||'Bilaspur'),[kind,setKind]=useState<PropertyKind|''>(''),[offer,setOffer]=useState<'rent'|'sale'>('rent'),[min,setMin]=useState(''),[max,setMax]=useState('');
 const [list,setList]=useState<Listing[]>([]),[selected,select]=useState<Listing|null>(null),[user,setUser]=useState<Point>(),[center,setCenter]=useState<Point>(),[mapVersion,setMapVersion]=useState(0);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[searched,setSearched]=useState(false);
 const seq=useRef(0);
 const [photoIndex,setPhotoIndex]=useState(0);
 const [showDemo,setShowDemo]=useState(false);
 const demoRows=showDemo?matchingProperties(samples,{city,kind:kind||undefined,offer,minPrice:min?Number(min):0,maxPrice:max?Number(max):Number.MAX_SAFE_INTEGER}) as Listing[]:[];
 const visible=[...list,...demoRows];
 const [draft,setDraft]=useState({id:'',title:'',city:cityDefault||'Bilaspur',locality:'',kind:'office' as PropertyKind,offer:'rent' as 'rent'|'sale',price:'',areaSqFt:'',description:'',facilities:'',seller:'',phone:'',photos:'',locationConsent:false,contactConsent:false,published:false});
 const [pin,setPin]=useState<Point>();
 const [dimensions,setDimensions]=useState(['','','','']);
 const [plots,setPlots]=useState<ReturnType<typeof generateRectangularDraft>>([]);
 const [layout,setLayout]=useState<Layout|null>(null);
 const [layoutFromForm,setLayoutFromForm]=useState(false);
 const [geoOrigin,setGeoOrigin]=useState<Point>();
 const [geoBearing,setGeoBearing]=useState('0');
 const [geoConfirmed,setGeoConfirmed]=useState(false);
 const [plotInfo,setPlotInfo]=useState('');
 const [detailMapVersion,setDetailMapVersion]=useState(0);
 const [route,setRoute]=useState<Point[]>([]),[routeText,setRouteText]=useState('');
 const back=()=>{setError('');if(page==='map')router.back();else if(page==='plots'&&layoutFromForm){setPage('form');}else if(page==='form'){setPage('mine');void search(true);}else{setPage('map');void search();}};
 async function search(mine=false){
  const token=++seq.current;setBusy(true);setError('');
  try{if(!mine&&(!city.trim()||(min!==''&&!/^\d+$/.test(min))||(max!==''&&!/^\d+$/.test(max))||(min!==''&&max!==''&&Number(min)>Number(max))))throw new Error('Check city and budget range');
   const q=mine?'mine=1':'city='+encodeURIComponent(city.trim())+'&offer='+offer+(kind?'&kind='+kind:'')+(min?'&min='+min:'')+(max?'&max='+max:'');
   const result=await request(q);if(token!==seq.current)return;const rows:Listing[]=result.listings||[];setList(rows);setSearched(true);if(!mine){setCenter(rows[0]?.location||centerOf(city.trim()));setMapVersion(v=>v+1);setRoute([]);setRouteText('');}
  }catch(e){if(token===seq.current)setError(e instanceof Error?e.message:String(e));}finally{if(token===seq.current)setBusy(false);}
 }
 useEffect(()=>{void search();},[]);
 function open(p:Listing){setPlotInfo('');select(p);setPhotoIndex(0);setPage('detail');setError('');setRoute([]);setRouteText('');}
 function edit(p?:Listing){setLayout(p?.layout||null);setDraft(p?{id:p.id,title:p.title,city:p.city,locality:p.locality,kind:p.kind,offer:p.offer,price:String(p.price),areaSqFt:String(p.areaSqFt),description:p.description,facilities:p.facilities,seller:p.seller,phone:p.phone,photos:p.photos.join('\n'),locationConsent:p.published,contactConsent:!!p.phone,published:p.published}:{id:'',title:'',city,locality:'',kind:'office',offer:'rent',price:'',areaSqFt:'',description:'',facilities:'',seller:'',phone:'',photos:'',locationConsent:false,contactConsent:false,published:false});setPin(p?.location);setError('');setPage('form');}
 async function save(published:boolean){if(busy)return;setBusy(true);setError('');try{if(!pin)throw new Error('Choose the property location');await request(draft.id?'id='+draft.id:'',draft.id?'PUT':'POST',{...draft,price:Number(draft.price),areaSqFt:Number(draft.areaSqFt),photos:draft.photos.split(/\n/).map(x=>x.trim()).filter(Boolean),location:pin,layout:draft.kind==='plot'?layout:null,published});setPage('mine');await search(true);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 function choosePhotos(){
  if(Platform.OS!=='web'){setError('Gallery upload is currently available in the web app');return;}
  const picker=document.createElement('input');picker.type='file';picker.accept='image/*';picker.multiple=true;
  picker.onchange=async()=>{try{const files=Array.from(picker.files||[]).slice(0,8);const urls:string[]=[];
   for(const file of files){if(file.size>15000000)throw new Error('Choose photos under 15 MB');const bitmap=await createImageBitmap(file);try{const canvas=document.createElement('canvas');const ratio=Math.min(1,800/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image conversion unavailable');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);let url=canvas.toDataURL('image/jpeg',.65);if(url.length>220000)url=canvas.toDataURL('image/jpeg',.35);if(url.length>220000)throw new Error('Photo too large after compression');urls.push(url);}finally{bitmap.close();}}
   setDraft(d=>({...d,photos:[...d.photos.split('\n').filter(Boolean),...urls].slice(0,8).join('\n')}));setError('');
  }catch(e){setError(String(e));}};picker.click();
 }
 async function directions(p:Listing){if(p.sample)return;setError('');setRoute([]);setRouteText('');try{const from=user||await locate();setUser(from);const result=await request('route=1&id='+p.id,'POST',from);if(!Array.isArray(result.points)||result.points.length<2)throw new Error('Road route unavailable');setRoute(result.points);setRouteText(result.distanceKm+' km · about '+result.minutes+' min by road');setDetailMapVersion(v=>v+1);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 const input=(label:string,value:string,change:(v:string)=>void,numeric=false)=><TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor="#666" style={field} value={value} onChangeText={change} keyboardType={numeric?'numeric':'default'}/>;
 const cards=(rows:Listing[])=>rows.map(p=><Pressable key={p.id} accessibilityRole="button" onPress={()=>open(p)} style={[s.card,{flexDirection:'row',gap:10,padding:8}]}>{p.photos[0]?<Image source={{uri:p.photos[0]}} style={{width:80,height:76}} contentFit="cover"/>:<View style={{width:80,height:76,backgroundColor:'#EEF1E8',justifyContent:'center',alignItems:'center'}}><Text>No photo</Text></View>}<View style={{flex:1,gap:3}}><Text style={{fontSize:16,fontWeight:'700'}}>{price(p)}</Text><Text numberOfLines={1}>{p.sample?'DEMO · ':''}{p.title}</Text><Text style={s.muted}>{p.locality} · {p.city} · {p.areaSqFt} sq ft</Text>{p.mine&&<Text style={s.muted}>{p.published?'Published':'Draft'}</Text>}</View></Pressable>);
 return <><View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:12,gap:10,borderBottomWidth:1,borderColor:'#E4E6DF'}}><Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={{minHeight:44,justifyContent:'center',paddingHorizontal:8}}><Text style={{fontSize:24}}>‹</Text></Pressable><Text style={{flex:1,fontSize:18,fontWeight:'700'}}>Swaan Property</Text><Logo size={88}/></View>
 <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:12,gap:8,paddingBottom:100,width:'100%',maxWidth:640,alignSelf:'center'}}>
 {!!error&&<Text accessibilityRole="alert" style={{color:'#A12622'}}>{error}</Text>}
 {page==='map'&&<>
 <View style={{flexDirection:'row',gap:6}}><Chip label="Rent" active={offer==='rent'} onPress={()=>setOffer('rent')}/><Chip label="Buy" active={offer==='sale'} onPress={()=>setOffer('sale')}/><View style={{flex:1}}/><Chip label="My listings" onPress={()=>{setPage('mine');void search(true);}}/><Chip label="+ List" active onPress={()=>edit()}/></View>
 {input('City',city,setCity)}
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:5}}>{(['',...kinds] as const).map(k=><Chip key={k} label={k||'All types'} active={kind===k} onPress={()=>setKind(k)}/>)}</ScrollView>
 <View style={{flexDirection:'row',gap:5}}><View style={{flex:1}}>{input('Min ₹',min,setMin,true)}</View><View style={{flex:1}}>{input('Max ₹',max,setMax,true)}</View><Chip label={busy?'Searching…':'Find'} active onPress={()=>{if(!busy)void search();}}/></View>
 <View style={{height:340}}><StreetMap key={mapVersion} city={city} initial={center} professionalMode propertyMode userLocation={user} routePoints={route} jobs={visible.map((p,i)=>({id:i+1,title:p.title,company:p.kind,pay:(p.sample?'DEMO ':'')+price(p),propertyPhoto:p.photos[0],lat:p.location.lat,lon:p.location.lon}))} open={id=>{if(visible[id-1])open(visible[id-1]);}}/></View>
 <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{flex:1,fontWeight:'700'}}>{searched?list.length+' matching properties':'Find properties'}</Text><Chip label="My location" onPress={()=>{void locate().then(p=>{setUser(p);setCenter(p);setMapVersion(v=>v+1);}).catch(e=>setError(String(e)));}}/></View>
 {!busy&&searched&&!list.length&&<Text style={s.muted}>No matching properties. Try a different budget or city.</Text>}{cards(visible)}
 <Chip label={showDemo?'Hide sample properties':'Show sample properties (Bilaspur)'} active={showDemo} onPress={()=>{setShowDemo(!showDemo);if(!showDemo){setCity('Bilaspur');setKind('');setMin('');setMax('');setList([]);setCenter(centerOf('Bilaspur'));setMapVersion(v=>v+1);}}}/>
 {showDemo&&<Text style={s.muted}>DEMO only · Fictional prices and approximate illustrative locations. No actual offer.</Text>}
 <Button label="Plotting builder" onPress={()=>{setLayoutFromForm(false);setGeoOrigin(undefined);setGeoConfirmed(false);setGeoBearing('0');setDimensions(['','','','']);setPlots([]);setPage('plots');}}/>
 </>}
 {page==='detail'&&selected&&<>
 {selected.photos.length>0?<><ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={e=>setPhotoIndex(Math.round(e.nativeEvent.contentOffset.x/Math.max(1,e.nativeEvent.layoutMeasurement.width)))}>{selected.photos.map((url,i)=><View key={i} style={{width:Math.min(330,260),height:210,marginRight:4}}><Image source={{uri:url}} style={{width:'100%',height:'100%'}} contentFit="cover"/></View>)}</ScrollView><Text style={s.muted}>{Math.min(photoIndex+1,selected.photos.length)} / {selected.photos.length} photos · Swipe to browse</Text></>:<Text style={s.muted}>No photos provided</Text>}
 <Text style={s.title}>{price(selected)}</Text><Text style={s.section}>{selected.title}</Text><Text style={s.muted}>{selected.locality} · {selected.city}</Text>
 <View style={s.card}><Text style={s.section}>Property details</Text><Text>{selected.kind} · {selected.areaSqFt} sq ft · {selected.offer==='rent'?'For rent':'For sale'}</Text><Text>{selected.facilities||'Facilities not specified'}</Text><Text style={s.section}>Description</Text><Text>{selected.description||'No description provided'}</Text></View>
 <View style={{height:240}}><StreetMap key={selected.id+'-'+detailMapVersion} city={selected.city} initial={selected.location} professionalMode propertyMode userLocation={user} routePoints={route} plotShapes={selected.layout?.geo?geographicPlots(selected.layout.geo,selected.layout.geo.bearing,generateRectangularDraft(selected.layout.width,selected.layout.depth,selected.layout.plotWidth,selected.layout.plotDepth).map((p,i)=>({...p,status:selected.layout!.statuses[i]}))):[]} onPlot={p=>setPlotInfo('Plot '+p.number+' · '+Math.round(p.areaSqFt)+' sq ft · '+p.status)} jobs={[{id:1,title:selected.title,company:selected.kind,pay:price(selected),propertyPhoto:selected.photos[0],...selected.location}]}/></View>
 {!!plotInfo&&<Text style={s.muted}>{plotInfo}</Text>}{selected.sample?<Text style={s.muted}>Demo listing · Directions and contact disabled.</Text>:<Button label="Get directions" onPress={()=>void directions(selected)}/>}{!!routeText&&<Text style={s.muted}>{routeText}</Text>}{!selected.sample&&<Button label="Open external navigation" onPress={()=>void Linking.openURL('https://www.google.com/maps/dir/?api=1&destination='+selected.location.lat+','+selected.location.lon).catch(()=>setError('Navigation unavailable'))}/>}
 <View style={s.card}><Text style={s.section}>Listed by {selected.seller||'Property owner'}</Text><Text selectable>{selected.id}</Text>{!selected.sample&&!selected.mine&&selected.sellerId&&<Button label="Chat with seller" onPress={()=>router.push({pathname:'/',params:{screen:'chat',listing:selected.sellerId}})}/>}{!!selected.phone&&<Button primary label="Call seller" onPress={()=>void Linking.openURL('tel:+91'+selected.phone).catch(()=>setError('Calling unavailable'))}/>}</View>
 {selected.layout&&<View style={s.card}><Text style={s.section}>Plot availability</Text><Text style={s.muted}>Indicative layout, not a legal survey</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{selected.layout.statuses.map((status,i)=><View key={i} style={{padding:8,backgroundColor:status==='available'?'#D5F542':status==='booked'?'#F6D88B':'#D9D9D9'}}><Text>Plot {i+1}</Text><Text>{status}</Text></View>)}</View></View>}
 {selected.mine&&<Button label="Edit listing" onPress={()=>edit(selected)}/>}
 </>}
 {page==='mine'&&<><Button primary label="+ New property" onPress={()=>edit()}/>{cards(list)}{!busy&&!list.length&&<Text style={s.muted}>No listings yet.</Text>}</>}
 {page==='form'&&<>
 <Text style={s.section}>List your property</Text>
 {(['title','city','locality','price','areaSqFt','description','facilities','seller','phone'] as const).map(k=><View key={k}>{input(k,draft[k],v=>setDraft(d=>({...d,[k]:v})),k==='price'||k==='areaSqFt')}</View>)}
 <Button label="Add photos from gallery" onPress={choosePhotos}/>
 <ScrollView horizontal contentContainerStyle={{gap:6}}>{draft.photos.split('\n').filter(Boolean).map((uri,i)=><View key={i}><Image source={{uri}} style={{width:90,height:70}} contentFit="cover"/><Chip label="Remove" onPress={()=>setDraft(d=>({...d,photos:d.photos.split('\n').filter(Boolean).filter((_,j)=>j!==i).join('\n')}))}/></View>)}</ScrollView>
 <Text style={s.muted}>Up to 8 photos. Only upload images you have permission to publish.</Text>
 <ScrollView horizontal contentContainerStyle={{gap:5}}>{kinds.map(k=><Chip key={k} label={k} active={draft.kind===k} onPress={()=>setDraft(d=>({...d,kind:k}))}/>)}</ScrollView>
 <View style={{flexDirection:'row',gap:5}}><Chip label="Rent" active={draft.offer==='rent'} onPress={()=>setDraft(d=>({...d,offer:'rent'}))}/><Chip label="Sale" active={draft.offer==='sale'} onPress={()=>setDraft(d=>({...d,offer:'sale'}))}/></View>
 {draft.kind==='plot'&&<Button label={layout?'Edit plotting layout':'Create plotting layout'} onPress={()=>{setLayoutFromForm(true);setGeoOrigin(layout?.geo||undefined);setGeoBearing(String(layout?.geo?.bearing||0));setGeoConfirmed(!!layout?.geo);if(layout){setDimensions([layout.width,layout.depth,layout.plotWidth,layout.plotDepth].map(String));setPlots(generateRectangularDraft(layout.width,layout.depth,layout.plotWidth,layout.plotDepth).map((p,i)=>({...p,status:layout.statuses[i]||'available'})));}else{setDimensions(['','','','']);setPlots([]);}setPage('plots');}}/>}
 <Text style={s.muted}>Move map to property location, or use your current location only if you are at the property.</Text>
 <StreetMap key={pin?'set':'unset'} city={draft.city} initial={pin||centerOf(draft.city)} onMove={setPin}/>
 <Button label="Use current location" onPress={()=>void locate().then(setPin).catch(e=>setError(String(e)))}/>
 <Text style={s.muted}>{pin?'Location selected':'Drag map to select location'}</Text>
 <Chip label="I consent to publish this property location" active={draft.locationConsent} onPress={()=>setDraft(d=>({...d,locationConsent:!d.locationConsent}))}/>
 <Chip label="I consent to display my contact number" active={draft.contactConsent} onPress={()=>setDraft(d=>({...d,contactConsent:!d.contactConsent}))}/>
 <Button label={busy?'Saving…':'Save draft'} onPress={()=>void save(false)}/><Button primary label="Publish property" onPress={()=>void save(true)}/>
 </>}
 {page==='plots'&&<><Text style={s.section}>Automatic plotting draft</Text><Text style={s.muted}>Use surveyed rectangular usable dimensions in metres, excluding roads and setbacks. Indicative only, not a legal survey.</Text>{dimensions.map((v,i)=><View key={i}>{input(['Land width (m)','Land depth (m)','Plot width (m)','Plot depth (m)'][i],v,x=>setDimensions(old=>old.map((n,j)=>i===j?x:n)),true)}</View>)}<Button primary label="Generate draft" onPress={()=>{try{setPlots(generateRectangularDraft(Number(dimensions[0]),Number(dimensions[1]),Number(dimensions[2]),Number(dimensions[3])));setError('');}catch(e){setError(String(e));}}}/><Text>{plots.length} plots</Text><Text style={s.muted}>Optional geographic placement: select surveyed southwest origin and enter clockwise bearing from east. Not a legal boundary.</Text><StreetMap city={draft.city} initial={geoOrigin||pin||centerOf(draft.city)} onMove={p=>{setGeoOrigin(p);setGeoConfirmed(false);}}/>{input('Bearing in degrees (0–360)',geoBearing,v=>{setGeoBearing(v);setGeoConfirmed(false);},true)}<Chip label={geoConfirmed?'Surveyed origin confirmed':'Confirm surveyed origin and orientation'} active={geoConfirmed} onPress={()=>{if(!geoOrigin){setError('Move map to surveyed origin first');return;}setGeoConfirmed(v=>!v);}}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{plots.map(p=><Pressable accessibilityRole="button" key={p.number} onPress={()=>setPlots(old=>old.map(v=>v.number===p.number?{...v,status:v.status==='available'?'booked':v.status==='booked'?'sold':'available'}:v))} style={{width:90,padding:8,backgroundColor:p.status==='available'?'#D5F542':p.status==='booked'?'#F6D88B':'#D9D9D9',borderWidth:1,borderColor:'#999'}}><Text style={{fontWeight:'700'}}>Plot {p.number}</Text><Text>{Math.round(p.areaSqFt)} sq ft</Text><Text>{p.status}</Text></Pressable>)}</View><Text style={s.muted}>Tap plots to change available, booked or sold. Regenerate after changing dimensions.</Text>{layoutFromForm&&plots.length>0&&<Button primary label="Attach layout to listing" onPress={()=>{const p=plots[0];const width=Number(dimensions[0]),depth=Number(dimensions[1]);try{const check=generateRectangularDraft(width,depth,Number(dimensions[2]),Number(dimensions[3]));if(check.length!==plots.length||p.width!==Number(dimensions[2])||p.depth!==Number(dimensions[3]))throw new Error('Regenerate layout first');if(geoConfirmed&&(!geoOrigin||width>2000||depth>2000||!Number.isFinite(Number(geoBearing))||Number(geoBearing)<0||Number(geoBearing)>360))throw new Error('Check surveyed origin and bearing');setLayout({width,depth,plotWidth:p.width,plotDepth:p.depth,statuses:plots.map(v=>v.status),geo:geoConfirmed&&geoOrigin?{...geoOrigin,bearing:Number(geoBearing),confirmed:true}:null});setPage('form');}catch(e){setError(String(e));}}}/>}</>}
 </ScrollView></>;
}
