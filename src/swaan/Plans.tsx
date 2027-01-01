import {useEffect,useRef,useState} from 'react';
import {Image} from 'expo-image';
import {api,useSession} from './session';
import {AccessibilityInfo,Animated,AppState,Platform,Pressable,Text,TextInput,View} from 'react-native';

const lime='#D5F542',ink='#151515',paper='#F5F6F1';
const plans=[
  {name:'Plus',monthly:149,annual:1499,audience:'Job seekers, freelancers and independent professionals'},
  {name:'Pro',monthly:299,annual:2999,audience:'Active professionals, recruiters and businesses'},
] as const;
const comparisons=[
  ['Profile boosts','5','15'],
  ['Vacancy boosts','5','15'],
  ['Skill listing boosts','2','10'],
  ['Contact unlocks','10','50'],
  ['Time per boost','24 hours','48 hours'],
  ['Visitor insights','Basic','Detailed'],
  ['Performance analytics','Basic','Advanced'],
  ['Customer support','Standard','Priority'],
];
const rules=[
  ['Free access','Search jobs, apply without limits, post vacancies and list skills for free. Create one job profile for free and view all published candidate profiles. Plus or Pro lets you create more profiles.'],
  ['Monthly limits','Boosts and contact unlocks reset each billing month, including on annual plans. Unused allowances expire.'],
  ['Cancellation','Cancel renewal anytime. Benefits continue through the end of the paid term.'],
  ['Discounts and regions','Eligible coupons and promotions can reduce the price. International prices depend on region and supported currency.'],
];
const premiumArtwork='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320"><defs><linearGradient id="base" x2="1" y2="1"><stop stop-color="#101210"/><stop offset="1" stop-color="#22291a"/></linearGradient><radialGradient id="halo"><stop stop-color="#a9c842" stop-opacity=".28"/><stop offset="1" stop-color="#a9c842" stop-opacity="0"/></radialGradient><linearGradient id="fade"><stop stop-color="#151515"/><stop offset=".65" stop-color="#151515" stop-opacity=".85"/><stop offset="1" stop-color="#151515" stop-opacity=".25"/></linearGradient></defs><path fill="url(#base)" d="M0 0h640v320H0z"/><circle cx="560" cy="90" r="220" fill="url(#halo)"/><g fill="none" stroke="#d5f542" stroke-opacity=".23" stroke-width="1.4"><circle cx="555" cy="95" r="76"/><circle cx="555" cy="95" r="98"/><circle cx="555" cy="95" r="121"/><path d="M400 280l63-82 40 26 88-116m-38 0h38v38"/></g><g fill="#c4e34e" fill-opacity=".12"><rect x="440" y="235" width="25" height="85" rx="5"/><rect x="480" y="207" width="25" height="113" rx="5"/><rect x="520" y="174" width="25" height="146" rx="5"/><rect x="560" y="137" width="25" height="183" rx="5"/></g><path fill="url(#fade)" d="M0 0h640v320H0z"/></svg>');

// Original, bundled vector occupation illustrations; no network requests.
const occupationScenes=[
 '<path d="M-30 40H125V220H-30Z" fill="#394334"/><rect x="8" y="60" width="86" height="110" rx="7" fill="#75806a"/><path d="M34 82h35v45H34z M43 136h17" stroke="#c1d98a" stroke-width="5" fill="none"/><path d="M94 76q36 14 22 60" fill="none" stroke="#d5f542" stroke-width="5"/><path d="m44 87-12 25h16l-6 22 25-34H50l9-13" fill="#d5f542"/>',
 '<path d="M-40 125H90V72H135" fill="none" stroke="#788d89" stroke-width="24"/><path d="M-40 125H90V72H135" fill="none" stroke="#a8b8b0" stroke-width="7"/><path d="M45 100v50 M22 125h46" stroke="#d5f542" stroke-width="8"/><path d="M95 168l42-42 9 9-42 42z" fill="#9fa9a4"/>',
 '<rect x="-30" y="68" width="160" height="102" rx="10" fill="#455b49"/><rect x="-17" y="80" width="134" height="64" rx="5" fill="#181e18"/><path d="m0 116 14-13-14-13 m27 0 14 13-14 13 m-9 9 7-43" fill="none" stroke="#d5f542" stroke-width="4"/><path d="M-45 178H150" stroke="#a4b2a0" stroke-width="12"/>',
 '<path d="M-35 150 0 91h94l48 59v70H-35Z" fill="#687b5b"/><path d="M10 103h75l34 42H-13Z" fill="#a8b7a9"/><circle cx="0" cy="220" r="26" fill="#202520"/><circle cx="105" cy="220" r="26" fill="#202520"/><path d="M-16 166h28 M94 166h28" stroke="#d5f542" stroke-width="8"/>',
 '<path d="M-35 180H145V208H-35Z" fill="#8b7653"/><path d="M-20 208v44 M130 208v44" stroke="#81765e" stroke-width="10"/><path d="M5 125l97 40 M20 116l-15 24 89 35 9-22" fill="#c4ad83" stroke="#d8c7a3" stroke-width="3"/><path d="M110 82l-28 77" stroke="#879386" stroke-width="10"/>',
 '<rect x="-24" y="78" width="155" height="120" rx="7" fill="#687965"/><path d="M-24 118H131M-24 158H131M25 78V198M78 78V198" stroke="#c3d0b8" stroke-width="4"/><rect x="-12" y="87" width="24" height="22" rx="3" fill="#d5f542"/><rect x="38" y="127" width="30" height="22" rx="3" fill="#b9c98b"/><rect x="90" y="167" width="30" height="22" rx="3" fill="#b9c98b"/>'
];
const outfits=['#667956','#526e76','#53685e','#737c53','#8a7656','#536b58'];
const occupationArt=occupationScenes.map((scene,i)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 320"><defs><linearGradient id="bg"><stop stop-color="#151515"/><stop offset="1" stop-color="#35432b"/></linearGradient><linearGradient id="shade"><stop stop-color="#151515"/><stop offset=".37" stop-color="#151515"/><stop offset=".7" stop-color="#151515" stop-opacity=".66"/><stop offset="1" stop-color="#151515" stop-opacity=".44"/></linearGradient></defs><rect width="640" height="320" fill="url(#bg)"/><g transform="translate(445 18)" opacity=".85">'+scene+'</g><g transform="translate(490 20)"><path d="M-65 300v-64q0-64 68-79h38q66 15 66 79v64z" fill="'+outfits[i]+'"/><path d="M8 151v35l14 12 17-12v-35" fill="#a98165"/><ellipse cx="22" cy="108" rx="39" ry="49" fill="#b98d70"/><path d="M-16 106q-13-61 38-62 48 0 41 55l-13-21-58 1z" fill="#282b25"/>'+(i===0||i===1||i===4?'<path d="M-23 86q0-49 45-49t45 49z" fill="#c6da68"/><rect x="-29" y="82" width="104" height="9" rx="4" fill="#d5f542"/>':'')+'<path d="M-46 215 1 193l21 29 21-29 48 22M22 222v78" fill="none" stroke="#c3cba8" stroke-width="4"/><path d="M-38 260h36v32h-36z" fill="#d5f542" opacity=".5"/><path d="M10 119q12 8 24 0" fill="none" stroke="#684b3a" stroke-width="2"/></g><rect width="640" height="320" fill="url(#shade)"/></svg>'));
function OccupationBackdrop(){
  const [index,setIndex]=useState(0);
  const [motion,setMotion]=useState(false);
  const [foreground,setForeground]=useState(AppState.currentState==='active'||AppState.currentState==null);
  const fade=useRef(new Animated.Value(1)).current;
  useEffect(()=>{let alive=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setMotion(!v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',v=>setMotion(!v));const app=AppState.addEventListener('change',v=>setForeground(v==='active'));return()=>{alive=false;sub.remove();app.remove()}},[]);
  useEffect(()=>{
    if(!motion||!foreground){fade.setValue(1);return;}
    let alive=true;
    const timer=setTimeout(()=>{
      Animated.timing(fade,{toValue:0,duration:900,useNativeDriver:Platform.OS!=='web'}).start(({finished})=>{
        if(finished&&alive){setIndex(i=>(i+1)%occupationArt.length);fade.setValue(1);}
      });
    },3400);
    return()=>{alive=false;clearTimeout(timer);fade.stopAnimation();};
  },[index,motion,foreground,fade]);
  const layer={position:'absolute' as const,top:0,right:0,bottom:0,left:0};
  return <View pointerEvents="none" accessible={false} style={layer}>
    <Image accessible={false} source={{uri:occupationArt[(index+1)%occupationArt.length]}} contentFit="cover" style={layer}/>
    <Animated.View style={[layer,{opacity:fade}]}><Image accessible={false} source={{uri:occupationArt[index]}} contentFit="cover" style={layer}/></Animated.View>
  </View>;
}
export function PlanTeaser({open,compact=false}:{open:()=>void;compact?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityLabel="Compare Swaan Plus and Pro" onPress={open}
    style={({pressed})=>({backgroundColor:ink,borderRadius:14,overflow:'hidden',padding:compact?12:16,gap:compact?6:10,opacity:pressed ? 0.82 : 1})}>
    {compact?<Image accessible={false} source={{uri:premiumArtwork}} contentFit="cover" style={{position:'absolute',top:0,right:0,bottom:0,left:0}}/>:<OccupationBackdrop/>}
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Text style={{color:lime,fontSize:compact?15:18,fontWeight:'700',flex:1}}>Swaan Plus & Pro</Text>
      <Text style={{color:lime,fontSize:18}}>↗</Text>
    </View>
    {!compact&&<Text style={{color:'white',fontSize:16,fontWeight:'600'}}>One account. Endless opportunities.</Text>}
    <Text style={{fontSize:13,lineHeight:19,color:'#E4E6DF'}}>{compact?'Compare plans · From ₹149/month':'One plan for Jobs, Hiring and Skills. Boost your visibility and reach more people.'}</Text>
    {!compact&&<View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:10}}>
      <Text style={{color:'white',fontSize:13}}>From ₹149/month</Text>
      <Text style={{backgroundColor:lime,borderRadius:10,color:ink,paddingHorizontal:12,paddingVertical:9,fontWeight:'700',fontSize:13}}>Compare plans →</Text>
    </View>}
  </Pressable>;
}
export function PlanComparison({annual=false,active=false}:{annual?:boolean;active?:boolean}={}){
  const {member}=useSession();
  const [coupon,code]=useState('');
  const [summary,print]=useState('');
  const [loading,wait]=useState(false);
  async function quote(name:string){
    if(loading)return;
    wait(true);print('');
    const body=new FormData();
    body.append('currency','INR');body.append('tier',name.toLowerCase());body.append('period',yearly?'annual':'monthly');body.append('coupon',coupon.trim());
    try{
      const res=await fetch(api+'?work=quote',{method:'POST',credentials:'include',headers:{'X-Swaan-Preview':'1'},body});
      const data=await res.json();
      print(res.ok?'Swaan '+name+' · ₹'+(data.due/100).toLocaleString('en-IN')+(yearly?' / year':' / month')+(data.discount?' · Save ₹'+data.discount/100:'')+' · Checkout not enabled':data.error||'Price unavailable');
    }catch{print('Could not check this price. Please retry.');}finally{wait(false);}
  }
  const [yearly,setYearly]=useState(annual);
  const [expanded,toggle]=useState(false);
  return <View style={{gap:14}}>
    <Text style={{fontSize:14,color:'#50534C',lineHeight:20}}>One subscription covers Jobs, Hiring and Skills. Basic searching, applications, vacancy posts and skill listings stay free.</Text>
    <View style={{flexDirection:'row',backgroundColor:paper,padding:3}}>
      {['Monthly','Yearly'].map((label,i)=>{
        const chosen=yearly===!!i;
        return <Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:chosen}} disabled={loading} onPress={()=>{setYearly(!!i);print('');}}
          style={{flex:1,minHeight:40,justifyContent:'center',backgroundColor:chosen?ink:paper}}>
          <Text style={{textAlign:'center',color:chosen?'white':ink,fontWeight:'600'}}>{label}</Text>
        </Pressable>;
      })}
    </View>
    <View style={{flexDirection:'row',gap:8}}>
      {plans.map((plan,i)=><View key={plan.name} style={{flex:1,padding:12,backgroundColor:i?lime:paper,gap:5}}>
        <Text style={{fontSize:15,fontWeight:'700'}}>Swaan {plan.name}</Text>
        <Text style={{fontSize:22,fontWeight:'700'}}>₹{(yearly?plan.annual:plan.monthly).toLocaleString('en-IN')}</Text>
        <Text style={{fontSize:12}}>{yearly?'per year':'per month'}</Text>
        {yearly&&<Text style={{fontWeight:'700',fontSize:12}}>Save ₹{plan.monthly*12-plan.annual}/year</Text>}
        <Text style={{fontSize:12,lineHeight:17,color:'#373A32'}}>{plan.audience}</Text>
      </View>)}
    </View>
    {member&&!active&&<View style={{gap:8}}>
      <TextInput accessibilityLabel="Coupon code" editable={!loading} maxLength={40} value={coupon} onChangeText={v=>{code(v);print('');}} placeholder="Coupon code (optional)" style={{padding:10,fontSize:16,backgroundColor:paper}}/>
      <View style={{flexDirection:'row',gap:8}}>{plans.map(p=><Pressable key={p.name} disabled={loading} accessibilityRole="button" onPress={()=>quote(p.name)} style={{flex:1,backgroundColor:ink,borderRadius:10,padding:10}}><Text style={{textAlign:'center',color:paper,fontWeight:'600'}}>Check {p.name} price</Text></Pressable>)}</View>
      {(!!summary||loading)&&<Text accessibilityLiveRegion="polite">{loading?'Checking price…':summary}</Text>}
    </View>}
    <Text style={{fontSize:15,fontWeight:'700'}}>Monthly benefits</Text>
    <View>{[['Included','Plus','Pro'],...comparisons].map(([label,plus,pro],i)=>
      <View key={label} style={{flexDirection:'row',alignItems:'center',backgroundColor:i?'white':paper,borderBottomWidth:i?1:0,borderColor:'#E4E6DF',paddingVertical:10}}>
        {[label,plus,pro].map((value,k)=><Text key={k} style={{flex:k?1:1.6,textAlign:k?'center':'left',paddingHorizontal:4,fontSize:12,lineHeight:17,fontWeight:!i||k===2?'700':'400'}}>{value}</Text>)}
      </View>)}</View>
    <Text style={{fontSize:14,lineHeight:21}}><Text style={{fontWeight:'700'}}>Both plans include </Text>unlimited applications, multiple professional profiles, profile visitors, interested customers, Live Job Finder, the skill marketplace and bidding.</Text>
    <Text style={{fontSize:14,lineHeight:21}}><Text style={{fontWeight:'700'}}>Pro adds </Text>priority in relevant searches, featured expert eligibility, WhatsApp for recruitment and advanced bidding and offer insights.</Text>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>toggle(!expanded)} style={{flexDirection:'row',alignItems:'center',minHeight:44}}>
      <Text style={{fontWeight:'700',flex:1}}>Subscription rules</Text><Text style={{fontSize:20}}>{expanded?'−':'+'}</Text>
    </Pressable>
    {expanded&&rules.map(([name,detail])=><Text key={name} style={{lineHeight:20,fontSize:14}}><Text style={{fontWeight:'700'}}>{name}. </Text>{detail}</Text>)}
  </View>;
}
