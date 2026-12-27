import {SwitchTrack} from './Motion';
import {useState} from 'react';
import {View,Text,Pressable,TextInput,Platform} from 'react-native';
import {LineIcon} from './Discovery';
import {Button,s} from './ui';

export type Details=Record<string,string>;
export const readDetails=(raw?:string):Details=>{try{return JSON.parse(raw||'{}')||{}}catch{return {}}};
type Basic={title:string;detail:string;city:string;skills?:string;experience?:string;availability?:string;extra?:string;projects?:string;certificates?:string;resume:number};
export const complete=(p:Basic)=>Math.round(100*[p.title,p.detail,p.city,p.skills,p.experience||readDetails(p.extra).level,p.availability,p.projects,p.certificates,p.resume,readDetails(p.extra).category].filter(Boolean).length/10);
export function FileChoice({label,choose,disabled=false}:{label:string;choose:(f:File)=>void;disabled?:boolean}){
 const [error,set]=useState('');
 if(Platform.OS!=='web')return <Text>Manage documents in Swaan Jobs on the web.</Text>;
 return <View style={{gap:5}}>
  <label style={{position:'relative',display:'block',backgroundColor:'#D5F542',color:'#151515',textAlign:'center',fontFamily:'inherit',fontWeight:600,padding:10,fontSize:14,overflow:'hidden'}}>
    {label}
    <input aria-label={label} type="file" disabled={disabled} accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style={{position:'absolute',inset:0,width:'100%',height:'100%',opacity:0,cursor:'pointer'}} onChange={e=>{
      const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return;
      if(!/\.(pdf|docx)$/i.test(file.name)||!file.size||file.size>2097152){set('Choose a PDF or DOCX up to 2 MB.');return;}
      set('');choose(file);
    }}/>
  </label>
  {!!error&&<Text accessibilityRole="alert" style={{color:'#ab1424'}}>{error}</Text>}
 </View>
}
export function generate(name:string,p:Basic,email?:string){
 const page=window.open('','_blank');if(!page)return false;
 page.opener=null;const doc=page.document;doc.title=name+' – '+p.title;
 doc.body.style.cssText='margin:8%;font:15px/1.55 system-ui;color:#151515;white-space:pre-wrap;overflow-wrap:anywhere';
 const print=doc.createElement('button');print.textContent='Print / Save PDF';print.onclick=()=>page.print();doc.body.append(print);
 const css=doc.createElement('style');css.textContent='@media print{button{display:none}}';doc.head.append(css);
 for(const [heading,value] of [[name,[p.title,p.city,email].filter(Boolean).join(' · ')],['Summary',p.detail],['Skills',p.skills],['Experience',p.experience],['Projects',p.projects],['Certificates',p.certificates]]){
   if(!value)continue;const title=doc.createElement('h2');title.textContent=heading||'';doc.body.append(title,doc.createTextNode(value));
 }
 return true;
}
const categories:Record<string,string[]>={
 Driver:['Licence type','Valid until','Vehicle type','Driving experience'],
 Delivery:['Vehicle availability','Driving licence','Preferred hours'],
 Software:['Languages & frameworks','Tools','GitHub','Portfolio'],
 Electrician:['Specialization','Technical certification','Tools available'],
 Teacher:['Subjects','Teaching levels','Qualifications','Teaching experience'],
 Cook:['Cuisine','Kitchen experience'],Other:['Specialization']
};
const groups:Record<string,string[]>={
 'Employment':['Company','Role','Employment type','Industry','City','From','Until or present','Responsibilities','Achievements','Skills used'],
 'Education':['Qualification','Degree','Specialization','Institution','Start year','Passing year or studying','Grade'],
 'Certificates':['Credential','Issuer','Issued','Expiry','Credential ID','Verification URL'],
 'Languages':['Language','Proficiency'],
 'Projects':['Project','Description','Role','Technologies','From','Until','URL'],
 'Skill details':['Skill','Category','Proficiency','Experience','Last used','Primary or additional']
};
export function MoreFields({raw,change,step}:{raw?:string;change:(next:string)=>void;step:number}){
 const x=readDetails(raw),[open,show]=useState('');
 const set=(k:string,v:string)=>change(JSON.stringify({...x,[k]:v}));
 const input=(k:string,label:string)=><View key={k} style={{gap:4}}><Text>{label}</Text><TextInput maxLength={400} style={s.input} value={x[k]||''} accessibilityLabel={label} onChangeText={v=>set(k,v)}/></View>;
 const options=(k:string,title:string,values:string[])=><View key={k} style={{gap:6}}><Text style={s.section}>{title}</Text><View style={[s.row,{flexWrap:'wrap'}]}>{values.map(v=><Button label={v} key={v} primary={x[k]===v} onPress={()=>set(k,v)}/>)}</View></View>;
 if(step===0)return <View style={{gap:10}}>{options('category','Job category',Object.keys(categories))}{options('level','Experience level',['Fresher','Experienced'])}{options('availability','Availability',['Actively looking','Open to opportunities','Not available'])}</View>;
 if(step!==1)return null;
 return <View style={{gap:12}}>
  {(categories[x.category]||[]).map(label=>input(x.category+'.'+label,label))}
  {Object.entries({...groups,'Job preferences':[],'Compensation':[]}).filter(([k])=>k!=='Employment'||x.level!=='Fresher').map(([k,fields])=>{
    const rows:Details[]=(()=>{try{const a=JSON.parse(x[k]||'[]');return Array.isArray(a)?a.filter(row=>row&&typeof row==='object'&&Object.values(row).every(v=>typeof v==='string')):[]}catch{return []}})();
    const update=(items:Details[])=>set(k,JSON.stringify(items));
    return <View key={k} style={{gap:10}}>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:open===k}} onPress={()=>show(open===k?'':k)} style={[s.row,{paddingVertical:10}]}><Text style={[s.section,{flex:1}]}>{k}{rows.length?' · '+rows.length:''}</Text><Text>{open===k?'−':'+'}</Text></Pressable>
      {open===k&&(k==='Compensation'?<>
       {input('currentPay','Current salary · private')}{input('minPay','Minimum expected')}{input('maxPay','Maximum expected')}{input('currency','Currency code')}{options('period','Pay period',['Hourly','Daily','Weekly','Monthly','Yearly'])}{options('negotiable','Negotiable',['Yes','No'])}
      </>:k==='Job preferences'?<>
       {['Profile name','Subcategory','Industry','Total years','Additional months','Relevant experience','Employment status','Preferred roles','Categories','Industries','Cities','Job types','Preferred hours','Shifts','Excluded categories','Notice period','Joining date','Working days','LinkedIn','Website'].map(label=>input(label,label))}
       {input('radius','Commute radius (km)')}{options('mode','Work mode',['Remote','Hybrid','On-site'])}{options('relocate','Relocate',['Yes','No'])}
      </>:<>
       {rows.map((row,i)=><View key={i} style={s.card}>{fields.map(field=><TextInput key={field} style={s.input} placeholder={field} accessibilityLabel={field} maxLength={500} value={row[field]||''} onChangeText={v=>update(rows.map((item,n)=>n===i?{...item,[field]:v}:item))}/>)}<Button label="Remove record" onPress={()=>update(rows.filter((_,n)=>n!==i))}/></View>)}
       <Button label="Add record" onPress={()=>update([...rows,{}])}/>
      </>)}
    </View>
  })}
 </View>
}

const paths={
  active:'M12 2v10M6 5a9 9 0 1 0 12 0',
  visible:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5ZM10 20q2 3 4 0',
  star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  boost:'M14 2 4 14h7l-1 8 10-12h-7Z',
  copy:'M8 8h13v13H8ZM4 16H3V3h13v1',
  archive:'M3 3h18v5H3ZM5 8v13h14V8M10 12h4',
  delete:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  download:'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
  document:'M5 2h10l4 4v16H5ZM14 2v6h5M8 12h8m-8 4h6',
  edit:'M3 21l1-5L17 3l4 4L8 20ZM14 6l4 4'
};
export function Setting({icon,title,hint,checked,tag,action,confirm,disabled=false}:{
  icon:keyof typeof paths;title:string;hint?:string;checked?:boolean;tag?:string;action?:()=>void;confirm?:string;disabled?:boolean;
}){
  const [asking,ask]=useState(false);
  const color=icon==='delete'?'#A32424':'#151515';
  const toggle=checked!==undefined;
  return <View style={{borderTopWidth:1,borderColor:'#E4E6DF'}}>
    <Pressable disabled={disabled||!action} accessibilityRole={!action?'text':toggle?'switch':'button'} accessibilityLabel={title}
      aria-checked={checked} accessibilityState={toggle?{checked,disabled}:{disabled}} onPress={()=>confirm?ask(true):action?.()}
      style={({pressed})=>[s.row,{minHeight:50,gap:12,paddingVertical:11,backgroundColor:pressed?'#F5F6F1':'white',opacity:disabled ? 0.6 : 1}]}>
      <LineIcon path={'<path d="'+paths[icon]+'"/>'} color={color}/>
      <View style={{flex:1,gap:3}}><Text style={{fontWeight:'600',fontSize:14,color}}>{title}</Text>
        {!!hint&&<Text style={{fontSize:12,lineHeight:17,color:'#60635B'}}>{hint}</Text>}</View>
      {toggle?<SwitchTrack checked={checked}/>
        :tag?<Text style={{fontSize:12,fontWeight:'600',padding:5,backgroundColor:action?'#F5F6F1':'#D5F542'}}>{tag}</Text>
        :action?<Text style={{fontSize:20,color}}>›</Text>:null}
    </Pressable>
    {asking&&<View style={{padding:12,backgroundColor:'#F5F6F1',gap:10}}>
      <Text accessibilityRole="alert" style={{lineHeight:20}}>{confirm}</Text>
      <View style={[s.row,{justifyContent:'flex-end',flexWrap:'wrap'}]}><Button label="Cancel" onPress={()=>ask(false)}/>
        <Pressable accessibilityRole="button" disabled={disabled} style={{padding:11,backgroundColor:color}} onPress={()=>{ask(false);action?.()}}><Text style={{color:'white',fontWeight:'600'}}>Confirm</Text></Pressable>
      </View>
    </View>}
  </View>
}
