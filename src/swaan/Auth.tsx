import {useEffect,useRef,useState} from 'react';
import {Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {requestCode,resetPassword,useSession} from './session';
import {FieldError,fieldErrors,useValidation} from './validation';
import {Button,s,type Go} from './ui';
import type {Form} from './model';

type GoogleAPI={accounts:{oauth2:{initCodeClient:(options:{
  client_id:string;scope:string;ux_mode:'popup';callback:(result:{code?:string})=>void;
  error_callback:()=>void;
})=>{requestCode:()=>void}}}};
function identity(){return (window as Window&{google?:GoogleAPI}).google;}

export function Auth({base,go,listing,returnTo}:{base:string;go:Go;listing?:string;returnTo?:string}){
  const {login,loginWithCode,notify,otp,googleClient}=useSession();
  const signup=base==='sign-up',forgot=base==='forgot-password';
  const [draft,change]=useState<Form>({});
  const [busy,wait]=useState(false);
  const [sent,setSent]=useState(false);
  const [seconds,count]=useState(0);
  const [reveal,show]=useState(false);
  const [useOtpLogin,setUseOtpLogin]=useState(true);
  const [prevBase,setPrevBase]=useState(base);
  const [googleReady,ready]=useState(false);
  const locked=useRef(false);
  if(prevBase!==base){
    setPrevBase(base);
    setSent(false);
    count(0);
  }
  const web=Platform.OS==='web';
  const codeLogin=!signup&&!forgot&&otp&&useOtpLogin;
  const email=draft['Email address']||'';
  const fields=forgot?['Email address',...(sent?['Verification code','Password','Confirm password']:[])]:
    codeLogin?['Email address',...(sent?['Verification code']:[])]:
    [...(signup?['Full name']:[]),'Email address','Password',...(sent?['Verification code']:[])];
  const issues=fieldErrors(fields,draft,forgot?'new-password':base);
  if(sent&&!/^[0-9]{6}$/.test(draft['Verification code']||''))issues['Verification code']='Enter the six-digit code.';
  const form=useValidation(issues);
  useEffect(()=>{
    if(!seconds)return;
    const id=setTimeout(()=>count(v=>Math.max(0,v-1)),1000);
    return ()=>clearTimeout(id);
  },[seconds]);
  useEffect(()=>{
    if(!web||forgot||!googleClient)return;
    const loaded=()=>ready(!!identity());
    if(identity()){loaded();return;}
    const src='https://accounts.google.com/gsi/client';
    const existing=document.querySelector('script[src="'+src+'"]');
    const script=existing||document.createElement('script');
    script.addEventListener('load',loaded);
    if(!existing){script.setAttribute('src',src);document.head.appendChild(script);}
    return ()=>script.removeEventListener('load',loaded);
  },[googleClient,forgot,web]);
  function finish(){
    change({});
    router.replace({pathname:'/',params:{screen:returnTo||(listing?'job':'home'),...(listing?{listing}:{})}});
  }
  async function submit(resend=false,googleCode?:string){
    if(locked.current||(!googleCode&&!resend&&!form.check()))return;
    locked.current=true;wait(true);
    try{
      if(googleCode){
        await login('','',undefined,googleCode,true);finish();return;
      }
      if((signup||forgot||codeLogin)&&otp&&(!sent||resend)){
        await requestCode(email,codeLogin?'login':signup?'signup':'reset');
        change(old=>({...old,'Verification code':''}));
        form.reset();setSent(true);count(60);
        notify({message:'Check your email for a verification code.'});return;
      }
      if(codeLogin){
        if(!sent)return;
        await loginWithCode(email,draft['Verification code']);
        notify({message:'Signed in'});finish();return;
      }
      if(forgot){
        if(!otp||!sent)return;
        await resetPassword(email,draft['Verification code'],draft.Password);
        change({});notify({message:'Password changed. Sign in again.'});go('sign-in');return;
      }
      await login(email,draft.Password,signup?draft['Full name']:undefined,sent?draft['Verification code']:undefined);
      notify({message:signup?'Account created':'Signed in'});finish();
    }catch(e){
      const message=e instanceof Error?e.message:'Please try again.';
      form.reject(/expired code|invalid code/i.test(message)?'Verification code':/incorrect email or password/i.test(message)?'Password':/email/i.test(message)?'Email address':'',message);
    }finally{locked.current=false;wait(false);}
  }
  function google(){
    if(!googleReady||busy)return;
    const failed=()=>notify({message:'Google sign-in did not finish. Try again.'});
    try{identity()?.accounts.oauth2.initCodeClient({client_id:googleClient,scope:'openid email profile',ux_mode:'popup',
      callback:r=>{if(r.code)void submit(false,r.code);else failed();},error_callback:failed}).requestCode();}
    catch{failed();}
  }
  const action=forgot?sent?'Reset password':'Send code':codeLogin?sent?'Verify & sign in':'Send verification code':signup?otp?sent?'Verify & create account':'Send verification code':'Create account':'Sign in';
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:16,paddingBottom:64}}>
    <View style={{gap:6}}>
      <Text accessibilityRole="header" style={s.title}>{sent?'Verify your email':forgot?'Forgot password?':signup?'Create your account':'Welcome back'}</Text>
      <Text style={s.muted}>{sent?'Enter the six-digit code within 10 minutes.':forgot?otp?'Enter the email address you used to sign up.':'Email recovery is not available yet.':codeLogin?'We will send a 6-digit code to your email.':signup?'Join Swaan Jobs for free.':'Sign in to find work or hire talent.'}</Text>
    </View>
    {(!forgot||otp)&&fields.map((key,i)=>{
      const pass=/password/i.test(key),code=key==='Verification code',mail=key==='Email address';
      return <View key={key} style={{gap:6}}>
        <Text style={{fontSize:13,fontWeight:'700'}}>{forgot&&key==='Password'?'New password':key}</Text>
        <TextInput {...form.bind(key)} accessibilityLabel={key} style={[s.input,form.border(key)]}
          value={draft[key]||''} onChangeText={v=>change({...draft,[key]:v})}
          editable={!busy&&!(sent&&(mail||key==='Full name'))}
          placeholder={mail?'you@example.com':code?'6-digit code':'Enter '+key.toLowerCase()} placeholderTextColor="#666"
          keyboardType={mail?'email-address':code?'number-pad':'default'} maxLength={code?6:undefined}
          autoCapitalize={key==='Full name'?'words':'none'} autoCorrect={false}
          autoComplete={code?'one-time-code':mail?'email':pass?signup||forgot?'new-password':'current-password':'name'}
          secureTextEntry={pass&&!reveal} onSubmitEditing={()=>{if(i===fields.length-1)void submit();}}/>
        <FieldError message={form.message(key)}/>
        {key==='Password'&&<Pressable accessibilityRole="button" onPress={()=>show(!reveal)} style={{alignSelf:'flex-end',paddingVertical:6}}>
          <Text style={s.link}>{reveal?'Hide password':'Show password'}</Text>
        </Pressable>}
      </View>;
    })}
    {sent&&<View style={[s.row,{justifyContent:'space-between'}]}>
      <Text accessibilityRole="button" onPress={()=>{if(!busy){setSent(false);form.reset();}}} style={s.link}>Change email</Text>
      <Text accessibilityRole="button" disabled={busy||seconds>0} onPress={()=>void submit(true)} style={seconds?s.muted:s.link}>{seconds?'Resend in '+seconds+'s':'Resend code'}</Text>
    </View>}
    {(!forgot||otp)&&<Button primary label={busy?'Please wait…':action} onPress={()=>void submit()}/>}
    {!forgot&&!signup&&otp&&<Text accessibilityRole="button" style={[s.link,{alignSelf:'center',paddingVertical:5}]} onPress={()=>{if(!busy){form.reset();setSent(false);count(0);setUseOtpLogin(v=>!v);}}}>{codeLogin?'Sign in with password instead':'Sign in with email code'}</Text>}
    {!forgot&&!signup&&!codeLogin&&<Text accessibilityRole="button" style={[s.link,{alignSelf:'center',paddingVertical:5}]} onPress={()=>go('forgot-password')}>Forgot password?</Text>}
    {!forgot&&!sent&&web&&<Pressable accessibilityRole="button" accessibilityState={{disabled:!googleReady}} disabled={!googleReady||busy}
      onPress={google} style={[s.button,{opacity:googleReady?1:.65}]}>
      <Text style={{fontWeight:'600'}}>Continue with Google{!googleReady?' · Unavailable':''}</Text>
    </Pressable>}
    <Button label={forgot?'Back to sign in':signup?'Already have an account? Sign in':'Create an account'} onPress={()=>go(forgot||signup?'sign-in':'sign-up')}/>
  </ScrollView>;
}
