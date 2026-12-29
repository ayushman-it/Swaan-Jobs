import { Stack } from 'expo-router';
import { SessionProvider } from '@/swaan/session';

import {AssistantWidget} from '@/swaan/AssistantWidget';

export default function Layout() {
  return <SessionProvider><Stack screenOptions={{ headerShown: false, animation: 'none' }} /><AssistantWidget/></SessionProvider>;
}
