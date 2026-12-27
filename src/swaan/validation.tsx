import {useRef,useState,type ComponentRef} from 'react';
import {Text,TextInput} from 'react-native';
import {useSession} from './session';
import {validate,type Form} from './model';

// PHP limits stored strings by UTF-8 byte length.
export function tooLong(value:string,max:number){
  let size=0;
  for(const ch of value){
    const n=ch.codePointAt(0)!;
    size+=n<128?1:n<2048?2:n<65536?3:4;
    if(size>max)return true;
  }
  return false;
}
export function fieldErrors(fields:string[],draft:Form,base:string){
  const issues:Form={};
  for(const field of fields){
    const raw=draft[field]||'';
    let issue=validate([field],draft);
    if(field==='Password'&&raw.trim()){
      if(['sign-up','new-password'].includes(base)&&raw.length<10)issue='Use at least 10 characters.';
      if(tooLong(raw,72))issue='Use a shorter password (72 bytes maximum).';
    }
    if(field==='Full name'&&tooLong(raw.trim(),100))issue='Use a shorter full name.';
    if(field==='Amount'&&base==='withdrawal-request'&&Number(raw)>2400)issue='Amount exceeds your available balance.';
    if(issue)issues[field]=issue;
  }
  return issues;
}
export function checkText(issues:Form,key:string,label:string,value:string|undefined,max:number,optional=false){
  const text=value?.trim()||'';
  if(!text&&!optional)issues[key]='Enter '+label.toLowerCase()+'.';
  else if(tooLong(text,max))issues[key]='Shorten this field to fit the '+max+' byte limit.';
}
export function useValidation(issues:Form,initial=false){
  const {notify}=useSession();
  const [submitted,show]=useState(initial);
  const [visited,touch]=useState<Record<string,boolean>>({});
  const [server,setServer]=useState<Form>({});
  const refs=useRef<Record<string,{focus:()=>void}|null>>({});
  const message=(key:string)=>server[key]||((submitted||visited[key])?issues[key]:'');
  function clear(key:string){
    if(server[key]||(key==='Email address'&&server.Password))setServer({});
  }
  function bind(key:string){
    return {
      ref:(node:ComponentRef<typeof TextInput>|null)=>{refs.current[key]=node;},
      onBlur:()=>touch(prev=>({...prev,[key]:true})),
      onChange:()=>clear(key),
      'aria-invalid':!!message(key),
    };
  }
  function check(fields?:readonly string[]){
    show(true);
    setServer({});
    const keys=Object.keys(issues).filter(key=>!fields||fields.includes(key));
    if(!keys.length)return true;
    notify({message:keys.length===1?issues[keys[0]]:'Check the '+keys.length+' highlighted fields.'});
    refs.current[keys[0]]?.focus();
    return false;
  }
  return {bind,check,message,clear,
    fileRef:(key:string)=>(node:HTMLInputElement|null)=>{refs.current[key]=node;},
    border:(key:string)=>message(key)?{borderColor:'#b42318'}:undefined,
    reset:()=>{show(false);touch({});setServer({});},
    reject:(key:string,error:string)=>{if(key)setServer({[key]:error});notify({message:error});},
  };
}
export function FieldError({message}:{message?:string}){
  return message?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{color:'#b42318',fontSize:13,lineHeight:18,fontWeight:'500'}}>{message}</Text>:null;
}
