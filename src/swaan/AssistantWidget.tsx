import {useState,useRef,useEffect,useMemo} from 'react';
import {View,Pressable,PanResponder,useWindowDimensions,Animated,AccessibilityInfo} from 'react-native';
import {usePathname,useGlobalSearchParams,router} from 'expo-router';
import {useSession} from './session';
import {VayuMark} from './VayuMark';
export function AssistantWidget(){
 const {member}=useSession(),path=usePathname(),{width,height}=useWindowDimensions();
 const {screen}=useGlobalSearchParams<{screen?:string}>();
 const hidden=path==='/assistant'||path==='/times'||screen==='chat'||screen==='desktop-chat';
 const pulse=useRef(new Animated.Value(0)).current;
 const [offset,setOffset]=useState({x:0,y:0});
 const start=useRef(offset),position=useRef(offset);position.current=offset;
 const moved=useRef(false);
 useEffect(()=>{let active=true;let animation:Animated.CompositeAnimation|undefined;
 AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(!active||reduced||!member||hidden)return;
 animation=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:1,duration:1500,useNativeDriver:true}),Animated.timing(pulse,{toValue:0,duration:1500,useNativeDriver:true})]));animation.start();}).catch(()=>{});
 return ()=>{active=false;animation?.stop();pulse.setValue(0);};},[member,hidden,pulse]);
 const drag=useMemo(()=>PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)+Math.abs(g.dy)>9,onPanResponderGrant:()=>{start.current=position.current;moved.current=true;},onPanResponderMove:(_,g)=>setOffset({x:Math.max(76-width,Math.min(0,start.current.x+g.dx)),y:Math.max(160-height,Math.min(0,start.current.y+g.dy))})}),[width,height]);
 if(!member||path==='/assistant')return null;
 return <View pointerEvents="box-none" style={{position:'absolute',right:14,bottom:90,zIndex:100,elevation:12,transform:[{translateX:Math.max(76-width,offset.x)},{translateY:Math.max(160-height,offset.y)}]}}>
 <View {...drag.panHandlers}>
 <Animated.View pointerEvents="none" style={{position:'absolute',left:-6,top:-6,width:76,height:76,borderRadius:38,backgroundColor:'#D5F542',opacity:pulse.interpolate({inputRange:[0,1],outputRange:[0.32,0.03]}),transform:[{scale:pulse.interpolate({inputRange:[0,1],outputRange:[1,1.25]})}]}}/>
 <Pressable accessibilityRole="button" accessibilityLabel="Open Vayu" onPressIn={()=>{moved.current=false;}} onPress={()=>{if(!moved.current)router.push('/assistant');}} style={{width:64,height:64,borderRadius:32,backgroundColor:'#D5F542',borderWidth:2,borderColor:'#F4FFB6',alignItems:'center',justifyContent:'center',shadowColor:'#92B500',shadowOpacity:0.55,shadowRadius:12,shadowOffset:{width:0,height:3},elevation:8}}><VayuMark size={43}/></Pressable>
 </View></View>;
}
