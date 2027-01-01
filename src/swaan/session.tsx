import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import type { Form } from './model';

// Demo fields are for fictional data. Authentication tokens stay in HttpOnly cookies.
export const initial = {
  city: 'Hyderabad',
  job: 0, saved: [] as number[], applications: {} as Form, forms: {} as Record<string,Form>,
  messages: [] as string[], statuses: {} as Form, coupon: false, plus: false,
};
type State = typeof initial;
type Notice = {message:string; undo?:()=>void};
const origin=Platform.OS==='web'?(typeof window!=='undefined'&&/^\/swaanjobs(?:\/|$)/.test(window.location.pathname)?'/swaanjobs':''):process.env.EXPO_PUBLIC_SWAAN_ORIGIN||'';
export const api=origin+'/api/session.php';
export const hosted = Platform.OS==='web' ? process.env.EXPO_PUBLIC_SWAAN_PREVIEW==='1' : /^https:\/\/[a-z0-9.-]+$/i.test(origin);
function snapshot(state:State) {
  const {city,saved,job,applications,statuses,forms,messages,coupon,plus}=state;
  return JSON.stringify({city,saved,job,applications,statuses,forms,messages,coupon,plus,vacancy:statuses.listings||'Open'});
}
async function request(method:string,body?:string,revision=0,timeoutMs=10000) {
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),timeoutMs);
  try {
    const res=await fetch(api,{method,body,credentials:'include',signal:controller.signal,
      headers:{'Content-Type':'application/json','X-Swaan-Preview':'1','X-Swaan-Revision':String(revision)}});
    if(!res.ok) throw new Error((await res.json()).error||'Service unavailable');
    return await res.json();
  } finally { clearTimeout(timeout); }
}
export function requestCode(email:string,purpose:'signup'|'reset'|'login'){
  return request('POST',JSON.stringify({action:'request-code',email:email.trim(),purpose}),0,90000);
}
export function resetPassword(email:string,code:string,password:string){
  return request('POST',JSON.stringify({action:'reset',email:email.trim(),code,password}));
}
export function changePassword(currentPassword:string,newPassword:string){
  return request('POST',JSON.stringify({action:'change-password',currentPassword,newPassword}));
}
export function deleteAccount(password:string,confirm:string){
  return request('POST',JSON.stringify({action:'delete-account',password,confirm}));
}
const Context = createContext({navAvatar:'',navInitials:'',unreadCount:0,demo:initial, update: (_patch:Partial<State>)=>{},notify:(_notice:Notice)=>{},synced:false,
  accountId:"", member:false, signedIn:false, loading:false,otp:false,googleClient:'',login:async (_email:string,_password:string,_name?:string,_code?:string,_google?:boolean)=>{},loginWithCode:async (_email:string,_code:string)=>{},clearSession:()=>{}});
export const useSession = () => useContext(Context);
export function SessionProvider({children}:{children:ReactNode}) {
  const [demo,set] = useState(initial);
  const [accountId,setAccountId]=useState('');
  const [navAvatar,setNavAvatar]=useState(''),[navInitials,setNavInitials]=useState('');
  const [member,setMember]=useState(false);
  const [signedIn,setSignedIn]=useState(false);
  const [notice,notify]=useState<Notice>();
  const [unreadCount,setUnreadCount]=useState(0);
  useEffect(()=>{
    setUnreadCount(0);
    if(!member)return;
    let active=true;
    let latest:number|undefined;
    let timer:ReturnType<typeof setTimeout>;
    async function check(){
      try{
        if(Platform.OS==='web'&&document.hidden)return;
        const response=await fetch(api+'?work=unread-count',{credentials:'include',headers:{'X-Swaan-Preview':'1'}});
        if(!response.ok)return;
        const result=await response.json();
        if(!active)return;
        if(typeof result.navAvatar==='string')setNavAvatar(result.navAvatar);
        if(typeof result.navInitials==='string')setNavInitials(result.navInitials);
        setUnreadCount(result.total);
        if(latest!==undefined&&result.latest>latest){
          notify(current=>current??{message:result.candidateMatch?'Matching candidate nearby!':result.matchTitle?'New opportunity near you · '+result.matchTitle:'New activity · Check notifications'});
        }
        latest=Math.max(latest??0,result.latest);
      }catch{
        // Retry on the next interval after a network interruption.
      }finally{
        if(active){clearTimeout(timer);timer=setTimeout(check,5000);}
      }
    }
    const wake=(event:MessageEvent)=>{
      if(event.data?.type!=='swaan-activity'||event.origin!==window.location.origin)return;
      if(event.data?.body)notify(current=>current??{message:String(event.data.body)});
      window.dispatchEvent(new Event('swaan-activity'));
      clearTimeout(timer);void check();
    };
    const localWake=(event:Event)=>{
      const detail=(event as CustomEvent<{body?:string}>).detail;
      if(detail?.body)notify(current=>current??{message:String(detail.body)});
      clearTimeout(timer);void check();
    };
    if(Platform.OS==='web'){
      navigator.serviceWorker?.addEventListener('message',wake);
      window.addEventListener('swaan-activity',localWake);
    }
    void check();
    return ()=>{active=false;clearTimeout(timer);if(Platform.OS==='web'){navigator.serviceWorker?.removeEventListener('message',wake);window.removeEventListener('swaan-activity',localWake);}};
  },[member,accountId]);
  const [mode,setMode]=useState(hosted?'loading':'local');
  const [providers,setProviders]=useState({otp:false,googleClient:''});
  const [retry,reload]=useState(0);
  const queue=useRef(Promise.resolve());
  const previous=useRef(snapshot(initial));
  const version=useRef(0);
  function restore(result:{state:(State&{vacancy:string})|null;revision:number;user:string|null;otp?:boolean;googleClient?:string;navAvatar?:string;navInitials?:string}){
    setProviders({otp:!!result.otp,googleClient:result.googleClient||''});
    const data=result.state;
    version.current=result.revision;
    const next=data?{...initial,...data,statuses:{...data.statuses,listings:data.vacancy}}:initial;
    previous.current=snapshot(next);
    set(next);
    setAccountId(result.user||'');setNavAvatar(result.navAvatar||'');setNavInitials(result.navInitials||'');
    setMember(!!result.user&&result.user!=='demo');
    setSignedIn(!!result.user);
    setMode('ready');
  }
  useEffect(()=>{
    if(!hosted)return;
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    function check(attempt=0){
      request('GET').then(result=>{if(active)restore(result);}).catch(()=>{
        if(!active)return;
        if(attempt<1)timer=setTimeout(()=>check(attempt+1),700);
        else setMode('offline');
      });
    }
    check();
    return ()=>{active=false;clearTimeout(timer);};
  },[retry]);
  const send=(method:string,body?:string)=>{
    queue.current=queue.current.then(async()=>{
      const result=await request(method,body,version.current);
      version.current=result.revision||0;
    }).catch(()=>setMode('offline'));
  };
  useEffect(()=>{
    const body=snapshot(demo);
    if(signedIn&&mode==='ready'&&body!==previous.current){
      previous.current=body;
      send('PUT',body);
    }
  },[demo,mode,signedIn]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>notify(undefined),notice.undo?5500:3200);
    return ()=>clearTimeout(timer);
  },[notice]);
  const update = (patch:Partial<State>) => {
    if(patch===initial){
      if(hosted){
        queue.current=queue.current.then(async()=>{
          await request('DELETE');
          setSignedIn(false);setMember(false);set(initial);previous.current=snapshot(initial);notify(undefined);setMode('ready');
        }).catch(()=>notify({message:'Could not sign out. Check your connection and try again.'}));
        return;
      }
      setSignedIn(false);setMember(false);
      notify(undefined);
      previous.current=snapshot(initial);

    }
    set(old=>({...old,...patch}));
  };
  const login=async (email:string,password:string,name?:string,code?:string,google=false)=>{
    await queue.current;
    const result=await request('POST',JSON.stringify(google?{action:'google',code}:{email:email.trim().toLowerCase(),password,name,code}));
    if(!result.user)throw new Error('Could not open account.');
    restore(result);
  };
  const loginWithCode=async (email:string,code:string)=>{
    await queue.current;
    const result=await request('POST',JSON.stringify({action:'otp-login',email:email.trim().toLowerCase(),code}));
    if(!result.user)throw new Error('Could not open account.');
    restore(result);
  };
  if(hosted&&mode==='offline'&&!signedIn)return <View style={{flex:1,padding:26,gap:18,justifyContent:'center',backgroundColor:'white'}}>
    <Text accessibilityRole="alert" style={{fontSize:17,fontWeight:'600'}}>We couldn’t check your session.</Text>
    <Pressable accessibilityRole="button" onPress={()=>{setMode('loading');reload(n=>n+1);}} style={{padding:14,backgroundColor:'#151515'}}><Text style={{textAlign:'center',color:'white'}}>Retry connection</Text></Pressable>
  </View>;
  const clearSession=()=>{
    setSignedIn(false);setMember(false);setAccountId('');set(initial);previous.current=snapshot(initial);setMode('ready');
  };
  return <Context.Provider value={{...providers,navAvatar:member?navAvatar:'',navInitials:member?navInitials:'',accountId:member?accountId:"",unreadCount,demo,update,notify,synced:signedIn&&mode==='ready',login,loginWithCode,clearSession,member,signedIn,loading:mode==='loading'}}>
    {mode==='offline'&&<Text accessibilityRole="alert" style={{padding:10,backgroundColor:'#fff3cf'}}>Changes not synced. Reload to check the latest saved version.</Text>}
    {children}
    {notice&&<View style={{position:'absolute',bottom:96,maxWidth:'92%',alignSelf:'center',backgroundColor:'#171717',
      borderRadius:0,paddingLeft:12,paddingRight:4,minHeight:40,flexDirection:'row',alignItems:'center',gap:8}}>
      <Text accessibilityRole="alert" style={{flexShrink:1,maxWidth:300,fontSize:13,lineHeight:17,paddingVertical:8,color:'white'}}>{notice.message}</Text>
      <Pressable accessibilityRole="button" onPress={()=>{notice.undo?.();notify(undefined);}} accessibilityLabel={notice.undo?'Undo':'Dismiss'} style={{minWidth:38,minHeight:40,paddingHorizontal:6,alignItems:'center',justifyContent:'center'}}>
        <Text style={{fontWeight:'700',fontSize:notice.undo?13:18,color:'white'}}>{notice.undo?'Undo':'×'}</Text>
      </Pressable>
    </View>}
  </Context.Provider>;
}
