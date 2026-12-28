import {Slider} from '@expo/ui/community/slider';
import {useSession} from './session';
import {useRef,useState,type ReactNode} from 'react';
import {Panel} from './Motion';
import {Image,Linking,ScrollView,TextInput,PanResponder,Platform,Pressable,Text,View} from 'react-native';
import {s,Button} from './ui';
import {RADAR_RADII,titleKey,compactPay,filterPins,pinWidth,pinHeight,positionLabel,type Box,type NearbyCandidate,type Pin} from './radarTools';
export type Point={lat:number;lon:number};
const places:Record<string,Point>={Hyderabad:{lat:17.385,lon:78.4867},Bilaspur:{lat:22.0797,lon:82.14},Bengaluru:{lat:12.9716,lon:77.5946}};
export const centerOf=(city:string)=>places[city]||places.Hyderabad;
const project=({lat,lon}:Point)=>({x:(lon+180)/360,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2});
const clamp=(v:number)=>Math.max(0.002,Math.min(.998,v));
export function StreetMap({city,jobs:all=[],candidates=[],open,openCandidate,initial,onMove,radarKm,onRadarKmChange,topBar,professionalMode=false}:{city:string;jobs?:Pin[];candidates?:NearbyCandidate[];open?:(id:number)=>void;openCandidate?:(owner:string,profileId:number)=>void;initial?:Point;onMove?:(point:Point)=>void;radarKm?:number;onRadarKmChange?:(km:number)=>void;topBar?:ReactNode;professionalMode?:boolean}){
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
  const jobs=filterPins(all,filters.title,filters.km,filters.anchor,filters.choices,stored);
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
    pick(0);showSheet(false);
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
  const [failed,fail]=useState(false);
  const [retry,reload]=useState(0);
  const [{width,height},measure]=useState({width:0,height:0});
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
  for(let x=Math.max(0,Math.floor(left/256));width&&x<Math.min(2**z,(left+width)/256);x++){
    for(let y=Math.max(0,Math.floor(top/256));y<Math.min(2**z,(top+height)/256);y++){
      const uri='https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';
      tiles.push(<Image key={uri+retry} onError={()=>fail(true)} source={Platform.OS==='web'?{uri}:{uri,headers:{'User-Agent':'SwaanJobs/1.0 (https://swaanjobs.cuboidsoft.in/)'}}}
        style={{position:'absolute',width:256,height:256,left:Math.round(x*256-left),top:Math.round(y*256-top)}}/>);
    }
  }
  const job=jobs[selected]||jobs[0];
  const occupied:Box[]=[{left:width-48,top:10},{left:width-48,top:60},{left:width-48,top:110},{left:width-48,top:160},
    {left:12,top:height-84},{left:120,top:height-84},{left:235,top:height-84}];
  const reserved=occupied.length;
  const control=(text:string,label:string,press:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press}
    style={{width:44,height:44,backgroundColor:'white',alignItems:'center',justifyContent:'center',borderRadius:0,borderWidth:1,borderColor:'#E4E6DF'}}>
    <Text style={{fontSize:22}}>{text}</Text></Pressable>;
  return <View style={{flex:onMove?undefined:1,height:onMove?255:undefined,overflow:'hidden',backgroundColor:'#e8ede8'}}
    onLayout={e=>measure(e.nativeEvent.layout)}>
    <View {...drag.panHandlers} accessibilityLabel="Drag street map" style={[{position:'absolute',inset:0},Platform.OS==='web'?({touchAction:'none'} as object):undefined]}>
      <View pointerEvents="none" style={{flex:1}}>{tiles}</View>
    </View>
    {jobs.map((p,i)=>{
      if(p.lat==null||p.lon==null)return null;
      const pt=project({lat:p.lat,lon:p.lon});
      const x=pt.x*scale-left,y=pt.y*scale-top;
      if(x<0||y<0||x>width||y>height)return null;
      if(job!==p && (occupied.length-reserved>=Math.min(6,Math.max(3,Math.floor(width*height/58000)))||occupied.some(b=>Math.hypot(b.left+pinWidth/2-x,b.top+pinHeight/2-y)<48))){
        return <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.title+' '+compactPay(p.pay)} hitSlop={8} onPress={()=>open?.(p.id)}
          style={{position:'absolute',left:x-6,top:y-6,width:12,height:12,backgroundColor:'#151515',borderColor:'#D5F542',borderWidth:2}}/>;
      }
      const box=positionLabel(x,y,width,height,occupied);
      const dx=box.left+pinWidth/2-x,dy=box.top+pinHeight/2-y;
      const length=Math.hypot(dx,dy);
      const ink='#151515';
      return <View key={p.id} pointerEvents="box-none" style={{position:'absolute',inset:0}}>
        <View pointerEvents="none" style={{position:'absolute',left:x+dx/2-length/2,top:y+dy/2,width:length,height:1.5,backgroundColor:'#151515',transform:[{rotate:Math.atan2(dy,dx)+'rad'}]}}/>
        <Pressable accessible={false} onPress={()=>open?.(p.id)} style={{position:'absolute',left:x-6,top:y-6,width:12,height:12,backgroundColor:'#151515',borderWidth:2,borderColor:'white'}}/>
        <Pressable accessibilityRole="button" accessibilityLabel={p.title+' · '+(p.pay||'Pay not listed')} onPress={()=>open?.(p.id)}
          style={{position:'absolute',...box,width:pinWidth,height:pinHeight,paddingHorizontal:4,justifyContent:'center',
            backgroundColor:job===p?'#D5F542':'white',borderWidth:1,borderColor:job===p?'#151515':'#bbb'}}>
          <Text numberOfLines={1} style={{fontSize:10,lineHeight:13,color:ink}}>{p.title}</Text>
          <Text numberOfLines={1} style={{fontWeight:'700',color:ink,fontSize:11,lineHeight:14}}>{compactPay(p.pay)}</Text>
        </Pressable>
      </View>;
    })}
    {!onMove&&candidates.map(c=>{
      const pt=project({lat:c.lat,lon:c.lon});
      const x=pt.x*scale-left,y=pt.y*scale-top;
      if(x<0||y<0||x>width||y>height)return null;
      return <Pressable key={'cand-'+c.owner+'-'+c.profileId} accessibilityRole="button"
        accessibilityLabel={c.name+' · '+c.title+' · '+c.distanceKm+' km'} onPress={()=>openCandidate?.(c.owner,c.profileId)}
        style={{position:'absolute',left:x-8,top:y-8,paddingHorizontal:5,paddingVertical:2,backgroundColor:'#151515',borderWidth:1,borderColor:'#D5F542',zIndex:2}}>
        <Text numberOfLines={1} style={{fontSize:10,fontWeight:'700',color:'#D5F542'}}>{c.title} · {c.distanceKm} km</Text>
      </Pressable>;
    })}
    {professionalMode&&initial&&(()=>{const p=project(initial);return <View pointerEvents="none" style={{position:'absolute',left:p.x*scale-left-7,top:p.y*scale-top-7,width:14,height:14,backgroundColor:'#287EEA',borderColor:'white',borderWidth:2}}/>;})()}
    {!!topBar&&!onMove&&<View style={{position:'absolute',left:12,right:66,top:12,zIndex:3}}>{topBar}</View>}
    {!!onMove&&<Text pointerEvents="none" style={{position:'absolute',top:'50%',left:'50%',fontSize:30,marginTop:-20,marginLeft:-13,color:'#142cc3'}}>⊕</Text>}
    <View style={{position:'absolute',right:12,top:12,gap:6,zIndex:3}}>
      {control('+','Zoom in',()=>zoom(Math.min(18,z+1)))}{control('−','Zoom out',()=>zoom(Math.max(4,z-1)))}
      {control('◎','Recenter',()=>{move(origin.x,origin.y);zoom(onMove?13:14);})}
      {!onMove&&!professionalMode&&<Pressable accessibilityRole="button" accessibilityLabel="Filter jobs" onPress={()=>{setCustom(stored);type(filters.title);selectTitles(filters.choices);radius(filters.km);showSheet(true);}}
        style={{width:44,height:44,gap:5,justifyContent:'center',alignItems:'center',backgroundColor:active?'#D5F542':'white',borderWidth:1,borderColor:'#E4E6DF'}}>
        {[22,15,7].map(w=><View key={w} style={{width:w,height:2,backgroundColor:'#151515'}}/>)}
      </Pressable>}
    </View>
    {failed&&<Text onPress={()=>{fail(false);reload(retry+1);}} style={{position:'absolute',left:12,top:onMove?10:102,backgroundColor:'white',padding:8}}>Map unavailable · Retry</Text>}
    {!onMove&&!professionalMode&&job&&<View style={[s.card,s.row,{position:'absolute',bottom:104,left:12,right:12,maxWidth:290,padding:5,paddingLeft:9,zIndex:3}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Open '+job.title} style={{flex:1,gap:3}} onPress={()=>open?.(job.id)}>
        <Text numberOfLines={1} style={{fontWeight:'700',fontSize:13}}>{job.title}</Text>
        <Text numberOfLines={1} style={{fontSize:12,color:'#555'}}>{compactPay(job.pay)} · {job.company}</Text>
      </Pressable>
      {jobs.length>1&&control('›','Next job',()=>{const i=(selected+1)%jobs.length;pick(i);const p=jobs[i];if(p.lat!=null&&p.lon!=null)set(project({lat:p.lat,lon:p.lon}));})}
    </View>}
    {!onMove&&!professionalMode&&!job&&<Text style={{position:'absolute',bottom:106,left:12,backgroundColor:'white',padding:10}}>{active?'No matches · Adjust filters':'No jobs in '+city}</Text>}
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
                    onPress={()=>{radius(preset);onRadarKmChange?.(preset);}}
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
