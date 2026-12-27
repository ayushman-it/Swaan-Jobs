import { Redirect } from 'expo-router';
export default function Explore() {
  return <Redirect href={{ pathname: '/', params: { screen: 'search' } }} />;
}
