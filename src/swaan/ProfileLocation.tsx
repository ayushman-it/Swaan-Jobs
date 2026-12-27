import {useState} from 'react';
import {Image} from 'expo-image';
import {Platform,Pressable,Text,View} from 'react-native';
import {Panel} from './Motion';
import {Button,s} from './ui';
import {cities} from './model';
import {centerOf} from './StreetMap';
import {useSession} from './session';

export function nearestSupportedCity(lat:number,lon:number){
  const rad=Math.PI/180;
  const distance=(city:string)=>{
    const p=centerOf(city);
    const a=Math.sin((p.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(p.lat*rad)*Math.sin((p.lon-lon)*rad/2)**2;
    return 6371*2*Math.asin(Math.min(1,Math.sqrt(a)));
  };
  const nearest=cities.map(city=>({city,km:distance(city)})).sort((a,b)=>a.km-b.km)[0];
  return nearest.km<=80?nearest.city:undefined;
}
export function ProfileLocation(){
  const {demo,update,notify}=useSession();
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const select=(city:string)=>{update({city});setOpen(false);setError('');notify({message:'Location updated to '+city});};
  const locate=()=>{
    if(Platform.OS!=='web'||!navigator.geolocation){setError('Current location is unavailable. Choose a city below.');return;}
    setBusy(true);setError('');
    navigator.geolocation.getCurrentPosition(position=>{
      setBusy(false);
      const city=nearestSupportedCity(position.coords.latitude,position.coords.longitude);
      if(city)select(city);
      else setError('Your current location is outside the supported cities. Please choose a location below.');
    },()=>{setBusy(false);setError('Location access is unavailable. Allow location permission or choose a city.');},{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
  };
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={'Change location, '+demo.city} onPress={()=>{setError('');setOpen(true);}} style={[s.row,{alignSelf:'flex-start',gap:5,paddingVertical:5}]}>
      <Image source={require('../../assets/swaan/27fdead8b4f295c9.svg')} style={{width:16,height:16}}/>
      <Text style={{fontSize:13,color:'#555',fontWeight:'600'}}>{demo.city}, IN</Text><Text style={{fontSize:12,color:'#555'}}>⌄</Text>
    </Pressable>
    <Panel open={open} close={()=>setOpen(false)}>
      <View style={{padding:20,gap:12}}><Text style={s.title}>Update location</Text>
        <Button primary label={busy?'Finding your location…':'◎ Use current location'} onPress={()=>{if(!busy)locate();}}/>
        {!!error&&<Text accessibilityRole="alert" style={{color:'#a22',lineHeight:19}}>{error}</Text>}
        <Text style={s.muted}>Choose a supported city</Text>
        {cities.map(city=><Pressable accessibilityRole="button" key={city} onPress={()=>select(city)} style={[s.row,{paddingVertical:12,borderBottomWidth:1,borderColor:'#E4E6DF'}]}><Text style={{flex:1,fontWeight:city===demo.city?'700':'400'}}>{city}</Text>{city===demo.city&&<Text>✓</Text>}</Pressable>)}
        <Button label="Close" onPress={()=>setOpen(false)}/>
      </View>
    </Panel>
  </>;
}
