import {Loading} from './Motion';
import {checkText,FieldError,useValidation} from './validation';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { hosted, useSession } from './session';
import { Button, s, type Go } from './ui';

type Course={id:string;title:string;description:string;kind:string;bytes:number;archived:number};
const url='/api/session.php?courses=1';
const headers={'X-Swaan-Preview':'1'};

export function Courses({upload,go}:{upload:boolean;go:Go}) {
  const {notify,member}=useSession();
  const [items,setItems]=useState<Course[]>([]);
  const [title,setTitle]=useState('');
  const [description,setDescription]=useState('');
  const [file,setFile]=useState<File>();
  const issues:Record<string,string>={};
  checkText(issues,'title','a course title',title,180);
  checkText(issues,'description','description',description,2000,true);
  if(!file)issues.file='Choose a PDF or MP4 file.';
  else if(!/\.(pdf|mp4)$/i.test(file.name))issues.file='Choose a PDF or MP4 file.';
  else if(file.size>20*1024*1024)issues.file='Choose a file up to 20 MB.';
  const form=useValidation(issues);
  const [busy,setBusy]=useState(false);
  const [loaded,markLoaded]=useState(false);
  const [archive,setArchive]=useState(false);
  const [error,setError]=useState('');
  const [confirm,setConfirm]=useState('');
  const endpoint=(id:string)=>url+'&id='+encodeURIComponent(id);
  async function run(method:string,id='',body?:FormData){
    if(busy)return;
    setBusy(true);
    setError('');
    try {
      const response=await fetch(id?endpoint(id):url,{method,headers,body,credentials:'same-origin'});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Request failed');
      setItems(data.courses);
      setConfirm('');
      if(method==='POST'){
        notify({message:'Course uploaded'});
        go('courses');
      }else if(method!=='GET')notify({message:method==='DELETE'?'Course archived':'Course restored'});
    }catch(e){const message=e instanceof Error?e.message:'Unable to reach the server';
      if(upload)form.reject(/PDF|MP4|material/i.test(message)?'file':'',message);
      else setError(message);}
    finally{setBusy(false);if(method==='GET')markLoaded(true);}
  }
  useEffect(()=>{
    if(hosted&&Platform.OS==='web'&&!upload)void run('GET');
  },[upload]);
  function submit(){
    if(!form.check()||!file)return;
    const data=new FormData();
    data.append('title',title.trim());
    data.append('description',description.trim());
    data.append('material',file);
    void run('POST','',data);
  }
  async function download(course:Course){
    try{
      const response=await fetch(endpoint(course.id),{headers,credentials:'same-origin'});
      if(!response.ok)throw new Error();
      const a=document.createElement('a');
      a.href=URL.createObjectURL(await response.blob());
      a.download=course.title+'.'+course.kind;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch{setError('Unable to download this material. Please sign in again.');}
  }
  const shown=items.filter(item=>!!item.archived===archive);
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:16,padding:20}}>
    <Text accessibilityRole="header" style={s.title}>{upload?'Upload course':'Courses'}</Text>
    <Text style={s.muted}>{member?'Your courses are private to your account.':'This library is shared. Only upload materials you can share publicly.'}</Text>
    {!hosted||Platform.OS!=='web'?<Text selectable style={s.card}>Open https://swaanjobs.cuboidsoft.in on your browser and choose Menu → Courses to manage files.</Text>:
      upload?<>
        <Text>Course title</Text>
        <TextInput accessibilityLabel="Course title" {...form.bind('title')} style={[s.input,form.border('title')]} value={title} maxLength={100} onChangeText={setTitle}/>
        <FieldError message={form.message('title')}/>
        <Text>Description</Text>
        <TextInput accessibilityLabel="Description" multiline {...form.bind('description')} maxLength={800} style={[s.input,form.border('description'),{minHeight:96,paddingTop:12}]} value={description} onChangeText={setDescription}/>
        <FieldError message={form.message('description')}/>
        <Text>Material · PDF or MP4 · Up to 20 MB</Text>
        <input aria-label="Course material" type="file" accept=".pdf,.mp4" style={{maxWidth:'100%'}}
          ref={form.fileRef('file')} onChange={event=>{setFile(event.currentTarget.files?.[0]);form.clear('file');}}/>
        <FieldError message={form.message('file')}/>
        <Button primary label={busy?'Uploading…':'Upload course'} onPress={submit}/>
        <Button label="My courses" onPress={()=>go('courses')}/>
      </>:<>
        <Button primary label="Upload course" onPress={()=>go('upload-course')}/>
        <View style={s.row}>
          <Button label="Active" primary={!archive} onPress={()=>setArchive(false)}/>
          <Button label="Archived" primary={archive} onPress={()=>setArchive(true)}/>
        </View>
        {!loaded&&<Loading/>}
        {loaded&&!shown.length&&!error&&<Text style={s.muted}>{busy?'Loading courses…':archive?'No archived courses.':'No courses yet. Upload your first lesson.'}</Text>}
        {shown.map(item=><View style={s.card} key={item.id}>
          <Text style={s.section}>{item.title}</Text>
          {!!item.description&&<Text style={s.muted}>{item.description}</Text>}
          <Text style={s.muted}>{item.kind.toUpperCase()} · {Math.ceil(item.bytes/1024)} KB</Text>
          {archive?<Button label="Restore" onPress={()=>run('PUT',item.id)}/>:<>
            <Button primary label="Download material" onPress={()=>download(item)}/>
            {confirm===item.id?<><Text>Move this course to the archive?</Text>
              <Button label="Confirm archive" onPress={()=>run('DELETE',item.id)}/>
              <Button label="Cancel" onPress={()=>setConfirm('')}/></>:
              <Button label="Archive" onPress={()=>setConfirm(item.id)}/>}
          </>}
        </View>)}
        <Button label="My profile" onPress={()=>go('profile')}/>
      </>}
    {!!error&&<Text accessibilityRole="alert" style={{color:'#a00'}}>{error}</Text>}
  </ScrollView>;
}
