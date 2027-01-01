import {Platform,useWindowDimensions} from 'react-native';
import {useSyncExternalStore} from 'react';
import {DesktopPortal} from '@/swaan/DesktopPortal';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '@/swaan/Screen';
import { screens } from '@/swaan/model';
import { hosted, useSession } from '@/swaan/session';
import { PublicContent } from '@/swaan/PublicContent';
import Times from './times';
import { Loading } from '@/swaan/Motion';

const subscribe=()=>()=>{};
export default function Index() {
  const { screen = 'splash', listing, returnTo } = useLocalSearchParams<{ screen?: string; listing?: string;returnTo?:string }>();
  const {signedIn,loading}=useSession();
  const {width}=useWindowDimensions();
  const hydrated=useSyncExternalStore(subscribe,()=>true,()=>false);
  if(screen==='times')return <Times/>;
  let id = Object.hasOwn(screens, screen) ? screen : 'home';
  if(['withdraw-application','withdrawn'].includes(screens[id].base))id='applications';
  const allowed=['applications','application-details','job','chat','candidate-public','company-public','expert-public','desktop-job','desktop-chat','times'];
  const pending=listing&&allowed.includes(id)?id:returnTo&&allowed.includes(returnTo)?returnTo:undefined;
  if(hosted&&Platform.OS==='web'&&hydrated&&width>=900&&['splash','welcome','home','search','desktop-home','desktop-search','explore-all-jobs'].includes(id))return <DesktopPortal key={id+listing} initialSearch={['search','desktop-search','explore-all-jobs'].includes(id)} companyMode={listing==='companies'}/>;
  if(hosted && id!=='splash'){
    if(loading)return <Loading/>;
    if(/^(admin-|coupon-management|create-edit-coupon|coupon-details)/.test(id)||['mobile-directory','desktop-directory'].includes(id))id='home';
    if(!signedIn && listing && ['job','candidate-public','company-public','expert-public'].includes(id))return <PublicContent key={id+listing} screen={id} listing={listing}/>;
    if(!signedIn && !['welcome','sign-up','desktop-sign-up','forgot-password','desktop-forgot-password'].includes(id))id='sign-in';
    if(signedIn && ['forgot-password','desktop-forgot-password','welcome','sign-in','desktop-sign-in','sign-up','desktop-sign-up'].includes(id))id=pending&&pending!=='times'?pending:'home';
  }
  return <Screen key={id+listing} id={id} listing={listing} returnTo={pending} />;
}
