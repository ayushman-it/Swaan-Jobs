import {useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {requestCode,resetPassword,useSession} from './session';
import {FieldError,fieldErrors,useValidation} from './validation';
import {Panel} from './Motion';
import {Button,s,type Go} from './ui';
import type {Form} from './model';

export function Auth({base,go,listing,returnTo}:{base:string;go:Go;listing?:string;returnTo?:string}){
  const {login,loginWithCode,notify,otp}=useSession();
  const signup=base==='sign-up',forgot=base==='forgot-password';
  const [draft,change]=useState<Form>({});
  const [busy,wait]=useState(false);
  const [sent,setSent]=useState(false);
  const [seconds,count]=useState(0);
  const [reveal,show]=useState(false);
  const [useOtpLogin,setUseOtpLogin]=useState(true);
  const [prevBase,setPrevBase]=useState(base);
  const locked=useRef(false);
  if(prevBase!==base){
    setPrevBase(base);
    setSent(false);
    count(0);
  }
  const codeLogin=!signup&&!forgot&&otp&&useOtpLogin;
  const email=draft['Email address']||'';
  const stepFields=forgot
    ?['Email address']
    :codeLogin
      ?['Email address']
      :[...(signup?['Full name']:[]),'Email address','Password'];
  const modalFields=forgot
    ?['Verification code','Password','Confirm password']
    :['Verification code'];
  const fields=sent?[...stepFields,...modalFields]:stepFields;
  const issues=fieldErrors(fields,draft,forgot?'new-password':base);
  if(sent&&!/^[0-9]{6}$/.test(draft['Verification code']||''))issues['Verification code']='Enter the six-digit code.';
  const form=useValidation(issues);
  useEffect(()=>{
    if(!seconds)return;
    const id=setTimeout(()=>count(v=>Math.max(0,v-1)),1000);
    return ()=>clearTimeout(id);
  },[seconds]);
  function finish(){
    change({});
    setSent(false);
    router.replace({pathname:'/',params:{screen:returnTo||(listing?'job':'home'),...(listing?{listing}:{})}});
  }
  async function submit(resend=false){
    if(locked.current)return;
    if(!resend&&!sent&&!form.check(stepFields))return;
    if(!resend&&sent&&!form.check(modalFields))return;
    if((signup||forgot)&&!otp){
      notify({message:'Email verification is not active yet. Please try again later.'});
      return;
    }
    locked.current=true;wait(true);
    try{
      if((signup||forgot||codeLogin)&&otp&&(!sent||resend)){
        await requestCode(email,codeLogin?'login':signup?'signup':'reset');
        change(old=>({...old,'Verification code':''}));
        form.reset();setSent(true);count(60);
        notify({message:'Check your email for a 6-digit verification code.'});return;
      }
      if(codeLogin){
        if(!sent)return;
        await loginWithCode(email,draft['Verification code']);
        notify({message:'Signed in'});finish();return;
      }
      if(forgot){
        if(!otp||!sent)return;
        await resetPassword(email,draft['Verification code'],draft.Password);
        change({});setSent(false);notify({message:'Password changed. Sign in again.'});go('sign-in');return;
      }
      await login(email,draft.Password,signup?draft['Full name']:undefined,sent?draft['Verification code']:undefined);
      notify({message:signup?'Account created':'Signed in'});finish();
    }catch(e){
      const message=e instanceof Error?e.message:'Please try again.';
      form.reject(/expired code|invalid code|six-digit/i.test(message)?'Verification code':/incorrect email or password/i.test(message)?'Password':/email/i.test(message)?'Email address':'',message);
    }finally{locked.current=false;wait(false);}
  }
  const closeModal=()=>{if(!busy){setSent(false);form.reset();}};
  const action=forgot?'Send code':codeLogin?'Send verification code':signup?'Send verification code':'Sign in';
  const modalAction=forgot?'Reset password':codeLogin?'Verify & sign in':'Verify & create account';
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:16,paddingBottom:64}}>
    <View style={{gap:6}}>
      <Text accessibilityRole="header" style={s.title}>{forgot?'Forgot password?':signup?'Create your account':'Welcome back'}</Text>
      <Text style={s.muted}>{forgot?(otp?'Enter the email address you used to sign up.':'Email recovery is not available yet.'):codeLogin?'We will send a 6-digit code to your email.':signup?'Join Swaan Jobs for free. Verify your email with a 6-digit code.':'Sign in to find work or hire talent.'}</Text>
    </View>
    {(signup||forgot)&&!otp&&<View style={[s.card,{backgroundColor:'#F5F6F1',borderColor:'#E4E6DF'}]}>
      <Text accessibilityRole="alert" style={{fontSize:13,lineHeight:19,color:'#151515'}}>Email OTP verification is temporarily unavailable. Please try again shortly.</Text>
    </View>}
    {(!forgot||otp)&&stepFields.map((key,i)=>{
      const pass=/password/i.test(key),mail=key==='Email address';
      return <View key={key} style={{gap:6}}>
        <Text style={{fontSize:13,fontWeight:'700'}}>{key}</Text>
        <TextInput {...form.bind(key)} accessibilityLabel={key} style={[s.input,form.border(key)]}
          value={draft[key]||''} onChangeText={v=>change({...draft,[key]:v})}
          editable={!busy}
          placeholder={mail?'you@example.com':'Enter '+key.toLowerCase()} placeholderTextColor="#666"
          keyboardType={mail?'email-address':'default'}
          autoCapitalize={key==='Full name'?'words':'none'} autoCorrect={false}
          autoComplete={mail?'email':pass?(signup?'new-password':'current-password'):'name'}
          secureTextEntry={pass&&!reveal} onSubmitEditing={()=>{if(i===stepFields.length-1)void submit();}}/>
        <FieldError message={form.message(key)}/>
        {key==='Password'&&<Pressable accessibilityRole="button" onPress={()=>show(!reveal)} style={{alignSelf:'flex-end',paddingVertical:6}}>
          <Text style={s.link}>{reveal?'Hide password':'Show password'}</Text>
        </Pressable>}
      </View>;
    })}
    {(!forgot||otp)&&<Button primary label={busy?'Please wait…':action} onPress={()=>void submit()}/>}
    {!forgot&&!signup&&otp&&<Text accessibilityRole="button" style={[s.link,{alignSelf:'center',paddingVertical:5}]} onPress={()=>{if(!busy){form.reset();setSent(false);count(0);setUseOtpLogin(v=>!v);}}}>{codeLogin?'Sign in with password instead':'Sign in with email code'}</Text>}
    {!forgot&&!signup&&!codeLogin&&<Text accessibilityRole="button" style={[s.link,{alignSelf:'center',paddingVertical:5}]} onPress={()=>go('forgot-password')}>Forgot password?</Text>}
    <Button label={forgot?'Back to sign in':signup?'Already have an account? Sign in':'Create an account'} onPress={()=>go(forgot||signup?'sign-in':'sign-up')}/>

    <Panel open={sent} close={closeModal}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
        <View style={[s.row,{justifyContent:'space-between'}]}>
          <Text accessibilityRole="header" style={s.title}>Verify your email</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close verification modal" onPress={closeModal}
            style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}>
            <Text style={{fontSize:24,color:'#151515'}}>×</Text>
          </Pressable>
        </View>
        <Text style={s.muted}>We sent a 6-digit verification code to <Text style={{fontWeight:'700',color:'#151515'}}>{email}</Text>. Enter it within 10 minutes.</Text>
        {modalFields.map((key,i)=>{
          const pass=/password/i.test(key),code=key==='Verification code';
          return <View key={key} style={{gap:6}}>
            <Text style={{fontSize:13,fontWeight:'700'}}>{forgot&&key==='Password'?'New password':key}</Text>
            <TextInput {...form.bind(key)} accessibilityLabel={key}
              style={[s.input,form.border(key),code&&{fontSize:22,fontWeight:'700',letterSpacing:8,textAlign:'center',paddingVertical:12}]}
              value={draft[key]||''} onChangeText={v=>change({...draft,[key]:code?v.replace(/\D/g,'').slice(0,6):v})}
              editable={!busy}
              placeholder={code?'000000':'Enter '+key.toLowerCase()} placeholderTextColor="#888"
              keyboardType={code?'number-pad':'default'} maxLength={code?6:undefined}
              autoCapitalize="none" autoCorrect={false}
              autoComplete={code?'one-time-code':'new-password'}
              secureTextEntry={pass&&!reveal}
              onSubmitEditing={()=>{if(i===modalFields.length-1)void submit();}}/>
            <FieldError message={form.message(key)}/>
            {forgot&&key==='Password'&&<Pressable accessibilityRole="button" onPress={()=>show(!reveal)} style={{alignSelf:'flex-end',paddingVertical:4}}>
              <Text style={s.link}>{reveal?'Hide password':'Show password'}</Text>
            </Pressable>}
          </View>;
        })}
        <Button primary label={busy?'Verifying…':modalAction} onPress={()=>void submit()}/>
        <View style={[s.row,{justifyContent:'space-between'}]}>
          <Text accessibilityRole="button" onPress={closeModal} style={s.link}>Change email</Text>
          <Text accessibilityRole="button" disabled={busy||seconds>0} onPress={()=>void submit(true)} style={seconds?s.muted:s.link}>
            {seconds?'Resend in '+seconds+'s':'Resend code'}
          </Text>
        </View>
      </ScrollView>
    </Panel>
  </ScrollView>;
}
