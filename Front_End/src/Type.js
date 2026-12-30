import {usePalette} from './theme';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

export const ReadingScale=React.createContext(1);
export const fonts = {
  OpenSansBold: require('../assets/fonts/OpenSans-Bold.ttf'),
  OpenSansSemi: require('../assets/fonts/OpenSans-Semibold.ttf'),
  Poppins: require('../assets/fonts/Poppins-Regular.ttf'),
  PoppinsMedium: require('../assets/fonts/Poppins-Medium.ttf'),
  PoppinsSemi: require('../assets/fonts/Poppins-SemiBold.ttf')
};
export function Type({ title, style, ...props }) {
  const scale=React.useContext(ReadingScale);
  const flat=StyleSheet.flatten(style);
  const larger=scale>1 && flat?.fontSize?{fontSize:flat.fontSize*scale,...(flat.lineHeight?{lineHeight:flat.lineHeight*scale}:{})}:null;
  const weight = Number(flat?.fontWeight) || 400;
  const heading = title || props.accessibilityRole === 'header';
  const family = heading ? (weight >= 700 ? 'OpenSansBold' : 'OpenSansSemi') :
    (weight >= 600 ? 'PoppinsSemi' : weight >= 500 ? 'PoppinsMedium' : 'Poppins');
  return <Text {...props} style={[{color:usePalette().ink},style,larger,{fontFamily:family,fontWeight:'normal'}]} />;
}
