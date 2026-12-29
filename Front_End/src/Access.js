import React,{createContext,useContext,useState,useEffect} from 'react';
import {AccessibilityInfo,Platform,Modal,Pressable,ScrollView,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Type,ReadingScale} from './Type';
import {Button,s} from './MobileUI';

const key='iguide.cabrobo.access.v1';
const Access=createContext(null);
export const useAccess=()=>useContext(Access);

export function AccessProvider({children}){
  const [enabled,setEnabled]=useState(false);
  const [show,setShow]=useState(true);
  const [reader,setReader]=useState(false);
  const [prefs,setPrefs]=useState({captions:true,largeText:false});
  const [hydrated,setHydrated]=useState(false);
  useEffect(()=>{
    const subscription=AccessibilityInfo.addEventListener('screenReaderChanged',setReader);
    if(Platform.OS!=='web')AccessibilityInfo.isScreenReaderEnabled().then(setReader).catch(()=>{});
    AsyncStorage.getItem(key).then(raw=>{
      if(raw)setPrefs(old=>({...old,...JSON.parse(raw)}));
    }).catch(()=>{}).finally(()=>setHydrated(true));
    return ()=>subscription.remove();
  },[]);
  useEffect(()=>{
    if(hydrated)AsyncStorage.setItem(key,JSON.stringify(prefs)).catch(()=>{});
  },[prefs,hydrated]);
  const update=patch=>setPrefs(old=>({...old,...patch}));
  function choose(value){setEnabled(value);setShow(false)}
  return <Access.Provider value={{enabled,reader,prefs,update,open:()=>setShow(true)}}>
    <ReadingScale.Provider value={enabled && prefs.largeText?1.18:1}>
      {children}
      <Modal transparent visible={show} animationType="fade" onRequestClose={()=>setShow(false)}>
        <View style={{flex:1,backgroundColor:'#070d2da6',justifyContent:'center',alignItems:'center',padding:20}}>
          <View style={{width:'100%',maxWidth:420,maxHeight:'90%',borderRadius:22,backgroundColor:'white'}}>
            <ScrollView contentContainerStyle={{padding:22,gap:14}}>
              <Type accessibilityRole="header" style={s.sectionTitle}>{enabled?'Acessibilidade':'Ativar acessibilidade?'}</Type>
              <Type style={s.body}>Abra uma história e toque em Libras para ver a Lia. Você também pode ouvir descrições das fotos, acompanhar legendas e ampliar o texto.</Type>
              {enabled && <>
                <Button secondary label={prefs.captions?'Ocultar legendas':'Exibir legendas'} onPress={()=>update({captions:!prefs.captions})}/>
                <Button secondary label={prefs.largeText?'Usar texto padrão':'Ampliar texto'} onPress={()=>update({largeText:!prefs.largeText})}/>
              </>}
              <Button label={enabled?'Concluir':'Ativar acessibilidade'} onPress={()=>choose(true)}/>
              <Button secondary label={enabled?'Desativar acessibilidade':'Agora não'} onPress={()=>choose(false)}/>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ReadingScale.Provider>
  </Access.Provider>;
}
export function AccessButton(){
  const {enabled,open}=useAccess();
  return <Pressable accessibilityRole="button" accessibilityLabel="Acessibilidade" accessibilityState={{selected:enabled}}
    onPress={open} style={[s.tap,{paddingHorizontal:8,backgroundColor:enabled?'#c8f4ec':'#efeff6',borderRadius:16}]}>
    <Type style={s.micro}>{enabled?'Aa · CC':'Aa'}</Type>
  </Pressable>;
}
