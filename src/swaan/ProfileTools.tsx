import {SwitchTrack} from './Motion';
import {useState} from 'react';
import {Linking,View,Text,Pressable,TextInput,Platform} from 'react-native';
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
export type CertRecord={
  Credential:string;
  Issuer:string;
  Issued:string;
  Expiry:string;
  'Credential ID':string;
  'Verification URL':string;
};
export function parseCertificates(extraRaw?:string,legacyText?:string):CertRecord[]{
  const x=readDetails(extraRaw);
  try{
    const arr=JSON.parse(x.Certificates||'[]');
    if(Array.isArray(arr)&&arr.length){
      return arr.filter(r=>r&&typeof r==='object'&&(r.Credential||r.Issuer)).map(r=>({
        Credential:String(r.Credential||''),
        Issuer:String(r.Issuer||''),
        Issued:String(r.Issued||''),
        Expiry:String(r.Expiry||''),
        'Credential ID':String(r['Credential ID']||''),
        'Verification URL':String(r['Verification URL']||''),
      }));
    }
  }catch{}
  return (legacyText||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(line=>{
    const [Credential='',Issuer='',Issued='']=line.split('|').map(p=>p.trim());
    return {Credential,Issuer,Issued,Expiry:'','Credential ID':'','Verification URL':''};
  });
}
export function formatCertificatesLegacy(items:CertRecord[]):string{
  return items.map(c=>[c.Credential,c.Issuer,c.Issued].filter(Boolean).join(' | ')).join('\n');
}
const certIcon='<path d="M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM8.5 14 7 22l5-3 5 3-1.5-8"/>';
const noticeOptions=['Currently working','Immediate','15 days','30 days','60+ days'];
export function CertificateList({extraRaw,legacyText,onEdit,onRemove}:{extraRaw?:string;legacyText?:string;onEdit?:(index:number)=>void;onRemove?:(index:number)=>void}){
  const items=parseCertificates(extraRaw,legacyText);
  if(!items.length)return null;
  return <View style={{gap:0}}>
    {items.map((c,i)=>{
      const url=c['Verification URL']?.trim()||'';
      const safeUrl=/^https:\/\/[^\s]+$/i.test(url)?url:'';
      const dates=[c.Issued?'Issued '+c.Issued:'',c.Expiry?'Expires '+c.Expiry:''].filter(Boolean).join(' · ');
      return <View key={i} style={{flexDirection:'row',alignItems:'flex-start',gap:12,paddingVertical:12,borderTopWidth:i?1:0,borderColor:'#E4E6DF'}}>
        <View style={{width:44,height:44,backgroundColor:'#F5F6F1',borderWidth:1,borderColor:'#E4E6DF',alignItems:'center',justifyContent:'center'}}>
          <LineIcon path={certIcon} size={22}/>
        </View>
        <View style={{flex:1,minWidth:0,gap:3}}>
          <Text style={{fontSize:15,fontWeight:'700',color:'#151515'}}>{c.Credential}</Text>
          {!!c.Issuer&&<Text style={{fontSize:13,color:'#151515'}}>{c.Issuer}</Text>}
          {!!dates&&<Text style={{fontSize:12,color:'#60635B'}}>{dates}</Text>}
          {!!c['Credential ID']&&<Text style={{fontSize:12,color:'#60635B'}}>Credential ID {c['Credential ID']}</Text>}
          <View style={[s.row,{flexWrap:'wrap',gap:8,paddingTop:safeUrl||onEdit||onRemove?6:0}]}>
            {!!safeUrl&&<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(safeUrl)}
              style={{paddingHorizontal:10,paddingVertical:5,borderWidth:1,borderColor:'#151515',backgroundColor:'white'}}>
              <Text style={{fontSize:12,fontWeight:'600',color:'#151515'}}>Show credential ↗</Text>
            </Pressable>}
            {!!onEdit&&<Pressable accessibilityRole="button" onPress={()=>onEdit(i)} hitSlop={4}>
              <Text style={{fontSize:12,fontWeight:'600',color:'#151515'}}>Edit</Text>
            </Pressable>}
            {!!onRemove&&<Pressable accessibilityRole="button" onPress={()=>onRemove(i)} hitSlop={4}>
              <Text style={{fontSize:12,fontWeight:'600',color:'#A32424'}}>Remove</Text>
            </Pressable>}
          </View>
        </View>
      </View>;
    })}
  </View>;
}
export function CertificatesEditor({extraRaw,legacyText,onChange}:{extraRaw?:string;legacyText?:string;onChange:(nextExtra:string,nextLegacy:string)=>void}){
  const items=parseCertificates(extraRaw,legacyText);
  const [editingIndex,setEditingIndex]=useState<number|null>(null);
  const [draft,setDraft]=useState<CertRecord>({Credential:'',Issuer:'',Issued:'',Expiry:'','Credential ID':'','Verification URL':''});
  const [err,setErr]=useState('');
  const sync=(next:CertRecord[])=>{
    const x=readDetails(extraRaw);
    onChange(JSON.stringify({...x,Certificates:JSON.stringify(next)}),formatCertificatesLegacy(next));
  };
  const openAdd=()=>{
    setErr('');
    setDraft({Credential:'',Issuer:'',Issued:'',Expiry:'','Credential ID':'','Verification URL':''});
    setEditingIndex(-1);
  };
  const openEdit=(i:number)=>{
    setErr('');
    setDraft({...items[i]});
    setEditingIndex(i);
  };
  const saveCert=()=>{
    const name=draft.Credential.trim(),issuer=draft.Issuer.trim(),url=draft['Verification URL'].trim();
    if(!name||!issuer){setErr('Enter both certificate name and issuing organization.');return;}
    if(url&&!/^https:\/\/[^\s]+$/i.test(url)){setErr('Credential URL must start with https://');return;}
    const clean:CertRecord={
      Credential:name,Issuer:issuer,
      Issued:draft.Issued.trim(),Expiry:draft.Expiry.trim(),
      'Credential ID':draft['Credential ID'].trim(),'Verification URL':url,
    };
    const next=editingIndex===-1?[...items,clean]:items.map((c,i)=>i===editingIndex?clean:c);
    sync(next);
    setEditingIndex(null);setErr('');
  };
  return <View style={{backgroundColor:'white',borderWidth:1,borderColor:'#E4E6DF',padding:12,gap:10}}>
    <View style={[s.row,{justifyContent:'space-between'}]}>
      <Text style={s.section}>Licenses & certifications</Text>
      {editingIndex===null&&<Pressable accessibilityRole="button" onPress={openAdd}
        style={{paddingHorizontal:10,paddingVertical:6,backgroundColor:'#D5F542',borderWidth:1,borderColor:'#151515'}}>
        <Text style={{fontSize:12,fontWeight:'700',color:'#151515'}}>+ Add</Text>
      </Pressable>}
    </View>
    {!items.length&&editingIndex===null&&<Text style={s.muted}>Add certificates or licenses to build trust with recruiters (optional).</Text>}
    <CertificateList extraRaw={extraRaw} legacyText={legacyText} onEdit={editingIndex===null?openEdit:undefined}
      onRemove={editingIndex===null?i=>sync(items.filter((_,idx)=>idx!==i)):undefined}/>
    {editingIndex!==null&&<View style={{backgroundColor:'#F5F6F1',padding:12,gap:8,borderWidth:1,borderColor:'#E4E6DF'}}>
      <Text style={{fontSize:13,fontWeight:'700'}}>{editingIndex===-1?'Add license or certification':'Edit license or certification'}</Text>
      <TextInput style={[s.input,{backgroundColor:'white'}]} placeholder="Name (e.g. Meta Front-End Developer) *" accessibilityLabel="Certificate name" maxLength={120} value={draft.Credential} onChangeText={v=>setDraft({...draft,Credential:v})}/>
      <TextInput style={[s.input,{backgroundColor:'white'}]} placeholder="Issuing organization (e.g. Coursera) *" accessibilityLabel="Issuing organization" maxLength={120} value={draft.Issuer} onChangeText={v=>setDraft({...draft,Issuer:v})}/>
      <View style={[s.row,{gap:8}]}>
        <TextInput style={[s.input,{flex:1,backgroundColor:'white'}]} placeholder="Issue date (e.g. Jun 2024)" accessibilityLabel="Issue date" maxLength={30} value={draft.Issued} onChangeText={v=>setDraft({...draft,Issued:v})}/>
        <TextInput style={[s.input,{flex:1,backgroundColor:'white'}]} placeholder="Expiry date (optional)" accessibilityLabel="Expiry date" maxLength={30} value={draft.Expiry} onChangeText={v=>setDraft({...draft,Expiry:v})}/>
      </View>
      <TextInput style={[s.input,{backgroundColor:'white'}]} placeholder="Credential ID (optional)" accessibilityLabel="Credential ID" maxLength={80} value={draft['Credential ID']} onChangeText={v=>setDraft({...draft,'Credential ID':v})}/>
      <TextInput style={[s.input,{backgroundColor:'white'}]} placeholder="Credential URL (optional, https://…)" accessibilityLabel="Credential URL" autoCapitalize="none" maxLength={250} value={draft['Verification URL']} onChangeText={v=>setDraft({...draft,'Verification URL':v})}/>
      {!!err&&<Text accessibilityRole="alert" style={{fontSize:12,color:'#A32424'}}>{err}</Text>}
      <View style={[s.row,{gap:8}]}>
        <Button primary label="Save certificate" onPress={saveCert}/>
        <Button label="Cancel" onPress={()=>{setEditingIndex(null);setErr('');}}/>
      </View>
    </View>}
  </View>;
}
export function MoreFields({raw,change,step,customCategories=[],onAddCategory,onRemoveCategory}:{raw?:string;change:(next:string)=>void;step:number;customCategories?:string[];onAddCategory?:(name:string)=>void;onRemoveCategory?:(name:string)=>void}){
 const x=readDetails(raw),[open,show]=useState('');
 const [newCat,setNewCat]=useState('');
 const set=(k:string,v:string)=>change(JSON.stringify({...x,[k]:v}));
 const input=(k:string,label:string)=><View key={k} style={{gap:4}}><Text>{label}</Text><TextInput maxLength={400} style={s.input} value={x[k]||''} accessibilityLabel={label} onChangeText={v=>set(k,v)}/></View>;
 const options=(k:string,title:string,values:string[])=><View key={k} style={{gap:6}}><Text style={s.section}>{title}</Text><View style={[s.row,{flexWrap:'wrap'}]}>{values.map(v=><Button label={v} key={v} primary={x[k]===v} onPress={()=>set(k,v)}/>)}</View></View>;
 const builtIn=Object.keys(categories);
 const savedCustom=[...new Set([...customCategories,...(x.category&&!builtIn.includes(x.category)?[x.category]:[])])];
 const addCustom=()=>{
   const clean=newCat.trim().replace(/\s+/g,' ');
   if(!clean||clean.length>40)return;
   const match=[...builtIn,...savedCustom].find(v=>v.toLowerCase()===clean.toLowerCase());
   const picked=match||clean;
   set('category',picked);
   if(!match)onAddCategory?.(clean);
   setNewCat('');
 };
 if(step===0)return <View style={{gap:12}}>
  <View style={{gap:6}}>
    <Text style={s.section}>Job category</Text>
    <View style={[s.row,{flexWrap:'wrap',gap:6}]}>
      {builtIn.map(v=><Button label={v} key={v} primary={x.category===v} onPress={()=>set('category',v)}/>)}
      {savedCustom.map(v=><View key={'c-'+v} style={{flexDirection:'row'}}>
        <Button label={v} primary={x.category===v} onPress={()=>set('category',v)}/>
        {!!onRemoveCategory&&<Pressable accessibilityRole="button" accessibilityLabel={'Remove '+v}
          onPress={()=>{onRemoveCategory(v);if(x.category===v)set('category','');}}
          style={{width:34,borderWidth:1,borderLeftWidth:0,borderColor:x.category===v?'#D5F542':'#ddd',backgroundColor:x.category===v?'#D5F542':'white',alignItems:'center',justifyContent:'center'}}>
          <Text style={{fontSize:16,color:'#151515'}}>×</Text>
        </Pressable>}
      </View>)}
    </View>
    <View style={{flexDirection:'row',alignItems:'stretch',borderWidth:1,borderColor:'#ccc',marginTop:4}}>
      <TextInput style={[s.input,{flex:1,minHeight:42,borderWidth:0,backgroundColor:'white'}]} maxLength={40}
        placeholder="Add your own category (e.g. Video Editor)" accessibilityLabel="Add custom job category"
        value={newCat} onChangeText={setNewCat} onSubmitEditing={addCustom}/>
      <Pressable accessibilityRole="button" disabled={!newCat.trim()} onPress={addCustom}
        style={{minWidth:64,justifyContent:'center',alignItems:'center',backgroundColor:newCat.trim()?'#D5F542':'#F5F6F1'}}>
        <Text style={{fontSize:13,fontWeight:'700',color:newCat.trim()?'#151515':'#777'}}>+ Add</Text>
      </Pressable>
    </View>
  </View>
  {options('level','Experience level',['Fresher','Experienced'])}
  {x.level==='Experienced'&&<View style={{backgroundColor:'#F5F6F1',padding:12,gap:10,borderWidth:1,borderColor:'#E4E6DF'}}>
    <Text style={{fontSize:13,fontWeight:'700'}}>Experience details</Text>
    <View style={[s.row,{gap:8}]}>
      <View style={{flex:1,gap:4}}>
        <Text style={{fontSize:12}}>Years</Text>
        <TextInput style={[s.input,{backgroundColor:'white'}]} keyboardType="numeric" maxLength={2} placeholder="e.g. 2" accessibilityLabel="Total years of experience" value={x['Total years']||''} onChangeText={v=>set('Total years',v.replace(/\D/g,''))}/>
      </View>
      <View style={{flex:1,gap:4}}>
        <Text style={{fontSize:12}}>Months (0–11)</Text>
        <TextInput style={[s.input,{backgroundColor:'white'}]} keyboardType="numeric" maxLength={2} placeholder="e.g. 6" accessibilityLabel="Additional months of experience" value={x['Additional months']||''} onChangeText={v=>{const n=v.replace(/\D/g,'');set('Additional months',n&&Number(n)>11?'11':n);}}/>
      </View>
    </View>
    <TextInput style={[s.input,{backgroundColor:'white'}]} maxLength={120} placeholder="Current or last role (e.g. Web Developer)" accessibilityLabel="Current or last role" value={x.lastRole||''} onChangeText={v=>set('lastRole',v)}/>
    <TextInput style={[s.input,{backgroundColor:'white'}]} maxLength={120} placeholder="Current or last company (optional)" accessibilityLabel="Current or last company" value={x.lastCompany||''} onChangeText={v=>set('lastCompany',v)}/>
    <View style={{gap:5}}>
      <Text style={{fontSize:12}}>Notice period / status</Text>
      <View style={[s.row,{flexWrap:'wrap',gap:6}]}>
        {noticeOptions.map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:x['Notice period']===v}}
          onPress={()=>set('Notice period',v)}
          style={{paddingHorizontal:9,paddingVertical:6,borderWidth:1,borderColor:x['Notice period']===v?'#151515':'#ddd',backgroundColor:x['Notice period']===v?'#D5F542':'white'}}>
          <Text style={{fontSize:12,fontWeight:'600',color:'#151515'}}>{v}</Text>
        </Pressable>)}
      </View>
    </View>
  </View>}
  {options('availability','Availability',['Actively looking','Open to opportunities','Not available'])}
 </View>;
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
        <Pressable accessibilityRole="button" disabled={disabled} style={{padding:11,borderRadius:10,backgroundColor:color}} onPress={()=>{ask(false);action?.()}}><Text style={{color:'white',fontWeight:'600'}}>Confirm</Text></Pressable>
      </View>
    </View>}
  </View>
}
