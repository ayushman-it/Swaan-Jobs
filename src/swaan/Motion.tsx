import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {AccessibilityInfo,Animated,Easing,KeyboardAvoidingView,Modal,Platform,Pressable,StyleSheet,View,useWindowDimensions} from 'react-native';
import {useFocusEffect} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Logo} from './ui';

function useReduced(){
  const [reduced,set]=useState(()=>Platform.OS==='web'&&typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    if(Platform.OS==='web'){
      const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
      const change=()=>set(!!media?.matches);
      media?.addEventListener?.('change',change);
      return ()=>media?.removeEventListener?.('change',change);
    }
    let mounted=true;
    AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(mounted)set(v);});
    const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',set);
    return ()=>{mounted=false;listener.remove();};
  },[]);
  return reduced;
}
const timing=(value:Animated.Value,toValue:number,duration:number)=>Animated.timing(value,{
  toValue,duration,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web',isInteraction:false
});

// Keep the track in place and animate only compositor-friendly properties.
export function SwitchTrack({checked,rounded=false}:{checked:boolean;rounded?:boolean}){
  const progress=useRef(new Animated.Value(checked?1:0)).current;
  const reduced=useReduced();
  useEffect(()=>{
    const target=checked?1:0;
    if(reduced){progress.setValue(target);return;}
    const animation=timing(progress,target,170);
    animation.start();
    return ()=>animation.stop();
  },[checked,progress,reduced]);
  return <View pointerEvents="none" style={{width:42,height:24,borderRadius:rounded?12:0,overflow:'hidden',backgroundColor:'#D6D9D1'}}>
    <Animated.View style={[StyleSheet.absoluteFill,{opacity:progress,backgroundColor:rounded?'#D5F542':'#151515'}]}/>
    <Animated.View style={{margin:3,width:18,height:18,borderRadius:rounded?9:0,overflow:'hidden',backgroundColor:'white',transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[0,18]})}]}}>
      <Animated.View style={[StyleSheet.absoluteFill,{opacity:progress,backgroundColor:rounded?'#151515':'#D5F542'}]}/>
    </Animated.View>
  </View>;
}

export function PageMotion({children,staticLayout=false}:{children:ReactNode;staticLayout?:boolean}){
  const fade=useRef(new Animated.Value(1)).current;
  const reduced=useReduced();
  useFocusEffect(useCallback(()=>{
    if(reduced||staticLayout){fade.setValue(1);return;}
    fade.setValue(0);
    const run=timing(fade,1,165);
    run.start();
    return ()=>run.stop();
  },[fade,reduced,staticLayout]));
  if(staticLayout)return <View style={{flex:1,minHeight:0}}>{children}</View>;
  return <Animated.View style={{flex:1,opacity:fade,transform:[{translateY:fade.interpolate({inputRange:[0,1],outputRange:[6,0]})}]}}>{children}</Animated.View>;
}

export function Panel({open,side=false,close,children}:{open:boolean;side?:boolean;close:()=>void;children:ReactNode}){
  const progress=useRef(new Animated.Value(0)).current;
  const [visible,setVisible]=useState(open);
  const reduced=useReduced();
  const {width,height}=useWindowDimensions();
  const drawerWidth=Math.min(352,width*.86);
  useEffect(()=>{
    if(!open&&!visible)return;
    if(open&&!visible){setVisible(true);return;}
    if(reduced){progress.setValue(open?1:0);if(!open)setVisible(false);return;}
    const run=timing(progress,open?1:0,open?230:170);
    run.start(({finished})=>{if(finished&&!open)setVisible(false);});
    return ()=>run.stop();
  },[open,visible,reduced,progress]);
  if(!visible)return null;
  const offset=progress.interpolate({inputRange:[0,1],outputRange:[side?drawerWidth:Math.min(height*.84,560),0]});
  return <Modal transparent visible animationType="none" onRequestClose={close}>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'flex-end',alignItems:side?'flex-end':'center'}}>
      <Animated.View style={[StyleSheet.absoluteFill,{backgroundColor:'#000',opacity:Animated.multiply(progress,.4)}]}>
        <Pressable accessibilityRole="button" accessibilityLabel={side?'Dismiss menu':'Dismiss filters'} style={{flex:1}} onPress={close}/>
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[{backgroundColor:'white',opacity:progress.interpolate({inputRange:[0,.35,1],outputRange:[0,1,1]})},
        side?{height:'100%',width:drawerWidth,transform:[{translateX:offset}]}:{width:'100%',maxWidth:540,maxHeight:'84%',transform:[{translateY:offset}]}]}>
        <SafeAreaView edges={side?['top','right','bottom']:['bottom']} style={side?{flex:1}:{flexShrink:1}}>{!side&&<View style={{alignSelf:'center',width:34,height:4,borderRadius:2,backgroundColor:'#c7c9cc',marginTop:8,marginBottom:2}}/>}{children}</SafeAreaView>
      </Animated.View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Loading({compact=false,profile=false}:{compact?:boolean;profile?:boolean}){
  const pulse=useRef(new Animated.Value(1)).current;
  const reduced=useReduced();
  useEffect(()=>{
    if(reduced){pulse.setValue(1);return;}
    const run=Animated.loop(Animated.sequence([timing(pulse,.45,720),timing(pulse,1,720)]));
    run.start();
    return ()=>run.stop();
  },[reduced,pulse]);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading Swaan Jobs" style={{padding:compact?8:20,overflow:'hidden',flexShrink:1,width:'100%',maxWidth:620,alignSelf:'center'}}>
    <Animated.View style={{opacity:pulse,gap:16}}>
      <View style={{alignItems:'center',paddingVertical:compact?0:12}}><Logo size={compact?76:108}/></View>
      {!compact&&[0,1,2].map(i=><View key={i} style={{paddingVertical:16,gap:12,borderTopWidth:1,borderColor:'#E4E6DF'}}>
        <View style={{flexDirection:'row',gap:14,alignItems:'center'}}>
          <View style={{height:profile&&!i?62:42,aspectRatio:1,backgroundColor:'#e5e5e5'}}/>
          <View style={{flex:1,gap:9}}><View style={{height:13,width:i===1?'52%':'71%',backgroundColor:'#e5e5e5'}}/><View style={{height:10,width:'40%',backgroundColor:'#eee'}}/></View>
        </View>
        <View style={{height:10,backgroundColor:'#eee'}}/><View style={{width:'78%',height:10,backgroundColor:'#eee'}}/>
      </View>)}
    </Animated.View>
  </View>;
}
