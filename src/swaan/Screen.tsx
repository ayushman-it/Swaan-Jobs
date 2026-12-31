import {glassWeb,glassSurface} from './glass';
import {PlanTeaser} from './Plans';
import {PushWelcome} from './Push';
import {Hiring} from './TabPages';
import {DemoExplore,DemoTracking,DemoCandidate} from './DemoDiscovery';
import {Auth} from './Auth';
import {PageMotion,Loading,Panel} from './Motion';
import {SideMenu} from './SideMenu';
import {lazy,Suspense} from 'react';
import {fieldErrors,FieldError,useValidation} from './validation';
import {DemoConversation} from './Conversation';
import {DemoJob,DemoCompany} from './JobDetail';
import { Workspace } from './Workspace';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { MenuView } from '@expo/ui/community/menu';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, PanResponder, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { cities, couponTarget, destination, ids, screens, safeFields, type Form } from './model';
import { hosted, initial, useSession } from './session';
import { PremiumDetails, Button, Introduction, Logo, s, type Go } from './ui';
import { Jobs, SponsoredBanner } from './Jobs';
import { Chevron, Inbox, Profile, Radar, MenuPage } from './TabPages';
const Courses=lazy(()=>import('./Courses').then(module=>({default:module.Courses})));

const subscribe = () => () => {};

const tabs = [['home','Home'],['radar','Job Map'],['times','Times'],['inbox-list','Inbox'],['profile','Profile']];
const tabIcons: Record<string,number> = {
  home: require('../../assets/swaan/a1c08db8e2b5e56e.svg'),
  search: require('../../assets/swaan/0ebcb5601e6d2f31.svg'),
  radar: require('../../assets/swaan/0db14b6464235bd6.svg'),
  'inbox-list': require('../../assets/swaan/6c0ade88b0b8bfc4.svg'),
  profile: require('../../assets/swaan/49325c3bc91c11c1.svg'),
  'admin-overview': require('../../assets/swaan/49325c3bc91c11c1.svg'),
  'desktop-directory': require('../../assets/swaan/b672e5aaf17d0531.svg'),
};

export function tabInset(bottom:number,os:string){
  return Math.max(8,bottom-(os==='ios'||os==='web'?14:0));
}

export function BottomTabs({base, admin, go,embedded=false}:{base:string; admin:boolean; go:Go;embedded?:boolean}) {
  const navigate=(key:string)=>{if(key==='times'){if(base!=='times')router.push('/times');}else go(key);};
  const items = admin ? [['admin-overview','Admin'],['desktop-directory','Screens'],['home','Home']] : tabs;
  const active = base.startsWith('explore-') || ['job','saved-jobs','saved-confirmation','matches'].includes(base)
    ? 'home' : base==='search'||base==='candidates'?'home':base==='chat' ? 'inbox-list' : admin ? 'admin-overview' : base;
  // All tabs use the same safe-area inset. Only overlay feeds that reserve space below their last item.
  const {member,navAvatar,navInitials}=useSession();
  const {bottom}=useSafeAreaInsets();
  const [barWidth,setBarWidth]=useState(0);
  const index=Math.max(0,items.findIndex(([key])=>key===active));
  const targetIndex=useRef(index);targetIndex.current=index;
  const widthRef=useRef(0);widthRef.current=barWidth;
  const goRef=useRef(navigate);goRef.current=navigate;
  const itemsRef=useRef(items);itemsRef.current=items;
  const position=useRef(new Animated.Value(index)).current;
  const start=useRef(index);
  const dragging=useRef(false);
  useEffect(()=>{if(!dragging.current)Animated.spring(position,{toValue:index,useNativeDriver:false,speed:22,bounciness:0}).start();},[index,position]);
  const gesture=useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>9&&Math.abs(g.dx)>Math.abs(g.dy)*1.5,
    onPanResponderGrant:()=>{dragging.current=true;position.stopAnimation();start.current=targetIndex.current;},
    onPanResponderMove:(_,g)=>{const cell=Math.max(1,(widthRef.current-10)/itemsRef.current.length);position.setValue(Math.max(0,Math.min(itemsRef.current.length-1,start.current+g.dx/cell)));},
    onPanResponderRelease:(_,g)=>{const cell=Math.max(1,(widthRef.current-10)/itemsRef.current.length);const next=Math.max(0,Math.min(itemsRef.current.length-1,Math.round(start.current+g.dx/cell+(Math.abs(g.vx)>0.55?Math.sign(g.dx)*0.35:0))));dragging.current=false;Animated.spring(position,{toValue:next,useNativeDriver:false,speed:22,bounciness:0}).start();if(next!==targetIndex.current)goRef.current(itemsRef.current[next][0]);},
    onPanResponderTerminate:()=>{dragging.current=false;Animated.spring(position,{toValue:targetIndex.current,useNativeDriver:false,speed:22,bounciness:0}).start();},
    onPanResponderTerminationRequest:()=>true,
  })).current;
  const floating=base==='inbox-list'||base==='home'||base==='search'||base==='radar'||(member&&base==='profile');
  return <View nativeID="swaan-floating" pointerEvents="box-none" style={[{paddingHorizontal:14,paddingTop:8,paddingBottom:tabInset(bottom,Platform.OS),flexShrink:0},floating&&!embedded&&{position:'absolute',bottom:0,left:0,right:0,zIndex:8}]}>
    <View nativeID="swaan-tabs" accessibilityRole="tablist" onLayout={e=>setBarWidth(e.nativeEvent.layout.width)} {...gesture.panHandlers} style={{
      width:'100%',maxWidth:480,alignSelf:'center',flexDirection:'row',padding:5,borderRadius:40,
      ...glassSurface,backgroundColor:Platform.OS==='web'?'rgba(255,255,255,0.67)':'rgba(255,255,255,0.94)',shadowColor:'#151515',shadowOpacity:0.05,shadowRadius:5,shadowOffset:{width:0,height:2},elevation:1}}>
      {barWidth>10&&<Animated.View pointerEvents="none" style={{position:'absolute',left:5,top:5,bottom:5,width:(barWidth-10)/items.length,borderRadius:30,borderWidth:1,borderColor:'rgba(255,255,255,.85)',backgroundColor:'rgba(213,245,66,.36)',...glassWeb(8),transform:[{translateX:Animated.multiply(position,(barWidth-10)/items.length)}]}}/>}
      {items.map(([key,title])=>{
        const selected=key===active;
        return <Pressable key={key} accessibilityRole="tab" accessibilityLabel={title}
          accessibilityState={{selected}} onPress={()=>navigate(key)}
          style={({pressed})=>({flex:1,alignItems:'center',justifyContent:'center',minHeight:49,
            borderRadius:30,backgroundColor:selected&&barWidth<=10?'rgba(21,21,21,0.09)':pressed?'rgba(21,21,21,0.05)':'transparent'})}>
          <View>
            {key==='profile'&&member&&navAvatar?<Image source={{uri:navAvatar}} contentFit="cover" style={{width:26,height:26,borderRadius:13,borderWidth:1,borderColor:'#D0D5C5'}}/>:key==='profile'&&member&&navInitials?<View style={{width:26,height:26,borderRadius:13,backgroundColor:'#E5EBD4',alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:11,fontWeight:'800',color:'#151515'}}>{navInitials}</Text></View>:<Image source={key==='times'?{uri:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 7h4v5H7zM14 7h3M14 11h3M7 16h10"/></svg>')}:tabIcons[key]} accessible={false} contentFit="contain" style={{width:23,height:23,opacity:selected?1:0.86}}/>}
            {(key==='search'||key==='radar')&&<View accessible={false} style={{position:'absolute',bottom:-2,right:-5,
              width:9,height:9,borderRadius:5,borderWidth:1.5,borderColor:'white',backgroundColor:'#EA2347'}}/>}
          </View>
          <Text numberOfLines={1} style={{fontSize:9,lineHeight:12,marginTop:3,fontWeight:selected?'700':'500',color:'#151515'}}>{title}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}
const summaries:Record<string,string[]> = {
  'vacancy-preview':['vacancy','vacancy-requirements'], 'manage-vacancy':['vacancy'],
  'company-review':['company-onboarding','company-verification'], 'my-job-profiles':['create-job-profile','resume-manager'],
  'my-skill-listings':['create-skill-listing'], 'my-offers':['submit-offer'], 'browse-requirements':['post-requirement'],
  'upcoming-booking':['booking'], 'skill-checkout':['booking'], 'coupon-details':['create-edit-coupon'],
  'profile':['setup','profile-preferences'], 'payout-tracking':['withdrawal-request'],
};
const edits:Record<string,string> = {'edit-job-profile':'create-job-profile','edit-skill-listing':'create-skill-listing','reschedule':'booking'};
const transitions:Record<string,[string,string]> = {
  'vacancy-published':['listings','Open'], 'paused-listings':['listings','Paused'], 'filled-listings':['listings','Filled'],
  'deleted-listings':['listings','Removed'], 'verification-pending':['employer','Verification pending'],
  'verification-approved':['employer','Verified in demo'], 'freelancer-active':['availability','Available'],
  'freelancer-inactive':['availability','Paused'], 'notifications-read':['alerts','All read'],
  'booking-confirmation':['my-bookings','Confirmed'], 'in-progress':['my-bookings','In progress'],
  completion:['my-bookings','Completed'], 'upcoming-booking':['my-bookings','Upcoming'],
  'whatsapp-enabled':['whatsapp-settings','Enabled in demo'],
};

function LocationPicker() {
  const {demo,update}=useSession();
  const selectCity=(city:string)=>{
    if(cities.includes(city)) update({city});
  };
  const trigger=<View style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:44}}>
    <Image source={require('../../assets/swaan/27fdead8b4f295c9.svg')} style={{width:18,height:18}} contentFit="contain"/>
    <View style={{flexShrink:1}}>
      <Text style={{fontSize:11,color:'#595959'}}>Your location</Text>
      <Text numberOfLines={1} style={{fontSize:12,fontWeight:'700',color:'#151515'}}>{demo.city}, IN</Text>
    </View>
    <Image source={require('../../assets/swaan/6bdd1d74ca4103e8.svg')} style={{width:12,height:12}} contentFit="contain"/>
  </View>;
  return <View style={{flexShrink:1,maxWidth:150}}>
    {Platform.OS==='web' ? <>
      {trigger}
      <select aria-label="Your location" value={demo.city} onChange={event=>selectCity(event.currentTarget.value)}
        style={{position:'absolute',inset:0,width:'100%',height:'100%',cursor:'pointer',opacity:0}}>
        {cities.map(city=><option key={city} value={city}>{city}, IN</option>)}
      </select>
    </> : <MenuView shouldOpenOnLongPress={false}
      actions={cities.map(city=>({id:city,title:city+', IN',state:city===demo.city?'on':'off'}))}
      onPressAction={({nativeEvent})=>selectCity(nativeEvent.event)}>
      {trigger}
    </MenuView>}
  </View>;
}

function Directory({go,desktop}:{go:Go;desktop:boolean}) {
  const [query,setQuery] = useState('');
  const [group,setGroup] = useState(desktop?'Desktop':'Mobile');
  return <>
    <TextInput style={s.input} accessibilityLabel="Find a screen" placeholder="Find a screen" placeholderTextColor="#595959" value={query} onChangeText={setQuery}/>
    <View style={s.row}>{['Mobile','Desktop','Admin'].map(g=><Button key={g} primary={group===g} label={g} onPress={()=>setGroup(g)}/>)}</View>
    {ids.filter(key=>(key.startsWith('desktop-')?'Desktop':key.startsWith('admin-')||key.startsWith('coupon-management')||['create-edit-coupon','coupon-details'].includes(key)?'Admin':'Mobile')===group &&
      screens[key].name.toLowerCase().includes(query.toLowerCase())).map(key=><Button key={key} label={screens[key].name} onPress={()=>go(key)}/>)}
  </>;
}
export function Screen({id,listing,returnTo}:{id:string;listing?:string;returnTo?:string}) {
  const spec = screens[id];
  const base = spec.errorFor ?? spec.base;
  useEffect(()=>{
    if(Platform.OS!=='web'||base!=='chat')return;
    const viewport=window.visualViewport;
    const element=document.getElementById('swaan-chat');
    if(!element)return;
    const previous=element.getAttribute('style');
    const properties=['position','top','left','width','height','min-height','max-height','overflow'] as const;
    const old=properties.map(key=>[key,element.style.getPropertyValue(key)] as const);
    let frame=0;
    const adjust=()=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        if(viewport&&viewport.scale!==1)return;
        Object.assign(element.style,{position:'fixed',top:(viewport?.offsetTop||0)+'px',left:(viewport?.offsetLeft||0)+'px',width:(viewport?.width||window.innerWidth)+'px',height:(viewport?.height||window.innerHeight)+'px',minHeight:'0',maxHeight:'none',overflow:'hidden'});
      });
    };
    adjust();
    viewport?.addEventListener('resize',adjust);
    viewport?.addEventListener('scroll',adjust);
    window.addEventListener('resize',adjust);
    document.addEventListener('focusin',adjust);
    document.addEventListener('focusout',adjust);
    return ()=>{cancelAnimationFrame(frame);viewport?.removeEventListener('resize',adjust);viewport?.removeEventListener('scroll',adjust);window.removeEventListener('resize',adjust);document.removeEventListener('focusin',adjust);document.removeEventListener('focusout',adjust);for(const [key,value] of old){if(value)element.style.setProperty(key,value);else element.style.removeProperty(key);}if(previous===null&&!element.getAttribute('style'))element.removeAttribute('style');};
  },[base]);
  const desktop = id.startsWith('desktop-');
  const admin = id.startsWith('admin-')||['create-edit-coupon','coupon-details','coupon-management'].includes(id);
  const {width} = useWindowDimensions();
  const hydrated = useSyncExternalStore(subscribe,()=>true,()=>false);
  const wide = width>=900 && (Platform.OS!=='web'||hydrated);
  const {demo, update, notify, member, accountId, unreadCount} = useSession();
  const [exploreQuery,setExploreQuery]=useState('');
  const isExplore=base==='search'||base==='candidates'||base==='explore-all-jobs';
  const [plans,setPlans]=useState(false);
  const [drawer,setDrawer]=useState(false);
  const [showPassword,reveal]=useState(false);
  const [busy,setBusy]=useState(false);
  const leftSplash=useRef(false);
  function finishSplash(){
    if(leftSplash.current)return;
    leftSplash.current=true;
    router.replace({pathname:'/',params:{screen:'welcome'}});
  }
  useEffect(()=>{
    if(base!=='splash')return;
    const timer=setTimeout(finishSplash,2000);
    return ()=>clearTimeout(timer);
  },[base]);
  const vacancy=demo.statuses.listings||'Open';
  const listingTitle=demo.forms.vacancy?.['Job title']||'Operations Executive';
  const listingStates:Record<string,string>={'deleted-listings':'Removed','paused-listings':'Paused','filled-listings':'Filled'};
  const emptyGroup=!!listingStates[base] && listingStates[base]!==vacancy;
  const description=base==='listings'?'Open vacancies • '+(vacancy==='Open'?1:0):
    emptyGroup?'No vacancies in this group.':
    listingStates[base]||base==='manage-vacancy'?listingTitle+' · '+vacancy:spec.description;
  const formKey=edits[base]??base;
  const [draft,setDraft] = useState<Form>(demo.forms[formKey]??{});
  const form=useValidation(fieldErrors(spec.fields,draft,base),!!spec.errorFor);
  const directory=base==='mobile-directory';
  const auth=['sign-in','sign-up','setup','forgot-password','reset-sent','new-password','profile-preferences','landing'].includes(base);
  const go:Go = target=>{
    if(target==='premium'&&!directory&&!admin){setDrawer(false);setPlans(true);return;}
    if(target==='menu'&&!directory&&!admin){setDrawer(true);return;}
    const next=directory?target:destination(target,desktop);
    if(next!==id) router.push({pathname:'/',params:{screen:next,...(auth&&listing?{listing}:{}),...(auth&&returnTo?{returnTo}:{})}});
  };
  const back=()=>router.canGoBack()?router.back():go(auth?'welcome':'home');
  if(base==='splash'||base==='welcome')return <SafeAreaView style={s.fill}><Introduction go={base==='splash'?finishSplash:go} splash={base==='splash'}/></SafeAreaView>;

  async function act(label:string,target:string,index:number) {
    if(busy)return;
    const patch:Partial<typeof demo>={};
    const forms={...demo.forms};
    if(index===0 && spec.fields.length){
      if(!form.check())return;
      forms[formKey]={...forms[formKey],...safeFields(draft)};
      if(base==='coupon-entry'){
        target=couponTarget(draft['Coupon code']);
        patch.coupon=target==='coupon-applied';
      }
    }
    if(base==='delete-profile'&&!index) delete forms['create-job-profile'];
    if(base==='delete-skill-listing'&&!index) delete forms['create-skill-listing'];
    if(target==='saved-confirmation') patch.saved=Array.from(new Set([...demo.saved,demo.job]));
    if(target==='application-success')patch.applications={...demo.applications,[demo.job]:'Applied · '+label};
    if(target==='payment-success')patch.plus=true;
    if(base==='cancel-renewal'&&!index)patch.plus=false;
    if(target==='visitors-locked'&&demo.plus)target='visitors-unlocked';
    const statuses={...demo.statuses};
    const state=transitions[target];
    if(state && !(base==='listings'&&listingStates[target])) statuses[state[0]]=state[1];
    if(base==='delete-vacancy'&&index===0){
      notify({message:'Vacancy removed',undo:()=>{
        update({statuses:{...statuses,listings:vacancy}});
        go('listings');
      }});
    } else if((base==='delete-profile'||base==='delete-skill-listing')&&index===0){
      notify({message:base==='delete-profile'?'Job profile removed':'Skill listing removed',undo:()=>update({forms:demo.forms})});
    } else if(target==='saved-confirmation') notify({message:'Job saved'});

    else if(target==='application-success') notify({message:'Demo application recorded'});
    if(target==='applicant-updated')statuses.applicants=label;
    if(base==='cancellation'&&!index)statuses['my-bookings']='Cancelled';
    if(base==='offer-decision')statuses['my-offers']=label;
    if(base==='whatsapp-settings'&&label==='Disable')statuses[base]='Disabled';
    if(base.startsWith('admin-')&&label==='Save demo decision')statuses[target]='Recorded locally';
    if(label==='Sign out'){update(initial);if(router.canDismiss())router.dismissAll();router.replace({pathname:'/',params:{screen:'welcome'}});return;}
    update({...patch,forms,statuses});
    go(target);
  }
  const navigation=admin?ids.filter(k=>k.startsWith('admin-')).map(k=>[k,screens[k].title]) :[...tabs,['search','Explore'],['employer','Hiring'],['discover-skills','Swaan Skills'],['menu','Menu'],...(member?[]:[['mobile-directory','All screens']])];
  const sidebar = wide&&!auth&&!directory;
  const hasTabs=!sidebar&&!auth&&!directory&&base!=='chat'&&base!=='job';
  const intro = base==='home';
  const google=-1;
  const action=(i:number)=>{
    const [label,target]=spec.actions[i];
    return <Button key={label} primary={i===0} label={busy&&i===0?(base==='sign-up'?'Creating account…':'Signing in…'):label} onPress={()=>act(label,target,i)}/>;
  };
  return <SafeAreaView edges={hasTabs?['top','left','right']:base==='chat'&&Platform.OS==='web'?['top','left','right']:undefined} nativeID={hasTabs?'swaan-tab-screen':base==='chat'?'swaan-chat':'swaan-screen'} style={[s.fill,{backgroundColor:'#F5F6F1'}]}>
    <KeyboardAvoidingView style={{flex:1,minHeight:0}} behavior={Platform.OS==='ios'?'padding':undefined}>
      <View style={{flex:1,flexDirection:'row',width:'100%',maxWidth:base==='radar'?undefined:sidebar?1180:620,alignSelf:'center'}}>
        {sidebar&&<ScrollView style={{maxWidth:245,backgroundColor:'#fafafa'}} contentContainerStyle={{padding:22,gap:6}}>
          <Logo/>{!admin&&<PlanTeaser compact open={()=>setPlans(true)}/>}{navigation.map(([key,title])=><Text accessibilityRole="link" style={[s.link,{color:key===base?'#165aa6':'#333'}]} key={key} onPress={()=>key==='times'?router.push('/times'):go(key)}>{title}</Text>)}
        </ScrollView>}
        <View style={s.fill}>
          {base!=='chat'&&base!=='job'&&<><View style={[s.row,{minHeight:isExplore?48:60,flexShrink:0,backgroundColor:intro?'rgba(255,255,255,.83)':'#fff',...(intro?glassWeb(18):{}),zIndex:1,gap:4,paddingHorizontal:8,borderBottomWidth:1,borderColor:'#E4E6DF'}]}>
            {!intro && base!=='radar' &&
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={{width:isExplore?32:44,height:44,alignItems:'center',justifyContent:'center'}}><Chevron back/></Pressable>}
            {<Pressable accessibilityLabel="Swaan Jobs" accessibilityRole="link" onPress={()=>go(auth?'welcome':'home')}><Logo size={width<360?88:width<400?96:116}/></Pressable>}
            <View style={{flex:1}}/>
            {!isExplore&&(intro||base==='radar'||(member&&base.startsWith('explore-')))&&<LocationPicker/>}
            {!auth&&!directory&&base!=='alerts'&&<Pressable accessibilityRole="button" accessibilityLabel={unreadCount?unreadCount+" unread notifications":"Notifications"} onPress={()=>go('alerts')}
              style={{width:isExplore?32:40,height:44,alignItems:'center',justifyContent:'center'}}>
              <Image source={require('../../assets/swaan/dd2cc579b6377bce.svg')} style={{width:24,height:24}}/>
              {unreadCount>0&&<Text style={{position:'absolute',top:1,right:0,backgroundColor:'#D5F542',color:'#151515',fontSize:11,fontWeight:'700',paddingHorizontal:4,lineHeight:16}}>{unreadCount>99?'99+':unreadCount}</Text>}
            </Pressable>}
            {!auth&&!directory&&base!=='menu'&&
              <Pressable accessibilityRole="button" accessibilityLabel={admin?'Directory':'Menu'}
                onPress={()=>go(admin?'desktop-directory':'menu')} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>
                <Image source={require('../../assets/swaan/b672e5aaf17d0531.svg')} style={{width:28,height:28}}/>
              </Pressable>}
          </View>
          </>}
          {base==='home'&&member&&!!accountId&&<PushWelcome account={accountId}/>}
          <PageMotion staticLayout={base==='chat'}>
          {hosted&&['sign-in','sign-up','forgot-password'].includes(base)?<Auth base={base} go={go} listing={listing} returnTo={returnTo}/>:
           base==='courses'||base==='upload-course'?<Suspense fallback={<Loading/>}><Courses upload={base==='upload-course'} go={go}/></Suspense>:
           !member&&['applications','application-details','withdraw-application','withdrawn'].includes(base)?<DemoTracking go={go} listing={listing}/>:!member&&['search','candidates'].includes(base)?<DemoExplore go={go} listing={base==='candidates'?'candidates':listing} headerSearch={exploreQuery} onSearch={setExploreQuery}/>:member||['alerts','notifications-read','products','my-job-profiles','create-job-profile','resume-manager','my-skill-listings','create-skill-listing','edit-skill-listing','discover-skills'].includes(base)?<Workspace base={base} go={go} listing={listing} headerSearch={isExplore?exploreQuery:undefined} onSearch={isExplore?setExploreQuery:undefined}/>:base==='candidate-public'?<DemoCandidate go={go} listing={listing}/>:base==='company-public'?<DemoCompany go={go}/>:base==='job'?<DemoJob listing={listing} go={go}/>:base==='radar'?<Radar key={demo.city} go={go}/>:
           base==='chat'?<DemoConversation second={listing==='demo-cafe'}/>:base==='inbox-list'?<Inbox go={go}/>:
           base==='employer'?<Hiring go={go}/>:base==='profile'?<Profile go={go}/>:
           base==='menu'?<MenuPage go={go}/>:
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:wide?32:16,paddingTop:intro?0:wide?32:16,paddingBottom:intro?96:42,gap:14}}>
            {intro&&<SponsoredBanner inset={wide?32:16} go={go}/>}
            <View style={{gap:6}}>
              <Text accessibilityRole="header" style={intro?s.muted:s.title}>{spec.title}</Text>
              <Text style={intro?s.title:s.muted}>{base==='checkout'&&demo.coupon?'Monthly Plus • ₹134.10 with SWAAN10':intro?'Explore jobs and talent in '+demo.city:description}</Text>
            </View>
            {demo.statuses[base]&&base!=='listings'&&<Text style={s.card}>{demo.statuses[base]}</Text>}
            {directory&&<Directory go={go} desktop={desktop}/>}
            {google>=0&&<>{action(google)}<Text style={[s.muted,{textAlign:'center'}]}>or</Text></>}

            <Jobs id={base} go={go}/>
            {summaries[base]?.map(key=>Object.entries(demo.forms[key]??{}).map(([label,value])=><Text key={label} style={s.muted}>{label} · {value}</Text>))}
            {spec.fields.map(field=><View key={field} style={{gap:7}}>
              <Text style={{fontSize:13,fontWeight:'700'}}>{field}</Text>
              <TextInput {...form.bind(field)} style={[s.input,auth&&{borderRadius:0},form.border(field)]} accessibilityLabel={field} editable={!busy}
                autoComplete={field==='Email address'?'email':field==='Password'?(base==='sign-up'?'new-password':'current-password'):'off'} autoCorrect={false}
                keyboardType={/email/i.test(field)?'email-address':field==='Amount'?'decimal-pad':'default'}
                autoCapitalize={/email|password/i.test(field)?'none':'sentences'}
                secureTextEntry={/password|mfa/i.test(field)&&!showPassword}
                onSubmitEditing={()=>{if(auth&&field==='Password'&&spec.actions.length)void act(spec.actions[0][0],spec.actions[0][1],0);}}
                placeholderTextColor="#595959" placeholder={field==='Email address'?'you@example.com':'Enter '+field.toLowerCase()}
                value={draft[field]??''} onChangeText={value=>setDraft({...draft,[field]:value})}/>
              <FieldError message={form.message(field)}/>
              {auth&&field==='Password'&&<Pressable accessibilityRole="button" onPress={()=>reveal(v=>!v)}>
                <Text style={[s.link,{textAlign:'right'}]}>{showPassword?'Hide password':'Show password'}</Text>
              </Pressable>}
            </View>)}
            {spec.actions.map(([,target],i)=>{
              if(spec.actions[i][0]==='Continue with Google')return null;
              if(hosted && base==='sign-in'&&i>1)return null;
              if (i===google || (intro && ['search','vacancy'].includes(target))) return null;
              if(base==='listings'&&target==='manage-vacancy')return vacancy==='Open'?
                <Button key={target} label={listingTitle} primary onPress={()=>go(target)}/>:null;
              if(emptyGroup&&target==='vacancy-published')return null;
              if(base==='manage-vacancy'&&vacancy==='Removed')return i===0?
                <Button key="list" label="All listings" onPress={()=>go('listings')}/>:null;

              return action(i);
            })}
          </ScrollView>}
          </PageMotion>
          {hasTabs&&<BottomTabs base={base} admin={admin} go={go}/>}
        </View>
      </View>
    </KeyboardAvoidingView>
    <Panel open={plans} close={()=>setPlans(false)}>
      <View style={[s.row,{paddingHorizontal:18,paddingVertical:12}]}>
        <Text style={[s.title,{flex:1}]}>Swaan Plus & Pro</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close plans" onPress={()=>setPlans(false)} style={{padding:8}}><Text style={{fontSize:21}}>×</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={{paddingHorizontal:18,paddingBottom:24}}>{plans&&<PremiumDetails onExplore={()=>{setPlans(false);go('home');}}/>}</ScrollView>
    </Panel>
    {!plans&&!auth&&!admin&&<SideMenu plans={()=>{setDrawer(false);setPlans(true);}} open={drawer} close={()=>setDrawer(false)} base={base} go={go}/>}
  </SafeAreaView>;
}
