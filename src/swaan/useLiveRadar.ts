import {useCallback,useEffect,useRef,useState} from 'react';
import {Platform} from 'react-native';
import {api} from './session';
import {distanceKm,RADAR_RADII,type NearbyCandidate,type Pin} from './radarTools';

export {RADAR_RADII,type NearbyCandidate};
const MOVE_THRESHOLD_KM=0.1;
const MIN_POST_INTERVAL_MS=15000;

export type RadarSettings={
  sharing:boolean;
  hiringLive:boolean;
  radiusKm:number;
  fresh:boolean;
  updatedAt:number;
  accuracy:number|null;
};

export type RadarState={
  settings:RadarSettings;
  jobs:(Pin&{distanceKm?:number;score?:number;live?:boolean})[];
  candidates:NearbyCandidate[];
  status:'idle'|'locating'|'active'|'denied'|'unavailable'|'offline'|'stale';
  message:string;
  busy:boolean;
  setSharing:(next:boolean)=>Promise<void>;
  setHiringLive:(next:boolean)=>Promise<void>;
  setRadius:(km:number)=>Promise<void>;
  refreshNearby:()=>Promise<void>;
};

async function radarGet(op:string){
  const res=await fetch(api+'?work='+op,{credentials:'include',cache:'no-store',headers:{'X-Swaan-Preview':'1'}});
  if(!res.ok)throw new Error('Radar unavailable');
  return res.json();
}
async function radarPost(op:string,fields:Record<string,string>){
  const res=await fetch(api+'?work='+op,{
    method:'POST',
    credentials:'include',
    cache:'no-store',
    headers:{'X-Swaan-Preview':'1'},
    body:new URLSearchParams(fields),
  });
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||'Could not update radar');
  return data;
}

const defaultSettings:RadarSettings={sharing:false,hiringLive:false,radiusKm:5,fresh:false,updatedAt:0,accuracy:null};

export function useLiveRadar(enabled:boolean,member:boolean,accountId:string,onMatch?:(count:number)=>void):RadarState{
  const [settings,setSettings]=useState<RadarSettings>(defaultSettings);
  const [jobs,setJobs]=useState<RadarState['jobs']>([]);
  const [candidates,setCandidates]=useState<NearbyCandidate[]>([]);
  const [status,setStatus]=useState<RadarState['status']>('idle');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);

  const lastSentRef=useRef<{lat:number;lon:number;time:number}|null>(null);
  const matchCbRef=useRef(onMatch);
  useEffect(()=>{matchCbRef.current=onMatch;},[onMatch]);

  const refreshNearby=useCallback(async()=>{
    if(!member||!accountId)return;
    try{
      const data=await radarGet('radar-nearby');
      setJobs(Array.isArray(data.jobs)?data.jobs:[]);
      setCandidates(Array.isArray(data.candidates)?data.candidates:[]);
      setSettings(prev=>({...prev,fresh:!!data.fresh,radiusKm:typeof data.radiusKm==='number'?data.radiusKm:prev.radiusKm}));
      if(data.sharing&&!data.fresh){setStatus('stale');setMessage('Waiting for a fresh location fix.');}
    }catch{
      if(Platform.OS==='web'&&typeof navigator!=='undefined'&&!navigator.onLine){
        setStatus('offline');setMessage('You are offline. Radar paused.');
      }
    }
  },[member,accountId]);

  useEffect(()=>{
    if(!enabled||!member||!accountId)return;
    let active=true;
    radarGet('radar-settings').then(data=>{
      if(!active)return;
      setSettings({
        sharing:!!data.sharing,
        hiringLive:!!data.hiringLive,
        radiusKm:RADAR_RADII.includes(data.radiusKm)?data.radiusKm:5,
        fresh:!!data.fresh,
        updatedAt:Number(data.updatedAt||0),
        accuracy:typeof data.accuracy==='number'?data.accuracy:null,
      });
      if(data.sharing){
        if(data.fresh){setStatus('active');setMessage('');}
        else{setStatus('stale');setMessage('Location expired. Updating…');}
        void refreshNearby();
      }else{
        setStatus('idle');setMessage('');setJobs([]);setCandidates([]);
      }
    }).catch(()=>{});
    return ()=>{active=false;};
  },[enabled,member,accountId,refreshNearby]);

  useEffect(()=>{
    if(!enabled||!member||!accountId||!settings.sharing)return;
    if(Platform.OS!=='web'||typeof navigator==='undefined'||!navigator.geolocation){
      queueMicrotask(()=>{setStatus('unavailable');setMessage('Live location is unavailable on this browser.');});
      return;
    }
    if(!navigator.onLine){
      queueMicrotask(()=>{setStatus('offline');setMessage('You are offline. Reconnect to share live location.');});
    }else{
      queueMicrotask(()=>setStatus(prev=>prev==='active'?'active':'locating'));
    }

    const watchId=navigator.geolocation.watchPosition(
      pos=>{
        const {latitude:lat,longitude:lon,accuracy}=pos.coords;
        const now=Date.now();
        const prev=lastSentRef.current;
        if(prev){
          const moved=distanceKm({lat:prev.lat,lon:prev.lon},{lat,lon});
          if(moved<MOVE_THRESHOLD_KM&&now-prev.time<MIN_POST_INTERVAL_MS*4)return;
          if(now-prev.time<MIN_POST_INTERVAL_MS)return;
        }
        lastSentRef.current={lat,lon,time:now};
        void radarPost('radar-location',{lat:String(lat),lon:String(lon),accuracy:String(Math.round(accuracy||0))})
          .then(res=>{
            setStatus('active');
            setMessage('');
            setSettings(s=>({...s,fresh:true,updatedAt:Number(res.updatedAt||Math.floor(now/1000)),accuracy:Math.round(accuracy||0)}));
            if(res.matched>0)matchCbRef.current?.(Number(res.matched));
            void refreshNearby();
          })
          .catch(()=>{
            if(!navigator.onLine){setStatus('offline');setMessage('Offline. Location will sync when reconnected.');}
          });
      },
      err=>{
        if(err.code===err.PERMISSION_DENIED){
          setStatus('denied');setMessage('Location permission denied. Enable it in browser settings.');
        }else if(err.code===err.POSITION_UNAVAILABLE){
          setStatus('unavailable');setMessage('GPS unavailable right now.');
        }else{
          setStatus('stale');setMessage('Timed out waiting for location.');
        }
      },
      {enableHighAccuracy:false,timeout:15000,maximumAge:30000}
    );

    const onOnline=()=>{setMessage('');void refreshNearby();};
    const onOffline=()=>{setStatus('offline');setMessage('You are offline. Radar paused.');};
    const onWake=()=>{void refreshNearby();};
    const poll=setInterval(()=>{if(!document.hidden)void refreshNearby();},30000);
    window.addEventListener('online',onOnline);
    window.addEventListener('offline',onOffline);
    window.addEventListener('swaan-activity',onWake);

    return ()=>{
      navigator.geolocation.clearWatch(watchId);
      clearInterval(poll);
      window.removeEventListener('online',onOnline);
      window.removeEventListener('offline',onOffline);
      window.removeEventListener('swaan-activity',onWake);
    };
  },[enabled,member,accountId,settings.sharing,refreshNearby]);

  const setSharing=useCallback(async(next:boolean)=>{
    if(!member||busy)return;
    setBusy(true);setMessage('');
    try{
      const res=await radarPost('radar-settings',{sharing:next?'1':'0',hiringLive:settings.hiringLive?'1':'0',radiusKm:String(settings.radiusKm)});
      lastSentRef.current=null;
      setSettings(s=>({...s,sharing:!!res.sharing,hiringLive:!!res.hiringLive,radiusKm:res.radiusKm,fresh:next?s.fresh:false}));
      if(!next){setJobs([]);setCandidates([]);setStatus('idle');}
      else{setStatus('locating');if(res.matched>0)matchCbRef.current?.(Number(res.matched));}
    }catch(e){
      setMessage(e instanceof Error?e.message:'Could not update location sharing.');
    }finally{setBusy(false);}
  },[member,busy,settings.hiringLive,settings.radiusKm]);

  const setHiringLive=useCallback(async(next:boolean)=>{
    if(!member||busy)return;
    setBusy(true);setMessage('');
    try{
      const res=await radarPost('radar-settings',{sharing:settings.sharing?'1':'0',hiringLive:next?'1':'0',radiusKm:String(settings.radiusKm)});
      setSettings(s=>({...s,hiringLive:!!res.hiringLive}));
      if(res.matched>0)matchCbRef.current?.(Number(res.matched));
      if(settings.sharing)void refreshNearby();
    }catch(e){
      setMessage(e instanceof Error?e.message:'Could not update live hiring.');
    }finally{setBusy(false);}
  },[member,busy,settings.sharing,settings.radiusKm,refreshNearby]);

  const setRadius=useCallback(async(km:number)=>{
    if(!member||!RADAR_RADII.includes(km as (typeof RADAR_RADII)[number]))return;
    setBusy(true);setMessage('');
    try{
      const res=await radarPost('radar-settings',{sharing:settings.sharing?'1':'0',hiringLive:settings.hiringLive?'1':'0',radiusKm:String(km)});
      setSettings(s=>({...s,radiusKm:res.radiusKm}));
      if(res.matched>0)matchCbRef.current?.(Number(res.matched));
      if(settings.sharing)void refreshNearby();
    }catch(e){
      setMessage(e instanceof Error?e.message:'Could not update radius.');
    }finally{setBusy(false);}
  },[member,settings.sharing,settings.hiringLive,refreshNearby]);

  return {settings,jobs,candidates,status,message,busy,setSharing,setHiringLive,setRadius,refreshNearby};
}
