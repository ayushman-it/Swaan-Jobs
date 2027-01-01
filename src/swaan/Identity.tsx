import {useEffect,useRef,useState} from 'react';
import {Image} from 'expo-image';
import {Platform,Pressable,Share,Text,View} from 'react-native';
import {Button,s,softCardShadow} from './ui';
import {Panel} from './Motion';
import {useSession} from './session';

function vector(path:string){
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke="#151515" stroke-width="1.8" fill="none">'+path+'</svg>');
}
const portrait=vector('<circle cx="12" cy="8" r="4"/><path d="M4 21v-2c0-6 16-6 16 0v2"/>');
const shareIcon=vector('<path d="M5 10H3v11h18V10h-2M12 15V3M6.5 8.5 12 3l5.5 5.5"/>');
export const mark=(saved:boolean)=>vector('<path fill="'+(saved?'#151515':'none')+'" d="M5 3h14v18l-7-5-7 5Z"/>');
export function IconActions({share,save,saved}:{share:()=>void;save:()=>void;saved:boolean}){
  return <View style={[s.row,{gap:6}]}>
    {[true,false].map(isShare=><Pressable accessibilityRole="button" key={String(isShare)}
      accessibilityLabel={isShare?'Share':saved?'Saved · Remove from saved':'Save'}
      accessibilityState={isShare?{}:{selected:saved}} onPress={isShare?share:save}
      style={({pressed})=>({height:36,width:36,borderColor:'#E4E6DF',borderWidth:1,backgroundColor:pressed?'#eee':'white',alignItems:'center',justifyContent:'center'})}>
      <Image source={{uri:isShare?shareIcon:mark(saved)}} style={{width:22,height:22}}/>
    </Pressable>)}
  </View>;
}
export function Portrait({name,value,size=68,rounded=false}:{name:string;value?:string;size?:number;rounded?:boolean}){
  const inverse=value==='inverse';
  const uploaded=value?.startsWith('data:');
  return <View style={{width:size,height:size,borderRadius:rounded?18:0,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:inverse?'#151515':'#eee'}}>
    {inverse||value==='initials'?<Text style={{fontWeight:'700',fontSize:size*.36,color:inverse?'white':'#151515'}}>{name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</Text>:
    <Image source={{uri:uploaded?value:portrait}} style={{width:uploaded?size:size*.6,height:uploaded?size:size*.6}}/>}
  </View>;
}
export function AvatarSetup({name,value,change,upload,deviceOnly=false,compact=false}:{name:string;value?:string;change:(v:string)=>void;upload?:(f:File)=>void;deviceOnly?:boolean;compact?:boolean}){
  const [editing,set]=useState(false);
  const [localPhoto,setLocalPhoto]=useState('');
  const {notify}=useSession();
  useEffect(()=>{if(deviceOnly&&Platform.OS==='web')try{setLocalPhoto(localStorage.getItem('swaan-demo-avatar')||'');}catch{}},[deviceOnly]);
  const input=useRef<HTMLInputElement>(null);
  const pick=()=>{if(Platform.OS==='web')input.current?.click();else set(true);};
  async function choose(file:File){
    if(file.size>15*1024*1024){notify({message:'Choose a photo up to 15 MB'});return;}
    const url=URL.createObjectURL(file);
    try{
      const image=new window.Image();image.src=url;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('Image processing unavailable');
      const side=Math.min(image.naturalWidth,image.naturalHeight);
      if(!side)throw Error('Invalid image');
      ctx.fillStyle='white';ctx.fillRect(0,0,256,256);
      ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,256,256);
      if(upload){
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
        if(!blob)throw Error('Image conversion unavailable');
        upload(new File([blob],'profile-photo.jpg',{type:'image/jpeg'}));
      }else if(deviceOnly){
        const small=document.createElement('canvas');small.width=small.height=96;const context=small.getContext('2d');if(!context)throw Error();context.drawImage(canvas,0,0,96,96);
        let photo=small.toDataURL('image/jpeg',.72);for(let q=.6;photo.length>8000&&q>.1;q-=.1)photo=small.toDataURL('image/jpeg',q);
        if(photo.length>8000)throw Error('Photo too large');
        change(photo);localStorage.removeItem('swaan-demo-avatar');setLocalPhoto('');notify({message:'Photo saved to demo account'});
      }
    }catch{notify({message:'Could not read this photo. Choose a JPG or PNG.'});}
    finally{URL.revokeObjectURL(url);}
  }
  return <View style={{gap:5,alignItems:'center'}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Upload profile photo" onPress={()=>set(true)} style={{position:'relative'}}>
      <Portrait name={name} value={value?.startsWith('data:')?value:localPhoto||value} size={compact?88:76} rounded={compact}/><View style={{position:'absolute',bottom:-2,right:-2,backgroundColor:'#151515',width:24,height:24,borderRadius:compact?12:0,borderWidth:2,borderColor:'white',alignItems:'center',justifyContent:'center'}}><Text style={{color:'white',fontWeight:'700'}}>＋</Text></View>
    </Pressable>
    {Platform.OS==='web'&&(upload||deviceOnly)&&<input hidden ref={input} aria-label="Choose profile photo" type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(file)void choose(file);e.target.value='';}}/>}
    <Pressable accessibilityRole="button" onPress={()=>set(!editing)} style={{paddingVertical:4}}>
      <Text style={{fontWeight:'600',fontSize:compact?11:14,color:'#555',textDecorationLine:compact?'none':'underline'}}>{compact?'Edit photo':'Avatar options'}</Text>
    </Pressable>
    <Panel open={editing} close={()=>set(false)}><View style={{padding:16,gap:12}}>
      <View style={[s.row,{justifyContent:'space-between'}]}><Text style={{fontSize:18,fontWeight:'700'}}>Profile photo</Text><Pressable accessibilityRole="button" accessibilityLabel="Close photo options" onPress={()=>set(false)} style={{padding:8}}><Text style={{fontSize:22}}>×</Text></Pressable></View>
      <View style={[s.row,{backgroundColor:'#F5F6F1',padding:10,gap:12}]}><Portrait name={name} value={value?.startsWith('data:')?value:localPhoto||value} size={56}/><View style={{flex:1,gap:3}}><Text style={s.section}>{name}</Text><Text style={{fontSize:12,color:'#666'}}>{deviceOnly?'Shared demo account · synced photo':'Visible to other members'}</Text></View></View>
      <Text style={{fontSize:13,fontWeight:'600'}}>Choose an avatar</Text>
      <View style={{flexDirection:'row',gap:10}}>{['default','initials','inverse'].map((style,i)=>
        <Pressable key={style} accessibilityRole="button" accessibilityLabel={'Use '+style+' avatar'} onPress={()=>{if(deviceOnly&&Platform.OS==='web'){try{localStorage.removeItem('swaan-demo-avatar');}catch{}setLocalPhoto('');}change(style);set(false);}} style={{flex:1,alignItems:'center',gap:5,padding:8,backgroundColor:'#F5F6F1'}}>
          <Portrait name={name} value={style} size={44}/><Text style={{fontSize:11,color:'#555'}}>{['Default','Initials','Dark'][i]}</Text>
        </Pressable>)}</View>
      {(upload||deviceOnly)&&Platform.OS==='web'&&<Button primary label="Upload photo" onPress={()=>{set(false);pick();}}/>}
      {deviceOnly&&!!localPhoto&&<Button label="Sync previous photo" onPress={async()=>{try{const blob=await (await fetch(localPhoto)).blob();await choose(new File([blob],'avatar.jpg',{type:'image/jpeg'}));set(false);}catch{notify({message:'Choose your photo again'});}}}/>}
      {deviceOnly&&<Text style={{fontSize:11,color:'#666',lineHeight:16}}>Photos on the shared demo login are visible to its other users.</Text>}
    </View></Panel>
  </View>;
}
export type Talent={publicId?:string;looking?:number;featured?:number;boosted?:number;headline?:string;certificates?:string;profileId?:number;available?:number;owner:string;title:string;city:string;detail:string;availability:string;projects:string;schedule:string;experience:string;skills:string;premium:number;achievements?:string;resumePublic?:number};
function CareerSection({label,body,experience=false}:{label:string;body:string;experience?:boolean}){
  const [expanded,set]=useState(true);
  return <View style={[s.card,{gap:10}]}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>set(!expanded)} style={s.row}><Text style={[s.section,{flex:1}]}>{label}</Text><Text style={{fontSize:19}}>{expanded?'−':'+'}</Text></Pressable>
    {expanded&&(experience?<View>{body.split(/\n/).filter(Boolean).map((line,i,rows)=>{
      const [period,role,company]=line.split('|').map(v=>v.trim());
      return <View key={i} style={{flexDirection:'row',gap:12}}>
        <View style={{alignItems:'center',width:18}}>
          <View style={{width:16,height:16,borderRadius:8,borderWidth:2,backgroundColor:i?'white':'#151515'}}/>
          {i<rows.length-1&&<View style={{width:1,flex:1,backgroundColor:'#777'}}/>}
        </View>
        <View style={{flex:1,gap:4,paddingBottom:i<rows.length-1?20:0}}>
          <Text style={{fontWeight:'700',fontSize:15}}>{company||role||period}</Text>
          {!!company&&<Text>{role}</Text>}
          {!!role&&<Text style={s.muted}>{period}</Text>}
        </View>
      </View>;
    })}</View>:<Text style={{lineHeight:22,color:'#444'}}>{body}</Text>)}
  </View>;
}
const careerTabs=[
  ['Profile',portrait],
  ['Credentials',vector('<path d="M14 16H3V4h18v10M6 8h8M6 12h4"/><circle cx="17" cy="14" r="4"/><path d="M14 17v5l3-2 3 2v-5"/>')],
  ['Reviews',vector('<path d="M3 3h18v15H9l-6 4z"/><path d="m12 6 1.4 2.8 3.1.4-2.3 2.2.6 3.1-2.8-1.4-2.8 1.4.6-3.1-2.3-2.2 3.1-.4z"/>')],
] as const;
function CertificateRow({line}:{line:string}){
  const [title,...details]=line.split(/\s*[|·]\s*/);
  return <View style={[s.row,{alignItems:'flex-start',paddingVertical:6}]}>
    <View style={{padding:10,borderRadius:10,backgroundColor:'#F5F6F1'}}><Image source={{uri:careerTabs[1][1]}} style={{width:23,height:23}}/></View>
    <View style={{flex:1,gap:4}}><Text style={{fontWeight:'700',lineHeight:20}}>{title}</Text>
    {!!details.length&&<Text style={s.muted}>{details.join(' · ')}</Text>}</View>
  </View>;
}
export function Career({profile,manage}:{profile:Talent;manage?:()=>void}){
  const certificates=(profile.certificates||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  const preview=!!manage&&!!profile.featured;
  const [tab,select]=useState('Profile');
  const sections=tab==='Profile'?[['About',profile.detail],['Experience',profile.experience],['Skills',profile.skills],['Projects',profile.projects]]:
    tab==='Credentials'&&profile.achievements?[['Achievements',profile.achievements]]:[];
  return <View style={{gap:12}}>
    <View style={[s.card,{backgroundColor:'#F3F7E3'}]}>
      <Text style={{color:'#176349',fontWeight:'700',fontSize:12}}>● {profile.available===0?'Availability paused':profile.headline||'Open for work'}</Text>
      <Text style={s.title}>{profile.title}</Text>{profile.publicId&&<Text selectable style={{fontSize:11,color:'#555'}}>{profile.publicId}</Text>}
      <Text style={s.muted}>{[profile.city,profile.available===0?'':profile.availability,profile.schedule].filter(Boolean).join(' · ')}</Text>
    </View>
    <View style={{flexDirection:'row',backgroundColor:'white',borderRadius:14,padding:4,gap:4}}>
      {careerTabs.map(([label,icon])=><Pressable key={label} accessibilityRole="tab" accessibilityState={{selected:tab===label}} onPress={()=>select(label)}
        style={{flex:1,alignItems:'center',gap:5,paddingVertical:10,borderRadius:10,backgroundColor:tab===label?'#D5F542':'#F5F6F1'}}>
        <Image source={{uri:icon}} style={{width:20,height:20,opacity:tab===label?1:0.55}}/>
        <Text style={{textAlign:'center',fontWeight:'600',fontSize:13,color:tab===label?'#151515':'#666'}}>{label}</Text>
      </Pressable>)}
    </View>
    {tab==='Credentials'&&<View style={[s.card,{gap:12}]}>
      <Text style={s.section}>Certificates</Text>
      {certificates.map((line,i)=><CertificateRow key={i} line={line}/>)}
      {!certificates.length&&<Text style={s.muted}>No certificates published yet.</Text>}
      {!certificates.length&&preview&&<View style={{gap:6,padding:12,backgroundColor:'#F5F6F1'}}>
        <Text style={{fontSize:12,fontWeight:'700'}}>Example · Only visible to you</Text>
        <CertificateRow line="React Development | Example Academy | 2024"/>
      </View>}
      {!!manage&&<><Text style={s.muted}>Edit this job profile and go to step 3 to update certificates and achievements.</Text><Button label="Manage job profiles" onPress={manage}/></>}
    </View>}
    {tab==='Reviews'&&<View style={[s.card,{gap:12}]}>
      <Text style={s.section}>No published reviews yet</Text>
      {preview&&<View style={{gap:8,padding:14,backgroundColor:'#F5F6F1'}}>
        <Text style={{fontSize:12,fontWeight:'700'}}>Example · Only visible to you</Text>
        <Text style={{fontSize:16}}>★★★★☆</Text>
        <Text style={{lineHeight:21}}>Explained the API changes clearly and helped the team test the integration.</Text>
        <Text style={s.muted}>Sample review · Excluded from ratings</Text>
      </View>}
    </View>}
    {sections.map(([label,body])=><CareerSection key={label} label={label} body={body||'No details added yet.'} experience={label==='Experience'}/>)}
  </View>;
}
export function ProfileActions({id,name,description='',saved,save,download}:{id:string;name:string;description?:string;saved:boolean;save:()=>void;download?:()=>void}){
  const {notify}=useSession();
  const [copy,set]=useState('');
  async function share(){
    const url=(Platform.OS==='web'?location.origin:'https://swaanjobs.cuboidsoft.in')+'/?screen=candidate-public&listing='+encodeURIComponent(id);
    const text=[name+' on Swaan Jobs',description].filter(Boolean).join('\n');
    try{
      if(Platform.OS!=='web')await Share.share({message:text+'\n'+url});
      else if(navigator.share)await navigator.share({title:name+' on Swaan Jobs',text,url});
      else{await navigator.clipboard.writeText(text+'\n'+url);notify({message:'Profile link copied'});}
    }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))set(url);}
  }
  return <View style={{gap:6}}><View style={[s.row,{gap:8}]}><IconActions share={share} save={save} saved={saved}/>{download&&<View style={{flex:1}}><Button primary label="Download résumé" onPress={download}/></View>}</View>{!!copy&&<Text selectable>{copy}</Text>}</View>;
}

export function TalentCard({id,name,role,city,photo,status,skills,experience,open,bookmark,saved,compact=false}:{
  id:string;name:string;role:string;city:string;photo?:string|number;status?:string;skills?:string;experience?:string;
  open:()=>void;bookmark?:()=>void;saved?:boolean;compact?:boolean;
}){
  const sample=id.startsWith('sample-');
  const recent=experience?.split('\n')[0].split('|').pop()?.trim();
  return <View style={{backgroundColor:'white',padding:compact?12:13,gap:7,borderRadius:14,...softCardShadow}}>
    <Pressable accessibilityRole="button" accessibilityLabel={'View profile '+name} onPress={open} style={{flexDirection:'row',gap:12}}>
      <View style={{width:44,height:44,borderRadius:8,borderWidth:1,borderColor:'#E4E6DF',overflow:'hidden',backgroundColor:'#F5F6F1'}}>
        {photo?<Image source={photo} contentFit="cover" style={{width:44,height:44}}/>:
          sample?<Image source={require('../../assets/swaan/f4540b6694c868ee.png')} contentFit="fill" style={{width:176,height:59,position:'absolute',left:id==='sample-developer'?-44:0}}/>:
          <Portrait name={name} value="initials" size={44}/>}
      </View>
      <View style={{flex:1,minWidth:0,gap:3}}>
        <Text numberOfLines={2} style={{fontSize:15,lineHeight:20,fontWeight:'700',paddingRight:bookmark?30:0}}>{name.split(' · Sample')[0]}</Text>
        <Text numberOfLines={2} style={{fontSize:13,lineHeight:18,color:'#45483E'}}>{role}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:5,marginTop:compact?4:7}}><Image source={{uri:vector('<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>')}} style={{width:15,height:15,opacity:.65}}/><Text numberOfLines={2} style={{flex:1,fontSize:12,color:'#62675C'}}>{city}{sample?' · Sample':''}</Text></View>{compact&&!!status&&<Text numberOfLines={1} style={{fontSize:12,color:'#506017'}}>{status}</Text>}
        {!compact&&!!recent&&<Text numberOfLines={1} style={{fontSize:12,color:'#62675C'}}>{recent}</Text>}
      </View>
    </Pressable>
    {!compact&&(!!skills||!!status)&&<View style={{marginLeft:56,gap:6}}>{!!skills&&<Text numberOfLines={2} style={{fontSize:12,lineHeight:17,color:'#62675C'}}>{skills.split(/[,;\n]/).filter(Boolean).slice(0,3).map(v=>v.trim()).join(' · ')}</Text>}
      {!!status&&<Text numberOfLines={2} style={{fontSize:12,color:'#506017'}}>{status}</Text>}
    </View>}
    {bookmark&&<Pressable accessibilityRole="button" accessibilityLabel={saved?'Unsave profile':'Save profile'} accessibilityState={{selected:saved}} onPress={bookmark} hitSlop={5}
      style={{position:'absolute',right:6,top:6,padding:7,backgroundColor:saved?'#D5F542':'white'}}>
      <Image source={{uri:mark(!!saved)}} style={{width:18,height:18}}/>
    </Pressable>}
  </View>;
}
