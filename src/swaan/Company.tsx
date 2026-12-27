import {checkText,FieldError,useValidation} from './validation';
import {useEffect,useState} from 'react';
import {Platform,ScrollView,Text,TextInput,View} from 'react-native';
import {Image} from 'expo-image';
import {Button,s} from './ui';

export type Company=Record<string,string>;
const sections=[
  ['Company profile',['name','Company name'],['headline','Public status (optional, e.g. Hiring)'],['industry','Industry'],['size','Team size'],['about','About the company'],['website','Website (optional, https://)']],
  ['Office address',['address','Street and area'],['city','City'],['state','State'],['postcode','PIN code']],
  ['Hiring contact · private',['representative','Authorised representative'],['email','Official work email'],['phone','Business phone (include country code)']],
] as const;
export function CompanyForm({existing,city,cancel,submit,busy,error,posting}:{existing?:Company;city:string;cancel:()=>void;submit:(fields:Record<string,string|File>)=>void;busy:boolean;error:string;posting:boolean}){
  const [step,setStep]=useState(0);
  const [draft,change]=useState<Company>(existing||{city});
  const [file,pick]=useState<File>();
  const [preview,set]=useState(existing?.logo);
  useEffect(()=>{
    if(!file)return;
    const url=URL.createObjectURL(file);set(url);return ()=>URL.revokeObjectURL(url);
  },[file]);
  const issues:Company={};
  if(!file&&!existing?.logo)issues.logo='Choose a company logo.';
  else if(file&&file.size>2097152)issues.logo='Choose a logo up to 2 MB.';
  else if(file&&!/\.(png|jpe?g)$/i.test(file.name))issues.logo='Choose a JPG or PNG image.';
  const values:Company={};
  for(const [, ...inputs] of sections)for(const [key,label] of inputs){
    const value=draft[key]?.trim()||'';
    values[key]=key==='phone'?value.replace(/[ ()-]/g,''):value;
    checkText(issues,key,label,values[key],key==='about'?1200:key==='website'?250:180,key==='website'||key==='headline');
  }
  if(values.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email))issues.email='Enter a valid work email.';
  if(values.phone&&!/^\+?[0-9]{8,15}$/.test(values.phone))issues.phone='Enter 8 to 15 digits including the country code.';
  if(values.postcode&&!/^[0-9]{6}$/.test(values.postcode))issues.postcode='Enter a six-digit PIN code.';
  if(values.website&&!/^https:\/\/[^\s/]+(\/\S*)?$/.test(values.website))issues.website='Enter a valid URL starting with https://.';
  const form=useValidation(issues);
  const [logoError,showLogoError]=useState('');
  useEffect(()=>{if(/logo|megapixel/i.test(error))showLogoError(error);},[error]);
  const save=()=>{
    if(busy)return;
    if(!form.check()){const key=Object.keys(issues)[0];setStep(key==='logo'?0:Math.max(0,sections.findIndex(([, ...inputs])=>inputs.some(([name])=>name===key))));return;}
    const fields:Record<string,string|File>={...values};
    if(file)fields.logo=file;
    submit(fields);
  };
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14,paddingBottom:50}}>
    <Text style={s.title}>{existing?'Edit company':'Create your company'}</Text>
    <Text style={s.muted}>Step {step+1} of {sections.length} · {sections[step][0]}</Text>
    <View style={s.row}>{sections.map((_,i)=><View key={i} style={{flex:1,height:3,backgroundColor:i<=step?'#D5F542':'#ddd'}}/>)}</View>
    {step===0&&<View style={[s.card,{gap:10}]}><Text style={s.section}>Company logo</Text>
      {!!preview&&<Image source={{uri:preview}} contentFit="contain" style={{width:76,height:76}}/>}
      {Platform.OS==='web'?<input type="file" aria-label="Company logo" accept="image/png,image/jpeg" style={{maxWidth:'100%'}}
        ref={form.fileRef('logo')} onChange={e=>{showLogoError('');pick(e.currentTarget.files?.[0]);}}/>:<Text>Upload your company logo from the web app.</Text>}
      <FieldError message={form.message('logo')||logoError}/>
      <Text style={s.muted}>JPG or PNG · Up to 2 MB</Text></View>}
    {sections.slice(step,step+1).map(([group,...inputs])=><View key={group} style={{gap:12}}>
      <Text style={s.section}>{group}</Text>
      {inputs.map(([key,label])=><View key={key} style={{gap:6}}><Text>{label}</Text>
        <TextInput {...form.bind(key)} style={[s.input,form.border(key),{borderRadius:0},key==='about'&&{minHeight:94,paddingTop:10}]} accessibilityLabel={label}
          autoCapitalize={['website','email'].includes(key)?'none':'sentences'}
          keyboardType={key==='phone'?'phone-pad':key==='email'?'email-address':key==='postcode'?'numeric':'default'}
          value={draft[key]||''} multiline={key==='about'} onChangeText={v=>change({...draft,[key]:v})}/>
        <FieldError message={form.message(key)}/>
      </View>)}
    </View>)}
    <Button primary label={step<2?'Continue':busy?'Saving…':posting?'Save company & continue':'Save company'} onPress={()=>{if(step===2){save();return;}const keys=sections[step].slice(1).map(item=>item[0]);if(form.check(step===0?['logo',...keys]:keys))setStep(step+1);}}/>
    {step>0&&<Button label="Back" onPress={()=>setStep(step-1)}/>}
    <Button label="Cancel" onPress={cancel}/>
  </ScrollView>;
}
