import { Stack } from 'expo-router';
import { SessionProvider } from '@/swaan/session';

export default function Layout() {
  return <SessionProvider><Stack screenOptions={{ headerShown: false, animation: 'none' }} /></SessionProvider>;
}
