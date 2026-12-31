import {Redirect} from 'expo-router';

// Retired marketplace entry point: old bookmarks return to Jobs Home.
export default function Property(){return <Redirect href={{pathname:'/',params:{screen:'home'}}}/>;}
