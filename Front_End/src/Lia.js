import React,{forwardRef,useRef,useEffect,useImperativeHandle,useState} from 'react';
import {View,AppState,Pressable} from 'react-native';
import {LiaFrame} from './LiaFrame';
import {useAccess} from './Access';
import {Type} from './Type';
import {useUI} from './MobileUI';

export const Lia=forwardRef(function Lia({session,onExit,onError},ref){
  const {s,color}=useUI();
  const frame=useRef(null);
  const {reader,prefs,update}=useAccess();
  const [full,setFull]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const done=useRef(false);
  const ready=useRef(false);
  const last=useRef({time:session.time,rate:session.rate});
  const fallback=()=>finish({type:'failure',...last.current});
  function finish(data){
    if(done.current)return;
    done.current=true;
    if(data.type==='failure')onError(data);
    else onExit(data);
  }
  function back(){
    if(!ready.current)finish({type:'exit'});
    else frame.current?.send({type:'back'});
  }
  useImperativeHandle(ref,()=>({back}));
  useEffect(()=>{
    const timeout=setTimeout(()=>{if(!ready.current)fallback()},125000);
    const subscription=AppState.addEventListener('change',state=>{
      if(state!=='active')frame.current?.send({type:'pause'});
    });
    return ()=>{clearTimeout(timeout);subscription.remove()};
  },[]);
  function receive(data){
    if(done.current)return;
    switch(data?.type){
      case 'progress':last.current=data;break;
      case 'boot':
        frame.current?.send({type:'open',...session,prefs:{...prefs,reader}});
        break;
      case 'ready':ready.current=true;setLoaded(true);break;
      case 'preferences':{
        const {reader:ignored,...values}=data.prefs;
        update(values);
        break;
      }
      case 'full':setFull(!!data.value);break;
      case 'exit':case 'failure':finish(data);break;
    }
  }
  return <View style={{flex:1,backgroundColor:color.paper,width:'100%',maxWidth:full?undefined:640,alignSelf:'center'}}>
    {!full && <View style={[s.inline,{paddingHorizontal:12}]}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Voltar à história" style={s.tap}><Type style={s.rowTitle}>Voltar</Type></Pressable>
      <Type numberOfLines={1} style={[s.micro,{flex:1,textAlign:'right'}]}>{loaded?session.name:'Preparando Libras…'}</Type>
    </View>}
    <LiaFrame ref={frame} receive={receive} fail={fallback}/>
  </View>;
});
