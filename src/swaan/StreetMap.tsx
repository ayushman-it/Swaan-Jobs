import {Slider} from '@expo/ui/community/slider';
import {useSession} from './session';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Panel} from './Motion';
import {AccessibilityInfo,Animated,Image,Linking,ScrollView,TextInput,PanResponder,Platform,Pressable,Text,View} from 'react-native';
import {Image as ExpoImage} from 'expo-image';
import type {DraftPlot,GeoPoint} from './propertyTools';
import {s,Button,softCardShadow} from './ui';
import {RADAR_RADII,titleKey,compactPay,filterPins,mapGlyph,mapRadiusPixels,pinWidth,pinHeight,positionLabel,type Box,type NearbyCandidate,type Pin} from './radarTools';

const glyphs={brief:'M3 7h18v14H3z M8 7V3h8v4 M3 13h18 M10 13v3h4v-3',car:'M3 15V9l3-5h12l3 5v6H3z M3 15v4h3v-4 M18 15v4h3v-4 M3 9h18 M6 12h2 M16 12h2',bolt:'M13 2 4 14h7l-1 8 10-12h-7z',wrench:'M14 6a6 6 0 0 0-7-3l4 4-4 4-4-4a6 6 0 0 0 8 8l7 7 4-4-7-7a6 6 0 0 0-1-5z',truck:'M2 5h12v12H2z M14 9h5l3 4v4h-8 M7 17v3 M18 17v3',hammer:'M3 4h12l5 5-4 4-5-5H3z M11 8 3 20l3 2 10-9',computer:'M2 3h20v14H2z M8 21h8 M12 17v4',store:'M3 9h18l-2-6H5z M4 9v12h16V9 M9 21v-8h6v8',cook:'M6 12a5 5 0 1 1 2-9 5 5 0 0 1 8 0 5 5 0 1 1 2 9v8H6z M6 16h12',book:'M3 3h8v18H3z M13 3h8v18h-8z',shield:'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6z M8 12l3 3 5-6',snow:'M12 2v20 M3.3 7l17.4 10 M3.3 17 20.7 7 M9 4l3 3 3-3 M9 20l3-3 3 3',plus:'M12 4v16 M4 12h16',minus:'M4 12h16',locate:'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12',arrow:'M5 12h14 M13 6l6 6-6 6',next:'m9 5 7 7-7 7',filter:'M3 6h18 M6 12h12 M9 18h6'} as const;
function MapIcon({name,size=20,color='#151515'}:{name:keyof typeof glyphs;size?:number;color?:string}){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[name]+'"/></svg>';
 return <ExpoImage source={{uri:'data:image/svg+xml;utf8,'+encodeURIComponent(svg)}} style={{width:size,height:size}} contentFit="contain"/>;
}
function MapPulse({size=52}:{size?:number}){
 const [reduce,setReduce]=useState(true);const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{let mounted=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(mounted)setReduce(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduce);return()=>{mounted=false;sub.remove()}},[]);
 useEffect(()=>{if(reduce){progress.stopAnimation();progress.setValue(0);return;}const animation=Animated.loop(Animated.timing(progress,{toValue:1,duration:2100,useNativeDriver:Platform.OS!=='web'}));animation.start();return()=>{animation.stop();progress.setValue(0)}},[reduce,progress]);
 return <Animated.View pointerEvents="none" style={{position:'absolute',width:size,height:size,left:-size/2,top:-size/2,borderRadius:size/2,borderWidth:1,borderColor:'#728C18',backgroundColor:'#D5F54224',opacity:reduce?0.4:progress.interpolate({inputRange:[0,1],outputRange:[.65,0]}),transform:[{scale:reduce?1:progress.interpolate({inputRange:[0,1],outputRange:[.55,1.25]})}]}}/>;
}
export type Point={lat:number;lon:number};
const places:Record<string,Point>={Hyderabad:{lat:17.385,lon:78.4867},Bilaspur:{lat:22.0797,lon:82.14},Bengaluru:{lat:12.9716,lon:77.5946}};
export const centerOf=(city:string)=>places[city]||places.Hyderabad;
const project=({lat,lon}:Point)=>({x:(lon+180)/360,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2});
const clamp=(v:number)=>Math.max(0.002,Math.min(.998,v));
export function StreetMap({city,jobs:all=[],candidates=[],open,openCandidate,initial,onMove,radarKm,onRadarKmChange,topBar,professionalMode=false,selectedId,onSelect,serviceRadiusKm,propertyMode=false,userLocation,routePoints=[],plotShapes=[],onPlot,boundaryPoints=[]}:{city:string;jobs?:Pin[];candidates?:NearbyCandidate[];open?:(id:number)=>void;openCandidate?:(owner:string,profileId:number)=>void;initial?:Point;onMove?:(point:Point)=>void;radarKm?:number;onRadarKmChange?:(km:number)=>void;topBar?:ReactNode;professionalMode?:boolean;selectedId?:number;onSelect?:(id:number)=>void;serviceRadiusKm?:number;propertyMode?:boolean;userLocation?:Point;routePoints?:Point[];plotShapes?:(DraftPlot&{corners:GeoPoint[]})[];onPlot?:(p:DraftPlot)=>void;boundaryPoints?:Point[]}){
  const jobMap=!onMove&&!professionalMode&&!propertyMode;
  const origin=project(initial||centerOf(city));
  const [center,set]=useState(origin);
  const [z,zoom]=useState(onMove?13:14);
  const [sheet,showSheet]=useState(false);
  const [filters,apply]=useState({title:'',choices:[] as string[],km:0,anchor:initial||centerOf(city)});
  const {demo,update}=useSession();
  const stored=(demo.statuses['radar-titles']||'').split('\n').filter(Boolean).slice(0,25);
  const [custom,setCustom]=useState<string[]>(stored);
  const [title,type]=useState('');
  const [choices,selectTitles]=useState<string[]>([]);
  const moved=useRef(true);
  const [km,radius]=useState(0);
  const jobs=propertyMode?all:filterPins(all,filters.title,filters.km,filters.anchor,filters.choices,stored);
  const mapCenter={lat:Math.atan(Math.sinh(Math.PI*(1-2*center.y)))*180/Math.PI,lon:center.x*360-180};
  const anchor=moved.current?mapCenter:filters.anchor;
  const matches=filterPins(all,title,km,anchor,choices,custom);
  const active=!!(filters.km||filters.title||filters.choices.length);
  const titles=[...new Map([...all.map(p=>p.title),...custom].map(t=>[titleKey(t),t])).values()];
  const clean=title.trim().replace(/\s+/g,' ');
  function addTitle(){
    if(!clean)return;
    const existing=titles.find(t=>titleKey(t)===titleKey(clean));
    if(!existing&&custom.length>=25)return;
    if(!existing)setCustom(prev=>[...prev,clean]);
    if(!choices.some(t=>titleKey(t)===titleKey(clean)))selectTitles(prev=>[...prev,existing||clean]);
    type('');
  }
  function removeTitle(t:string){
    setCustom(prev=>prev.filter(v=>v!==t));
    selectTitles(prev=>prev.filter(v=>v!==t));
  }
  const visibleTitles=titles.filter(t=>choices.includes(t)||titleKey(t).includes(titleKey(title)));
  const canAdd=!!clean&&(custom.length<25||titles.some(t=>titleKey(t)===titleKey(clean)));
  function toggleTitle(t:string){
    selectTitles(prev=>prev.includes(t)?prev.filter(v=>v!==t):[...prev,t]);
    type('');
  }
  function choose(){
    if(stored.join('\n')!==custom.join('\n'))update({statuses:{...demo.statuses,'radar-titles':custom.join('\n')}});
    apply({title:choices.length?'':title.trim(),choices,km,anchor});
    if(onRadarKmChange&&RADAR_RADII.includes(km as (typeof RADAR_RADII)[number]))onRadarKmChange(km);
    pick(0);setSelectedPinId(undefined);showSheet(false);
    const points=matches.flatMap(p=>p.lat!=null&&p.lon!=null?[project({lat:p.lat,lon:p.lon})]:[]);
    if(!points.length)return;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const fit=Math.floor(Math.log2(Math.min(Math.max(80,width-200)/Math.max(1e-9,x1-x0),
      Math.max(80,height-230)/Math.max(1e-9,y1-y0))/256));
    zoom(Math.max(4,Math.min(15,fit)));
    set({x:(x0+x1)/2,y:(y0+y1)/2});
    moved.current=false;
  }
  const [selected,pick]=useState(0);
  const [selectedPinId,setSelectedPinId]=useState<number>();
  const [failed,fail]=useState(false);
  const [retry,reload]=useState(0);
  const [{width,height},measure]=useState({width:0,height:0});
  const fitPoints=routePoints.length>1?routePoints:plotShapes.length?plotShapes.flatMap(p=>p.corners):!onMove?boundaryPoints:[];
  const fitKey=fitPoints.map(p=>p.lat+','+p.lon).join(';');
  useEffect(()=>{if(!propertyMode||fitPoints.length<2||!width||!height)return;const pts=fitPoints.map(project);const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const fit=Math.floor(Math.log2(Math.min(Math.max(80,width-120)/Math.max(1e-9,x1-x0),Math.max(80,height-100)/Math.max(1e-9,y1-y0))/256));zoom(Math.max(4,Math.min(plotShapes.length&&!routePoints.length?21:18,fit)));set({x:(x0+x1)/2,y:(y0+y1)/2});},[propertyMode,fitKey,width,height]);
  const scale=256*2**z;
  const start=useRef(center);
  const current=useRef({center,scale,onMove});
  current.current={center,scale,onMove};
  function move(x:number,y:number){
    const next={x:clamp(x),y:clamp(y)};
    moved.current=true;set(next);
    current.current.onMove?.({lat:Math.atan(Math.sinh(Math.PI*(1-2*next.y)))*180/Math.PI,lon:next.x*360-180});
  }
  const [drag]=useState(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{start.current=current.current.center;},
    onPanResponderMove:(_,g)=>move(start.current.x-g.dx/current.current.scale,start.current.y-g.dy/current.current.scale),
  }));
  const left=center.x*scale-width/2,top=center.y*scale-height/2;
  const tiles=[];
  const tileZ=Math.min(z,19),tileSize=256*2**(z-tileZ);
  for(let x=Math.max(0,Math.floor(left/tileSize));width&&x<Math.min(2**tileZ,(left+width)/tileSize);x++){
    for(let y=Math.max(0,Math.floor(top/tileSize));y<Math.min(2**tileZ,(top+height)/tileSize);y++){
      const uri='https://tile.openstreetmap.org/'+tileZ+'/'+x+'/'+y+'.png';
      tiles.push(<Image key={uri+retry} onError={()=>fail(true)} source={Platform.OS==='web'?{uri}:{uri,headers:{'User-Agent':'SwaanJobs/1.0 (https://swaanjobs.cuboidsoft.in/)'}}}
        style={{position:'absolute',width:tileSize,height:tileSize,left:Math.round(x*tileSize-left),top:Math.round(y*tileSize-top)}}/>);
    }
  }
  const job=professionalMode?jobs.find(p=>p.id===(selectedId??selectedPinId)):jobs.find(p=>p.id===selectedPinId)||jobs[selected]||jobs[0];
  const selectPin=(p:Pin)=>{setSelectedPinId(p.id);pick(Math.max(0,jobs.findIndex(j=>j.id===p.id)));onSelect?.(p.id);if(professionalMode)open?.(p.id);};
  const circleCenter=professionalMode?initial:filters.km?filters.anchor:undefined;
  const circleKm=professionalMode?serviceRadiusKm:filters.km;
  const radiusPx=circleCenter&&circleKm?mapRadiusPixels(circleKm,circleCenter.lat,scale):0;
  const circlePoint=circleCenter?project(circleCenter):undefined;
  const occupied:Box[]=[{left:width-48,top:10},{left:width-48,top:60},{left:width-48,top:110},{left:width-48,top:160},
    {left:12,top:height-84},{left:120,top:height-84},{left:235,top:height-84}];
  const reserved=occupied.length;
  const control=(name:keyof typeof glyphs,label:string,press:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press}
    style={{width:44,height:44,backgroundColor:'white',alignItems:'center',justifyContent:'center',borderRadius:jobMap?14:0,borderWidth:1,borderColor:'#E4E6DF',...(jobMap?softCardShadow:{})}}>
    <MapIcon name={name}/></Pressable>;
  return <View style={{flex:onMove?undefined:1,height:onMove?255:undefined,overflow:'hidden',backgroundColor:'#e8ede8'}}
    onLayout={e=>measure(e.nativeEvent.layout)}>
    <View {...drag.panHandlers} accessibilityLabel="Drag street map" style={[{position:'absolute',inset:0},Platform.OS==='web'?({touchAction:'none'} as object):undefined]}>
      <View pointerEvents="none" style={{flex:1}}>{tiles}</View>
    </View>
    {!onMove&&circlePoint&&radiusPx>0&&radiusPx<Math.max(width,height)*5&&<View pointerEvents="none" style={{position:'absolute',left:circlePoint.x*scale-left-radiusPx,top:circlePoint.y*scale-top-radiusPx,width:radiusPx*2,height:radiusPx*2,borderRadius:radiusPx,borderWidth:1,borderColor:'#819B38',backgroundColor:'#D5F54219',borderStyle:'dashed'}}/>}
    {propertyMode&&routePoints.slice(1).map((p,i)=>{const a=project(routePoints[i]),b=project(p);const dx=(b.x-a.x)*scale,dy=(b.y-a.y)*scale;const len=Math.hypot(dx,dy);return <View key={'route-'+i} pointerEvents="none" style={{position:'absolute',left:(a.x+b.x)*scale/2-left-len/2,top:(a.y+b.y)*scale/2-top-2,width:len,height:4,backgroundColor:'#287EEA',transform:[{rotate:Math.atan2(dy,dx)+'rad'}]}}/>;})}
    {propertyMode&&boundaryPoints.length>1&&boundaryPoints.map((p,i)=>{const a=project(p),b=project(boundaryPoints[(i+1)%boundaryPoints.length]);const dx=(b.x-a.x)*scale,dy=(b.y-a.y)*scale,len=Math.hypot(dx,dy);return <View key={'boundary-'+i} pointerEvents="none" style={{position:'absolute',left:(a.x+b.x)*scale/2-left-len/2,top:(a.y+b.y)*scale/2-top-1,width:len,height:2,backgroundColor:'#151515',transform:[{rotate:Math.atan2(dy,dx)+'rad'}]}}/>;})}
    {propertyMode&&plotShapes.map(p=>{const pts=p.corners.map(project).map(q=>({x:q.x*scale-left,y:q.y*scale-top}));const a=pts[0],b=pts[1],d=pts[3];const w=Math.hypot(b.x-a.x,b.y-a.y),h=Math.hypot(d.x-a.x,d.y-a.y);const cx=(a.x+pts[2].x)/2,cy=(a.y+pts[2].y)/2;if(cx<-w||cy<-h||cx>width+w||cy>height+h)return null;return <Pressable key={'plot-'+p.number} accessibilityLabel={'Plot '+p.number+' '+p.status} accessibilityRole="button" onPress={()=>onPlot?.(p)} style={{position:'absolute',left:cx-w/2,top:cy-h/2,width:w,height:h,transform:[{rotate:Math.atan2(b.y-a.y,b.x-a.x)+'rad'}],backgroundColor:p.status==='available'?'#D5F542B0':p.status==='booked'?'#F6D88BB0':'#D9D9D9B0',borderWidth:1,borderColor:'#333',alignItems:'center',justifyContent:'center',zIndex:1}}>{w>18&&h>15&&<Text style={{fontSize:9,fontWeight:'700'}}>{p.number}</Text>}</Pressable>;})}
    {jobs.slice().sort((a,b)=>Number(b.id===job?.id)-Number(a.id===job?.id)).map(p=>{
      if(p.lat==null||p.lon==null||!Number.isFinite(p.lat)||!Number.isFinite(p.lon))return null;
      const pt=project({lat:p.lat,lon:p.lon});
      const x=pt.x*scale-left,y=pt.y*scale-top;
      if(x<0||y<0||x>width||y>height)return null;
      if(propertyMode)return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.title+' '+p.pay} onPress={()=>open?.(p.id)} style={{position:'absolute',left:Math.max(0,Math.min(width-124,x-62)),top:Math.max(0,y-52),width:124,minHeight:44,flexDirection:'row',alignItems:'center',gap:4,padding:4,backgroundColor:'white',borderWidth:1,borderColor:'#151515',zIndex:2}}>
        {p.propertyPhoto?<ExpoImage source={{uri:p.propertyPhoto}} style={{width:32,height:34}} contentFit="cover"/>:<MapIcon name="store" size={20}/>}<Text numberOfLines={2} style={{flex:1,fontSize:11,fontWeight:'700'}}>{p.pay}</Text>
      </Pressable>;
      const chosen=job?.id===p.id;
      const glyph=mapGlyph(p.category,professionalMode?p.company:p.title);
      const secondary=professionalMode?p.company:compactPay(p.pay);
      const showLabel=chosen||(!jobMap&&!professionalMode&&occupied.length-reserved<Math.min(5,Math.max(2,Math.floor(width*height/70000)))&&!occupied.some(b=>Math.hypot(b.left+pinWidth/2-x,b.top+pinHeight/2-y)<54));
      const box=showLabel?positionLabel(x,y,width,height,occupied):undefined;
      const dx=box?box.left+pinWidth/2-x:0,dy=box?box.top+pinHeight/2-y:0;
      const length=Math.hypot(dx,dy);
      return <View key={p.id} pointerEvents="box-none" style={{position:'absolute',inset:0,zIndex:chosen?2:1}}>
        {chosen&&!onMove&&<View pointerEvents="none" style={{position:'absolute',left:x,top:y}}><MapPulse/></View>}
        {box&&<View pointerEvents="none" style={{position:'absolute',left:x+dx/2-length/2,top:y+dy/2,width:length,height:1,backgroundColor:'#69745C',transform:[{rotate:Math.atan2(dy,dx)+'rad'}]}}/>}
        <Pressable accessibilityRole="button" accessibilityLabel={p.title+' · '+secondary} accessibilityState={{selected:chosen}} hitSlop={7} onPress={()=>selectPin(p)} style={{position:'absolute',left:x-15,top:y-15,width:30,height:30,borderRadius:jobMap?15:0,backgroundColor:chosen?'#D5F542':'white',borderWidth:jobMap?2:1.5,borderColor:jobMap?'white':'#151515',alignItems:'center',justifyContent:'center',shadowColor:'#151515',shadowOpacity:.16,shadowRadius:3,shadowOffset:{width:0,height:2},elevation:2}}>
          <MapIcon name={glyph} size={17}/>
        </Pressable>
        {box&&<Pressable accessibilityRole="button" accessibilityLabel={'Select '+p.title} accessibilityState={{selected:chosen}} onPress={()=>selectPin(p)} style={{position:'absolute',...box,width:pinWidth,minHeight:pinHeight,paddingHorizontal:5,paddingVertical:3,borderRadius:jobMap?10:0,justifyContent:'center',backgroundColor:chosen?'#D5F542':'white',borderWidth:1,borderColor:chosen?'#151515':'#CED3C7',shadowColor:'#151515',shadowOpacity:.12,shadowRadius:3,shadowOffset:{width:0,height:2},elevation:2}}>
          <Text numberOfLines={1} style={{fontSize:10,lineHeight:13,fontWeight:'600',color:'#151515'}}>{p.title}</Text>
          <Text numberOfLines={1} style={{fontWeight:'700',color:'#151515',fontSize:11,lineHeight:14}}>{secondary}</Text>
        </Pressable>}
      </View>;
    })}
    {!onMove&&candidates.map(c=>{
      const pt=project({lat:c.lat,lon:c.lon});
      const x=pt.x*scale-left,y=pt.y*scale-top;
      if(x<0||y<0||x>width||y>height)return null;
      return <Pressable key={'cand-'+c.owner+'-'+c.profileId} accessibilityRole="button"
        accessibilityLabel={c.name+' · '+c.title+' · '+c.distanceKm+' km'} onPress={()=>openCandidate?.(c.owner,c.profileId)}
        style={{position:'absolute',left:x-8,top:y-8,paddingHorizontal:5,paddingVertical:2,backgroundColor:'#151515',borderRadius:jobMap?10:0,borderWidth:1,borderColor:'#D5F542',zIndex:2}}>
        <Text numberOfLines={1} style={{fontSize:10,fontWeight:'700',color:'#D5F542'}}>{c.title} · {c.distanceKm} km</Text>
      </Pressable>;
    })}
    {(propertyMode?userLocation:professionalMode?initial:undefined)&&(()=>{const p=project((propertyMode?userLocation:initial)!);return <View pointerEvents="none" style={{position:'absolute',left:p.x*scale-left-7,top:p.y*scale-top-7,width:14,height:14,borderRadius:7,backgroundColor:'#287EEA',borderColor:'white',borderWidth:2,zIndex:2}}/>;})()}
    {!!topBar&&!onMove&&<View style={{position:'absolute',left:12,right:jobMap?12:66,top:12,zIndex:3}}>{topBar}</View>}
    {!!onMove&&<Text pointerEvents="none" style={{position:'absolute',top:'50%',left:'50%',fontSize:30,marginTop:-20,marginLeft:-13,color:'#142cc3'}}>⊕</Text>}
    <View style={{position:'absolute',right:12,top:jobMap&&topBar?118:12,gap:8,zIndex:3}}>
      {control('plus','Zoom in',()=>zoom(Math.min(propertyMode&&plotShapes.length?21:18,z+1)))}{control('minus','Zoom out',()=>zoom(Math.max(4,z-1)))}
      {control('locate','Recenter',()=>{move(origin.x,origin.y);zoom(onMove?13:14);})}
      {!onMove&&!professionalMode&&<Pressable accessibilityRole="button" accessibilityLabel="Filter jobs" onPress={()=>{setCustom(stored);type(filters.title);selectTitles(filters.choices);radius(filters.km);showSheet(true);}}
        style={{width:44,height:44,gap:5,justifyContent:'center',alignItems:'center',backgroundColor:active?'#D5F542':'white',borderRadius:jobMap?14:0,...(jobMap?softCardShadow:{}),borderWidth:1,borderColor:'#E4E6DF'}}>
        <MapIcon name="filter"/>
      </Pressable>}
    </View>
    {failed&&<Text onPress={()=>{fail(false);reload(retry+1);}} style={{position:'absolute',left:12,top:onMove?10:102,backgroundColor:'white',padding:8}}>Map unavailable · Retry</Text>}
    {!onMove&&!professionalMode&&job&&<View style={[s.card,s.row,{position:'absolute',bottom:104,left:12,right:12,maxWidth:420,padding:12,gap:10,borderRadius:jobMap?20:14,borderWidth:1,borderColor:'#DFE2D8',zIndex:3}]}>
      <View style={{width:44,height:44,borderRadius:jobMap?12:0,backgroundColor:'#EEF5D0',alignItems:'center',justifyContent:'center'}}><MapIcon name={mapGlyph(job.category,job.title)} size={22}/></View><Pressable accessibilityRole="button" accessibilityLabel={'Open '+job.title} style={{flex:1,gap:3,minHeight:44,justifyContent:'center'}} onPress={()=>open?.(job.id)}>
        <Text numberOfLines={1} style={{fontWeight:'700',fontSize:15}}>{job.title}</Text>
        <Text numberOfLines={1} style={{fontSize:12,color:'#555'}}>{compactPay(job.pay)} · {job.company}</Text>
      </Pressable>
      {jobMap?<Pressable accessibilityRole="button" accessibilityLabel="Open selected job" onPress={()=>open?.(job.id)} style={{width:44,height:44,borderRadius:12,backgroundColor:'#D5F542',alignItems:'center',justifyContent:'center'}}><MapIcon name="arrow" size={23}/></Pressable>:control('arrow','Open selected job',()=>open?.(job.id))}
      {jobs.length>1&&control('next','Next job',()=>{const i=(selected+1)%jobs.length;pick(i);const p=jobs[i];setSelectedPinId(p.id);if(p.lat!=null&&p.lon!=null)set(project({lat:p.lat,lon:p.lon}));})}
    </View>}
    {!onMove&&!professionalMode&&!job&&<Text style={{position:'absolute',bottom:106,left:12,backgroundColor:'white',borderRadius:jobMap?14:0,padding:10}}>{active?'No matches · Adjust filters':'No jobs in '+city}</Text>}
    {!onMove&&!professionalMode&&<Panel open={sheet} close={()=>showSheet(false)}>
          <View style={[s.row,{paddingLeft:16,paddingRight:6,minHeight:54,borderBottomWidth:1,borderColor:'#e6e6e6'}]}>
            <Text accessibilityRole="header" style={{fontSize:17,fontWeight:'700',flex:1}}>Filter jobs</Text>
            <Pressable accessibilityRole="button" onPress={()=>{type('');selectTitles([]);radius(0);}} style={{minHeight:44,justifyContent:'center',paddingHorizontal:6}}>
              <Text style={{fontSize:13,fontWeight:'600',color:'#555'}}>Reset</Text>
            </Pressable>
            <Pressable accessibilityLabel="Close filters" accessibilityRole="button" onPress={()=>showSheet(false)} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:23}}>×</Text></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={{flexShrink:1,flexGrow:0}} contentContainerStyle={{padding:16,gap:12}}>
            <View>
              <View style={s.row}>
                <Text style={{fontSize:14,fontWeight:'700',flex:1}}>Search radius</Text>
                <Text style={{fontSize:13,fontWeight:'600'}}>{km?km+' km':'All distances'}</Text>
              </View>
              {Platform.OS==='web'?<input aria-label="Location radius" aria-valuetext={km?km+' km':'All distances'} type="range" min={0} max={50} step={1} value={km}
                onChange={e=>radius(Number(e.currentTarget.value))} style={{width:'100%',height:32,margin:0,accentColor:'#A7C21D',cursor:'pointer'}}/>:
                <Slider minimumValue={0} maximumValue={50} step={1} value={km} onValueChange={radius}
                  minimumTrackTintColor="#111" maximumTrackTintColor="#ddd" thumbTintColor="#111" style={{width:'100%',height:40}}/>}
              <View style={[s.row,{justifyContent:'space-between'}]}>{['All','25 km','50 km'].map(t=><Text key={t} style={{fontSize:11,color:'#666'}}>{t}</Text>)}</View>
              <View style={[s.row,{flexWrap:'wrap',paddingTop:8,gap:6}]}>
                {RADAR_RADII.map(preset=>{
                  const activePreset=(km||radarKm)===preset;
                  return <Pressable key={preset} accessibilityRole="button" accessibilityState={{selected:activePreset}}
                    onPress={()=>radius(preset)}
                    style={{paddingHorizontal:10,paddingVertical:6,borderWidth:1,borderColor:activePreset?'#151515':'#ddd',backgroundColor:activePreset?'#D5F542':'white'}}>
                    <Text style={{fontSize:12,fontWeight:'600',color:'#151515'}}>{preset} km</Text>
                  </Pressable>;
                })}
              </View>
            </View>
            <View style={[s.row,{paddingTop:14,borderTopWidth:1,borderColor:'#E4E6DF'}]}>
              <Text style={{fontSize:14,fontWeight:'700',flex:1}}>Job titles</Text>
              <Text style={{fontSize:12,color:'#666'}}>{choices.length?choices.length+' selected':'Any title'}</Text>
            </View>
            <View style={{flexDirection:'row',alignItems:'stretch',borderColor:'#ccc',borderWidth:1}}>
              <TextInput accessibilityLabel="Job title" placeholder="Search or add a title" returnKeyType="done" style={[s.input,{flex:1,minHeight:42,borderWidth:0,backgroundColor:'white'}]} value={title} maxLength={50} onSubmitEditing={addTitle} onChangeText={type}/>
              <Pressable accessibilityRole="button" accessibilityLabel="Add title" disabled={!canAdd} onPress={addTitle} style={{minWidth:60,justifyContent:'center',alignItems:'center',backgroundColor:canAdd?'#D5F542':'#F5F6F1'}}>
                <Text style={{fontWeight:'600',fontSize:13,color:canAdd?'#151515':'#777'}}>+ Add</Text>
              </Pressable>
            </View>
            {custom.length>=25&&<Text style={s.muted}>Remove a custom title to add another.</Text>}
            {!!visibleTitles.length&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>
              {visibleTitles.map(t=>{
                const checked=choices.includes(t);
                return <View key={t} style={{flexDirection:'row',maxWidth:'100%'}}><Pressable accessibilityRole="checkbox" accessibilityLabel={t} accessibilityState={{checked}}
                  onPress={()=>toggleTitle(t)} style={{flexDirection:'row',alignItems:'center',gap:4,flexShrink:1,paddingHorizontal:9,
                    minHeight:32,paddingVertical:5,borderWidth:1,borderColor:checked?'#D5F542':'#ddd',backgroundColor:checked?'#D5F542':'white'}}>
                  <Text style={{width:11,fontSize:12,color:checked?'#151515':'#666'}}>{checked?'✓':'+'}</Text>
                  <Text style={{flexShrink:1,fontSize:12,lineHeight:16,fontWeight:'500',color:checked?'#151515':'#151515'}}>{t}</Text>
                </Pressable>
                  {custom.includes(t)&&<Pressable accessibilityRole="button" accessibilityLabel={'Remove '+t} onPress={()=>removeTitle(t)} style={{width:32,borderWidth:1,borderLeftWidth:0,borderColor:checked?'#D5F542':'#ddd',justifyContent:'center',alignItems:'center'}}><Text style={{fontSize:19}}>×</Text></Pressable>}
                </View>;
              })}
            </View>}
            {canAdd&&!titles.some(t=>titleKey(t).includes(titleKey(title)))&&<Text style={s.muted}>Tap Add to keep this title as a custom filter.</Text>}
          </ScrollView>
          <View style={{paddingHorizontal:16,paddingVertical:12,borderTopWidth:1,borderColor:'#E4E6DF'}}>
            <Button primary label={'Show '+matches.length+(matches.length===1?' job':' jobs')} onPress={choose}/>
          </View>
    </Panel>}
    <Text accessibilityRole="link" onPress={()=>Linking.openURL('https://www.openstreetmap.org/copyright')}
      style={{position:'absolute',bottom:onMove||professionalMode?0:76,right:0,padding:5,fontSize:11,backgroundColor:'white'}}>© OpenStreetMap contributors</Text>
  </View>;
}
