import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,Alert} from 'react-native';
import {ExpoSpeechRecognitionModule as voice,useSpeechRecognitionEvent} from 'expo-speech-recognition';
import {Icon} from './Icon';
import {Type} from './Type';
import {useUI} from './MobileUI';

export function Voice({onCommand,beforeStart,compact=false}){
  const {s,color}=useUI();
  const [active,setActive]=useState(false);
  const owns=useRef(false);
  const mounted=useRef(true);
  const hint=compact?'Diga “abrir mapa”, “salvos” ou o nome de um lugar.':'Diga “ouvir”, “pausar”, “avançar dez segundos”, “voltar dez segundos” ou “Libras”.';
  function end(){
    if(!owns.current)return;
    owns.current=false;
    if(mounted.current)setActive(false);
  }
  function stop(){
    if(!owns.current)return;
    end();
    try{voice.abort()}catch{}
  }
  useEffect(()=>{
    mounted.current=true;
    const lifecycle=AppState.addEventListener('change',state=>{if(state==='background')stop()});
    return ()=>{mounted.current=false;stop();lifecycle.remove()};
  },[]);
  function unavailable(){
    end();
    Alert.alert('Comando de voz indisponível','Verifique o microfone e o reconhecimento offline em português do Brasil. Você pode usar os controles na tela.');
  }
  useSpeechRecognitionEvent('result',e=>{
    if(!owns.current || !e.isFinal)return;
    const text=e.results[0]?.transcript;
    end();
    if(text)onCommand(text);
  });
  useSpeechRecognitionEvent('error',e=>{
    if(!owns.current)return;
    if(e.error==='no-speech'||e.error==='no-match'){end();Alert.alert('Tente novamente',hint)}
    else unavailable();
  });
  useSpeechRecognitionEvent('end',end);
  async function start(){
    if(owns.current)return stop();
    try{
      if(!voice.isRecognitionAvailable()||!voice.supportsOnDeviceRecognition())return unavailable();
      const permission=await voice.requestPermissionsAsync();
      if(!mounted.current)return;
      if(!permission.granted)return unavailable();
      await beforeStart?.();
      if(!mounted.current||AppState.currentState!=='active')return;
      owns.current=true;
      setActive(true);
      voice.start({lang:'pt-BR',requiresOnDeviceRecognition:true,continuous:false,interimResults:false});
    }catch{unavailable()}
  }
  return <Pressable accessibilityRole="button" accessibilityHint={hint} accessibilityLabel={active?'Cancelar escuta':'Voz'}
    onPress={start} onLongPress={()=>Alert.alert('Comandos de voz',hint)}
    style={[s.tap,s.inline,{borderRadius:14,backgroundColor:active?color.accent:color.light,paddingHorizontal:10}]}>
    <Icon name={active?'stop':'mic'} size={19} tint={active?color.paper:color.ink}/>
    {(!compact||active)&&<Type style={[s.micro,{color:active?color.paper:color.ink}]}>{active?'Ouvindo…':'Voz'}</Type>}
  </Pressable>;
}
