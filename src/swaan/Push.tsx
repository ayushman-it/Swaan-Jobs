import {useEffect,useState} from 'react';
import {Platform,Text,View} from 'react-native';
import {api} from './session';
import {Button,s} from './ui';

type Config=Record<string,string>;
declare global {interface Window {swaanMessaging?:(config:Config,enable:boolean)=>Promise<string|boolean>}}
async function request(action:string,account:string,token?:string){
  const body=action==='config'?undefined:new URLSearchParams({account,token:token||''});
  const result=await fetch(api+'?work=push-'+action,{method:body?'POST':'GET',body,credentials:'include',cache:'no-store',headers:{'X-Swaan-Preview':'1'}});
  if(!result.ok)throw Error('Push unavailable');
  return result.json();
}
const supported=()=>Platform.OS==='web'&&typeof window!=='undefined'&&!!window.swaanMessaging&&'Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator;
async function register(account:string,config:Config){
  const token=await window.swaanMessaging!(config,true);
  if(typeof token!=='string'||!token)throw Error('No token');
  await request('on',account,token);
}
export function usePush(account:string, welcome=false){
  const [state,set]=useState<{account:string;config:Config;enabled:boolean}>();
  const [busy,wait]=useState(false);
  const [message,note]=useState('');
  const [dismissed,dismiss]=useState(false);
  const [unavailable,setUnavailable]=useState(false);
  useEffect(()=>{
    if(welcome&&typeof window!=='undefined'){
      try{dismiss(sessionStorage.getItem('swaan-push-welcome')==='dismissed');}catch{}
    }
  },[welcome]);
  useEffect(()=>{
    let active=true;
    set(undefined);note('');setUnavailable(false);
    if(!account||Platform.OS!=='web')return;
    request('config',account).then(async result=>{
      if(!active)return;
      if(!result.config){setUnavailable(true);return;}
      if(!supported()){setUnavailable(true);note('For iPhone alerts, install Swaan Jobs and open it from the Home Screen.');return;}
      const enabled=result.enabled&&Notification.permission==='granted';
      set({account,config:result.config,enabled});
      if(enabled){
        wait(true);
        try{await register(account,result.config);}
        catch{if(active)note('Could not refresh push delivery. Try turning alerts off and on.');}
        finally{if(active)wait(false);}
      }else if(result.enabled)await request('off',account);
    }).catch(()=>{if(active)setUnavailable(true);});
    return ()=>{active=false};
  },[account]);
  async function toggle(){
    if(!state||busy||state.account!==account)return;
    wait(true);note('');
    try{
      if(state.enabled){
        await request('off',account);
        await window.swaanMessaging!(state.config,false).catch(()=>{});
      }else{
        if(await Notification.requestPermission()!=='granted'){note('Allow notifications in your device settings to receive alerts.');return;}
        await register(account,state.config);
      }
      set({...state,enabled:!state.enabled});
    }catch{note('Could not update alerts. Check your connection and try again.');}
    finally{wait(false);}
  }
  if(welcome){
    if(dismissed||(!unavailable&&(!state||state.account!==account||state.enabled)))return null;
    return <View style={[s.card,{margin:16,gap:10}]}>
      <Text style={s.section}>Stay up to date</Text>
      <Text style={s.muted}>Enable notifications for messages, job matches, applications and local service updates.</Text>
      {unavailable?<Text accessibilityRole="alert" style={s.muted}>{message||'Notifications are currently unavailable on this device.'}</Text>:<Button primary label={busy?'Updating…':'Enable notifications'} onPress={toggle}/>}
      <Button label="Not now" onPress={()=>{dismiss(true);try{sessionStorage.setItem('swaan-push-welcome','dismissed');}catch{}}}/>
      {!!message&&<Text accessibilityRole="alert">{message}</Text>}
    </View>;
  }
  if(!message&&(!state||state.account!==account))return null;
  return <View style={[s.card,{marginVertical:10,gap:8}]}>
    {state&&state.account===account&&<>
      <Text style={s.section}>Push notifications</Text>
      <Text style={s.muted}>Messages, job matches, followers, applications, local bookings, customer reviews and ID verification on this device.</Text>
      <Button primary={!state.enabled} label={busy?'Updating…':state.enabled?'Turn off on this device':'Enable notifications'} onPress={toggle}/>
    </>}
    {!!message&&<Text accessibilityRole="alert">{message}</Text>}
  </View>;
}

export function PushWelcome({account}:{account:string}){
  return usePush(account,true);
}
