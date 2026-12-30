import React,{createContext,forwardRef,useContext,useRef,useLayoutEffect,useImperativeHandle,useState} from 'react';
import {View,AppState,BackHandler,Platform,Pressable,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {LiaFrame} from './LiaFrame';
import {useAccess} from './Access';
import {Type} from './Type';
import {useUI} from './MobileUI';

const AndroidHost=createContext(null);

// O Android destrói a WebView ao desmontar um Modal. Mantenha uma única
// instância no nível da Activity. Em repouso ela contém só uma página vazia.
export function LiaProvider({children}){
  const [owner,setOwner]=useState(null);
  const [created,setCreated]=useState(false);
  const show=React.useCallback(entry=>{
    setCreated(true);
    setOwner(entry);
    return ()=>setOwner(previous=>previous===entry?null:previous);
  },[]);
  if(Platform.OS!=='android')return children;
  return <AndroidHost.Provider value={show}>
    <View style={styles.content} importantForAccessibility={owner?'no-hide-descendants':'auto'}>
      {children}
    </View>
    {created && <SafeAreaView style={owner?styles.overlay:styles.idle}
      importantForAccessibility={owner?'auto':'no-hide-descendants'} pointerEvents={owner?'auto':'none'}>
      <Lia {...owner} onLost={()=>setCreated(false)}/>
    </SafeAreaView>}
  </AndroidHost.Provider>;
}

export function useHostedLia(session,onExit,onError){
  const show=useContext(AndroidHost);
  const handlers=useRef({onExit,onError});
  useLayoutEffect(()=>{handlers.current={onExit,onError}});
  useLayoutEffect(()=>{
    if(!session || !show)return;
    return show({session,onExit:data=>handlers.current.onExit(data),onError:data=>handlers.current.onError(data)});
  },[session,show]);
  return !!session && !!show;
}

let sequence=0;
export const Lia=forwardRef(function Lia({session,onExit,onError,onLost},ref){
  const {s,color}=useUI();
  const frame=useRef(null);
  const {reader,prefs,update}=useAccess();
  const [full,setFull]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const run=useRef(null);
  function finish(data){
    if(!run.current)return;
    run.current=null;
    if(data.type==='failure')onError(data);
    else onExit(data);
  }
  function fail(){
    if(run.current)finish({...run.current.last,type:'failure'});
  }
  function back(){
    const active=run.current;
    if(!active)return;
    if(active.ready)frame.current?.send({type:'back'});
    else {
      frame.current?.send({type:'close'});
      finish({...active.last,type:'exit'});
    }
  }
  useImperativeHandle(ref,()=>({back}));
  useLayoutEffect(()=>{
    setFull(false);
    setLoaded(false);
    if(!session)return;
    const active={token:++sequence,last:{time:session.time,rate:session.rate},ready:false};
    run.current=active;
    const timeout=setTimeout(()=>{if(run.current===active && !active.ready)fail()},125000);
    const subscription=AppState.addEventListener('change',state=>{
      if(state!=='active')frame.current?.send({type:'pause'});
    });
    const hardware=Platform.OS==='android' && BackHandler.addEventListener('hardwareBackPress',()=>{
      back();
      return true;
    });
    return ()=>{
      run.current=null;
      clearTimeout(timeout);
      subscription.remove();
      if(hardware)hardware.remove();
    };
  },[session]);
  function receive(data){
    const active=run.current;
    if(!active || !data)return;
    if(data.type==='boot'){
      frame.current?.send({type:'open',...session,token:active.token,prefs:{...prefs,reader}});
      return;
    }
    if(data.token!==active.token)return;
    switch(data.type){
      case 'progress':active.last=data;break;
      case 'ready':
        active.ready=true;
        setLoaded(true);
        if(AppState.currentState==='background')frame.current?.send({type:'pause'});
        break;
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
    {session && !full && <View style={[s.inline,{paddingHorizontal:12}]}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Voltar à história" style={s.tap}><Type style={s.rowTitle}>Voltar</Type></Pressable>
      <Type numberOfLines={1} style={[s.micro,{flex:1,textAlign:'right'}]}>{loaded?session.name:'Preparando Libras…'}</Type>
    </View>}
    <LiaFrame ref={frame} active={!!session} receive={receive} fail={fail} lost={()=>{fail();onLost?.()}}/>
  </View>;
});
const styles=StyleSheet.create({
  content:{flex:1},
  overlay:{...StyleSheet.absoluteFill,backgroundColor:'#101322'},
  idle:{position:'absolute',width:1,height:1,top:0,left:0,opacity:0}
});
