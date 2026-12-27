import {Image} from 'expo-image';
import {Text,View} from 'react-native';
import {Button,s} from './ui';

const drawings={
  alerts:'<path d="M63 75h54l-7-11V49a20 20 0 0 0-40 0v15z" fill="white"/><path d="M84 80q6 11 12 0M87 29v-4h6v4M60 43l-7-6m6 16H49m71-10 7-6m-6 16h10"/><path d="M76 54q0-14 10-17" stroke="#999"/>',
  inbox:'<path d="M53 62V34h61v33H78L64 78V67H53Z" fill="white"/><path d="M65 45h34M65 54h21"/><path d="M90 57h39v26h-6v9l-13-9H90Z" fill="#111"/><path d="M100 70h1m8 0h1m8 0h1" stroke="white" stroke-width="3"/>',
  people:'<circle cx="78" cy="44" r="14" fill="white"/><path d="M52 83c0-33 52-33 52 0Z" fill="white"/><path d="M109 34a12 12 0 0 1 0 24m4 7q15 2 15 18h-16M121 21v12m-6-6h12"/>',
  work:'<path d="M55 38h70v46H55zM77 38V27h26v11" fill="white"/><path d="M55 48v10l35 7 35-7V48"/><path d="M84 58h12v12H84z" fill="#111"/>',
};
type Kind=keyof typeof drawings;
function artwork(kind:Kind){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="180" height="112" viewBox="0 0 180 112"><ellipse cx="90" cy="56" rx="68" ry="44" fill="#f3f3f3"/><g fill="none" stroke="#161616" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path stroke="#999" d="M30 65h9m-4-5v10m100-45h10m-5-5v10M44 29l3 3m88 47 4 4"/>'+drawings[kind]+'</g></svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
export function EmptyState({kind,title,detail,label,action}:{kind:Kind;title:string;detail:string;label?:string;action?:()=>void}){
  return <View style={{alignItems:'center',paddingHorizontal:12,paddingVertical:30,gap:12}}>
    <Image source={{uri:artwork(kind)}} contentFit="contain" style={{width:180,height:112}}/>
    <Text style={[s.section,{textAlign:'center'}]}>{title}</Text>
    <Text style={[s.muted,{textAlign:'center',maxWidth:304}]}>{detail}</Text>
    {label&&action&&<Button label={label} primary onPress={action}/>}
  </View>;
}
