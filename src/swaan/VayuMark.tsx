import {Image} from 'expo-image';
export function VayuMark({size=40}:{size?:number}){
 return <Image accessibilityLabel="Swaan" source={require('../../public/pwa/swaan-64.png')} contentFit="contain" style={{width:size,height:size,borderRadius:size/2}}/>;
}
