import {useEffect,useRef,useState} from 'react';
import {Linking,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {router} from 'expo-router';
import {requestCode,resetPassword,useSession} from './session';
import {FieldError,fieldErrors,useValidation} from './validation';
import {Panel} from './Motion';
import {Image} from 'expo-image';
import {Button,s,type Go} from './ui';
import type {Form} from './model';

const authIcons={user:'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',mail:'M3 5h18v14H3z M3 6l9 7 9-7',lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',eyeOff:'M3 3l18 18 M10 5c7-1 12 7 12 7a20 20 0 0 1-4 5 M6 6a20 20 0 0 0-4 6s4 7 10 7c2 0 3-.4 4-1',shield:'M12 2l8 3v6c0 5-3 8-8 11-5-3-8-6-8-11V5z M8 12l3 3 5-6',arrow:'M5 12h14 M13 6l6 6-6 6',close:'M6 6l12 12 M18 6L6 18'} as const;
function AuthIcon({name,size=20}:{name:keyof typeof authIcons;size?:number}){return <Image source={{uri:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+authIcons[name]+'"/></svg>')}} style={{width:size,height:size}} contentFit="contain"/>;}
export function Auth({base,go,listing,returnTo}:{base:string;go:Go;listing?:string;returnTo?:string}){
  const {login,loginWithCode,notify,otp}=useSession();
  const signup=base==='sign-up',forgot=base==='forgot-password';
  const [draft,change]=useState<Form>({});
  const [busy,wait]=useState(false);
  const [sent,setSent]=useState(false);
  const [spamNotice,setSpamNotice]=useState(false);
  const [seconds,count]=useState(0);
  const [reveal,show]=useState(false);
  const [useOtpLogin,setUseOtpLogin]=useState(true);
  const [prevBase,setPrevBase]=useState(base);
  const locked=useRef(false);
  if(prevBase!==base){
    setPrevBase(base);
    setSent(false);
    setSpamNotice(false);
    count(0);
    change(old=>({...old,'Verification code':''}));
  }
  const codeLogin=!signup&&!forgot&&otp&&useOtpLogin;
  const email=(draft['Email address']||'').trim().toLowerCase();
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
    if(returnTo==='times'){router.replace({pathname:'/times',params:{post:listing||''}});return;}
    router.replace({pathname:'/',params:{screen:returnTo||(listing?'job':'home'),...(listing?{listing}:{})}});
  }
  async function submit(resend=false){
    if(locked.current||spamNotice)return;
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
        form.reset();setSpamNotice(true);setSent(true);count(60);
        return;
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
      const message=e instanceof Error&&e.name==='AbortError'?'Email request timed out. If a code arrives, wait a minute before requesting another.':e instanceof Error?e.message:'Please try again.';
      form.reject(/expired code|invalid code|six-digit|code is incorrect|code has expired|code attempts|verification session/i.test(message)?'Verification code':/incorrect email or password/i.test(message)?'Password':/email/i.test(message)?'Email address':'',message);
    }finally{locked.current=false;wait(false);}
  }
  const closeModal=()=>{if(!busy){if(spamNotice){setSpamNotice(false);return;}setSent(false);setSpamNotice(false);change(old=>({...old,'Verification code':''}));form.reset();}};
  const action=forgot?'Send code':codeLogin?'Send verification code':signup?'Send verification code':'Sign in';
  const modalAction=forgot?'Reset password':codeLogin?'Verify & sign in':'Verify & create account';
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:12,paddingBottom:48,width:"100%",maxWidth:480,alignSelf:"center"}}>
    <View style={{gap:8,paddingTop:8,paddingBottom:4}}>
      <View style={{width:44,height:44,backgroundColor:'#EAF4C5',alignItems:'center',justifyContent:'center'}}><AuthIcon name={signup?'user':forgot?'lock':codeLogin?'mail':'shield'} size={25}/></View>
      <Text accessibilityRole="header" style={s.title}>{forgot?'Forgot password?':signup?'Create your account':'Welcome back'}</Text>
      <Text style={s.muted}>{forgot?(otp?'Enter the email address you used to sign up.':'Email recovery is not available yet.'):codeLogin?'Sign in securely using a code sent to your email.':signup?'Find work, hire talent and connect with local professionals. Free to join.':'Sign in to find work or hire talent.'}</Text>
    </View>
    {(signup||forgot)&&!otp&&<View style={[s.card,{backgroundColor:'#F5F6F1',borderColor:'#E4E6DF'}]}>
      <Text accessibilityRole="alert" style={{fontSize:13,lineHeight:19,color:'#151515'}}>Email OTP verification is temporarily unavailable. Please try again shortly.</Text>
    </View>}
    {!forgot&&!signup&&otp&&<View accessibilityRole="tablist" style={{flexDirection:'row',borderWidth:1,borderColor:'#E4E6DF',backgroundColor:'white',padding:3,gap:3}}>{[false,true].map(mode=><Pressable key={String(mode)} accessibilityRole="tab" accessibilityState={{selected:useOtpLogin===mode}} disabled={busy} onPress={()=>{form.reset();setSent(false);setSpamNotice(false);count(0);setUseOtpLogin(mode);}} style={{flex:1,minHeight:38,borderRadius:10,backgroundColor:useOtpLogin===mode?'#D5F542':'white',flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center'}}><AuthIcon name={mode?'mail':'lock'} size={16}/><Text style={{fontSize:13,fontWeight:'700'}}>{mode?'Email code':'Password'}</Text></Pressable>)}</View>}
    <View style={[s.card,{padding:14,gap:14,borderWidth:1,borderColor:'#E4E6DF'}]}>
    {(!forgot||otp)&&stepFields.map((key,i)=>{
      const pass=/password/i.test(key),mail=key==='Email address';
      return <View key={key} style={{gap:5}}>
        <Text style={{fontSize:13,fontWeight:'700'}}>{key}</Text>
        <View style={[s.input,form.border(key),{flexDirection:'row',alignItems:'center',paddingHorizontal:10,paddingVertical:0,gap:8,backgroundColor:'white'}]}>
          <AuthIcon name={pass?'lock':mail?'mail':'user'} size={18}/>
          <TextInput {...form.bind(key)} accessibilityLabel={key} style={{flex:1,minWidth:0,minHeight:44,paddingVertical:8,fontSize:15,color:'#151515'}}
            value={draft[key]||''} onChangeText={v=>change({...draft,[key]:v})} editable={!busy}
            placeholder={mail?'you@example.com':'Enter '+key.toLowerCase()} placeholderTextColor="#777"
            keyboardType={mail?'email-address':'default'} autoCapitalize={key==='Full name'?'words':'none'} autoCorrect={false}
            autoComplete={mail?'email':pass?(signup?'new-password':'current-password'):'name'} secureTextEntry={pass&&!reveal}
            onSubmitEditing={()=>{if(i===stepFields.length-1)void submit();}}/>
          {pass&&<Pressable accessibilityRole="button" accessibilityLabel={reveal?'Hide password':'Show password'} onPress={()=>show(!reveal)} style={{width:38,height:44,alignItems:'center',justifyContent:'center'}}><AuthIcon name={reveal?'eyeOff':'eye'} size={19}/></Pressable>}
        </View>
        <FieldError message={form.message(key)}/>
        {signup&&pass&&<Text style={{fontSize:11,color:'#666'}}>Use at least 10 characters.</Text>}
      </View>;
    })}
    {!forgot&&!signup&&!codeLogin&&<Pressable accessibilityRole="button" onPress={()=>go('forgot-password')} style={{alignSelf:'flex-end',paddingVertical:5}}><Text style={s.link}>Forgot password?</Text></Pressable>}
    {(!forgot||otp)&&<Button primary label={busy?'Please wait…':action} onPress={()=>void submit()}/>}
    {(signup||forgot||codeLogin)&&otp&&<View style={{flexDirection:'row',alignItems:'center',gap:6}}><AuthIcon name="shield" size={15}/><Text style={{flex:1,fontSize:11,color:'#666'}}>Secure email verification · 6-digit code</Text></View>}
    </View>
    <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{flex:1,height:1,backgroundColor:'#DDD'}}/><Text style={{fontSize:12,color:'#666'}}>{signup?'Already registered?':forgot?'Remember your password?':'New to Swaan Jobs?'}</Text><View style={{flex:1,height:1,backgroundColor:'#DDD'}}/></View>
    <Button label={forgot?'Back to sign in':signup?'Sign in':'Create an account'} onPress={()=>go(forgot||signup?'sign-in':'sign-up')}/>
    <Text style={{fontSize:12,color:'#555',textAlign:'center',lineHeight:19}}>Learn how Swaan Jobs handles your information. <Text accessibilityRole="link" style={s.link} onPress={()=>void Linking.openURL('https://swaanjobs.cuboidsoft.in/website/privacy/').catch(()=>notify({message:'Could not open Privacy Policy'}))}>Privacy Policy</Text></Text>
    <Panel open={sent} close={closeModal}>
      {spamNotice?<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
        <View style={{width:52,height:52,backgroundColor:"#D5F542",alignItems:"center",justifyContent:"center"}}><AuthIcon name="mail" size={28}/></View>
        <Text accessibilityRole="header" style={{fontSize:23,fontWeight:"700",lineHeight:32,color:"#151515"}}>OTP के लिए अपना ईमेल देखें</Text>
        <Text style={{fontSize:15,lineHeight:24,color:"#404435"}}>अगर आपने सही ईमेल पता डाला है, तो उस पर 6 अंकों का OTP भेजने का अनुरोध किया गया है।</Text>
        <Text selectable style={{fontSize:14,fontWeight:"700",color:"#151515"}}>{email}</Text>
        <View style={{backgroundColor:"#F0F5DE",borderLeftWidth:4,borderLeftColor:"#A7C21D",padding:14,gap:8}}>
          <Text style={{fontSize:18,lineHeight:27,fontWeight:"700",color:"#151515"}}>Inbox में OTP नहीं मिला?</Text>
          <Text style={{fontSize:16,lineHeight:26,color:"#151515"}}>अपने Gmail या ईमेल ऐप का Spam (स्पैम) या Junk फोल्डर ज़रूर चेक करें।</Text>
          <Text style={{fontSize:14,lineHeight:23,color:"#404435"}}>अगर Swaan Jobs का ईमेल वहाँ मिले, तो उसे Not spam (स्पैम नहीं है) चुनें।</Text>
        </View>
        <Text style={{fontSize:13,lineHeight:21,color:"#555"}}>सबसे नया OTP इस्तेमाल करें। OTP 10 मिनट तक मान्य है। इसे किसी के साथ साझा न करें।</Text>
        <Button primary label="ठीक है, OTP दर्ज करें" onPress={()=>setSpamNotice(false)}/>
      </ScrollView>:<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,gap:14}}>
        <View style={[s.row,{justifyContent:'space-between'}]}>
          <View style={{flex:1,flexDirection:"row",alignItems:"center",gap:8}}><AuthIcon name="shield" size={24}/><Text accessibilityRole="header" style={s.title}>Verify your email</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close verification modal" onPress={closeModal}
            style={{width:40,height:40,alignItems:'center',justifyContent:'center'}}>
            <AuthIcon name="close"/>
          </Pressable>
        </View>
        <Text style={s.muted}>We sent a 6-digit verification code to <Text style={{fontWeight:'700',color:'#151515'}}>{email}</Text>. Enter the latest code within 10 minutes. Resending replaces the previous code. Keep this app or browser open.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="OTP नहीं मिला? Spam या Junk चेक करें" onPress={()=>setSpamNotice(true)} style={{flexDirection:"row",alignItems:"flex-start",gap:8,backgroundColor:"#F0F5DE",padding:12,minHeight:44}}><AuthIcon name="mail" size={20}/><View style={{flex:1,gap:3}}><Text style={{fontSize:14,lineHeight:22,fontWeight:"700",color:"#151515"}}>OTP नहीं मिला? Spam / Junk चेक करें।</Text><Text style={{fontSize:12,lineHeight:19,color:"#404435"}}>पूरी जानकारी के लिए यहाँ टैप करें।</Text></View></Pressable>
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
      </ScrollView>}
    </Panel>
  </ScrollView>;
}
