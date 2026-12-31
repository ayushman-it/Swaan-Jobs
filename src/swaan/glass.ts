import {Platform,type ViewStyle} from 'react-native';
// Web uses actual backdrop blur; native retains a readable frosted surface.
export const glassWeb=(blur=20):ViewStyle=>Platform.OS==='web'?({backdropFilter:'blur('+blur+'px) saturate(150%)',WebkitBackdropFilter:'blur('+blur+'px) saturate(150%)',boxShadow:'inset 0 1px 1px rgba(255,255,255,.95), 0 5px 18px rgba(21,21,21,.10)'} as ViewStyle):{};
export const glassSurface:ViewStyle={backgroundColor:'rgba(255,255,255,.78)',borderWidth:1,borderColor:'rgba(21,21,21,.09)',...glassWeb()};
