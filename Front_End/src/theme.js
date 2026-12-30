export const color = {
  navy: '#111641', indigo: '#303866', periwinkle: '#C7CAE0',
  paper: '#FFFFFF', white: '#FFFFFF', ink: '#16182E', muted: '#585B6D',
  border: '#E5E5EB', light: '#F2F2F6', teal: '#226050', mint: '#E8F3ED'
};

import React from 'react';
import {Platform} from 'react-native';
import * as Haptics from 'expo-haptics';

const night={...color,navy:'#DBDFFF',ink:'#F7F8FF',muted:'#BDC2D5',paper:'#101322',
  light:'#20263A',border:'#434B60',teal:'#6CE0BB',mint:'#164138'};
export const Theme=React.createContext(color);
export const usePalette=()=>React.useContext(Theme);
export function palette(dark,contrast,reduced){
  const normal=dark?night:color;
  const paper=dark?'#000000':'#FFFFFF', ink=dark?'#FFFFFF':'#000000';
  return {...normal,dark,reduced,contrast,accent:dark?'#B9C9FF':color.navy,
    ...(contrast?{paper,ink,muted:ink,navy:ink,accent:ink,light:dark?'#232323':'#EEEEEE',border:ink}:{}),
    feedback:()=>{if(!reduced && Platform.OS!=='web')Haptics.selectionAsync().catch(()=>{});}};
}
