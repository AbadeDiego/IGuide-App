import AsyncStorage from '@react-native-async-storage/async-storage';
import {command,resumeTime} from './actions';
import {Voice} from './Voice';
import * as Speech from 'expo-speech';
import {Lia,useHostedLia} from './Lia';
import {useAccess} from './Access';
import React, {useEffect, useRef, useState} from 'react';
import {Alert,AppState,Image, Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAudioPlayer, useAudioPlayerStatus} from 'expo-audio';
import {Button, useUI, times} from './MobileUI';
import {Type} from './Type';
import {TimelineMedia} from './TimelineMedia';
import {Icon} from './Icon';
import {cues} from './cues';


function clock(seconds) {
  const t = Math.max(0, Math.round(seconds || 0));
  return Math.floor(t/60) + ':' + String(t%60).padStart(2,'0');
}
export function Story({mini,setMini,story,saved,saving,onSave,onClose}) {
  const {s,color}=useUI();
  const d=React.useMemo(()=>styles(color),[color]);
  const [historical,setHistorical]=useState(false);
  const [describing,setDescribing]=useState(false);
  const [description,setDescription]=useState(false);
  useEffect(()=>()=>{ Speech.stop().catch(()=>{}); },[]);
  async function describe() {
    setDescription(true);
    player.pause();
    if (describing) {
      setDescribing(false);
      await Speech.stop().catch(()=>{});
      return;
    }
    const done=()=>setDescribing(false);
    setDescribing(true);
    try {
      Speech.speak(story.photoDescription,{language:'pt-BR',onDone:done,onStopped:done,onError:done});
    } catch { done(); }
  }
  const [reading,setReading]=useState(false);
  const [run,setRun]=useState(0);
  const source = story.video ?? story.videoUrl;
  const player=useAudioPlayer(story.audio ?? null, {updateInterval:100});
  const status=useAudioPlayerStatus(player);
  const {enabled,prefs,update}=useAccess();
  const captions=enabled && prefs.captions;
  const [session,setSession]=useState(null);
  const resumeKey='iguide.position.'+story.id;
  const restored=useRef(false);
  const last=useRef(null);
  const [resume,setResume]=useState(null);
  useEffect(()=>{
    if(!story.audio)return;
    let alive=true;
    AsyncStorage.getItem(resumeKey).then(value=>{if(alive)setResume(Number(value)||0)}).catch(()=>{if(alive)setResume(0)});
    function save(){
      if(last.current!==null)AsyncStorage.setItem(resumeKey,String(last.current)).catch(()=>{});
    }
    const listener=AppState.addEventListener('change',state=>{if(state!=='active')save()});
    return ()=>{alive=false;listener.remove();save()};
  },[resumeKey,story.audio]);
  useEffect(()=>{
    if(!status.isLoaded||!status.duration||resume===null||restored.current)return;
    restored.current=true;
    const time=resumeTime(resume,status.duration);
    if(time&&!status.playing&&!status.currentTime&&!session)player.seekTo(time).catch(()=>{});
  },[resume,status.isLoaded,status.duration,status.playing,status.currentTime,player,session]);
  useEffect(()=>{
    if(!restored.current||!status.duration||session)return;
    const value=resumeTime(status.currentTime,status.duration);
    if(Math.trunc(value/5)!==Math.trunc(last.current/5)||(!status.playing&&value!==last.current)){
      AsyncStorage.setItem(resumeKey,String(value)).catch(()=>{});
    }
    last.current=value;
  },[status.currentTime,status.playing,status.duration,session,resumeKey]);
  const [failed,setFailed]=useState(false);
  const lia=useRef(null);
  async function openLia(){
    if(story.audio)player.pause();
    if(describing){
      setDescribing(false);
      await Speech.stop().catch(()=>{});
    }
    setFailed(false);
    setSession({name:story.name,id:story.id,time:story.audio?player.currentTime:0,rate:speed});
  }
  function leaveLia({time,rate}){
    setSession(null);
    if(!story.audio || !status.isLoaded)return;
    if([0.8,1,1.25].includes(rate)){
      player.setPlaybackRate(rate);
      setSpeed(rate);
    }
    if(Number.isFinite(time))player.seekTo(Math.max(0,Math.min(status.duration,time))).catch(()=>{});
  }
  function unavailable(data){
    leaveLia(data);
    setFailed(true);
    setReading(true);
  }
  const [speed,setSpeed]=useState(1);
  const cue = cues[story.id]?.findLast(([start])=>start<=status.currentTime);
  const progress=status.duration ? Math.min(100,100*status.currentTime/status.duration) : 0;
  async function listen() {
    if (describing) {
      setDescribing(false);
      await Speech.stop().catch(()=>{});
    }
    if (status.playing) { player.pause(); return; }
    if (status.didJustFinish || (status.duration && status.currentTime >= status.duration-.1)) {
      await player.seekTo(0);
      setRun(previous=>previous+1);
    }
    setHistorical(false);
    player.play();
  }
  async function silence(){
    if(story.audio)player.pause();
    if(describing){setDescribing(false);await Speech.stop().catch(()=>{})}
  }
  function voiceControl(text){
    const {action}=command(text);
    if(action==='close')return onClose();
    if(action==='lia'&&enabled)return openLia();
    if(action==='captions'&&enabled)return update({captions:true});
    if(action==='save'&&!saved)return onSave();
    if(action==='pause')return silence();
    if(action==='play'&&status.isLoaded){if(!status.playing)listen();return}
    if(status.isLoaded&&(action==='forward'||action==='rewind')){
      return player.seekTo(Math.min(status.duration,Math.max(0,status.currentTime+(action==='forward'?10:-10)))).catch(()=>{});
    }
    Alert.alert('Comandos de voz','Diga “ouvir”, “pausar”, “avançar dez segundos”, “salvar” ou “voltar”. Ative a acessibilidade para usar Libras.');
  }
  const hosted=useHostedLia(session,leaveLia,unavailable);
  if(hosted)return null;
  if(mini)return <View style={d.mini}>
    {captions&&cue&&status.playing&&<Type style={s.small}>{cue[1]}</Type>}
    <View style={s.inline}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Expandir player, '+story.name}
        onPress={()=>setMini(false)} style={[s.inline,{flex:1,minHeight:48}]}>
        <Image style={{width:44,height:44,borderRadius:12}} source={story.photo}/>
        <View style={s.expand}><Type title numberOfLines={1} style={s.rowTitle}>{story.name}</Type>
          <Type style={s.micro}>{clock(status.currentTime)} · {times[story.id]}</Type></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={status.playing?'Pausar história':'Ouvir história'} style={s.tap} onPress={listen} disabled={!status.isLoaded}><Icon name={status.playing?'pause':'play'}/></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar player" style={s.tap} onPress={onClose}><Icon name="close" size={18}/></Pressable>
    </View>
    <View style={[d.track,{backgroundColor:color.contrast?"#767676":color.border}]}><View style={[d.progress,{backgroundColor:color.navy,width:progress+'%'}]}/></View>
  </View>;
  return <Modal visible presentationStyle="fullScreen" animationType={color.reduced?"none":"slide"} supportedOrientations={['portrait','landscape-left','landscape-right']}
    onRequestClose={()=>session?lia.current?.back():onClose()}>
    <SafeAreaView style={s.root}>
    {session?<Lia ref={lia} session={session} onExit={leaveLia} onError={unavailable}/>:<View style={s.phone}>
      <View style={d.bar}><Pressable accessibilityRole="button" accessibilityLabel="Voltar aos pontos de Cabrobó"
        onPress={onClose} style={d.back}><Icon name="back" size={19}/><Type style={d.backText}>Voltar</Type></Pressable>
        {story.audio?<View style={s.inline}>
          <Voice onCommand={voiceControl} beforeStart={silence}/>
          <Pressable accessibilityRole="button" accessibilityLabel="Minimizar player" style={s.tap}
            onPress={()=>{if(describing)silence();color.feedback();setMini(true)}}><Icon name="down"/></Pressable>
        </View>:<Type style={s.micro}>{story.category}</Type>}</View>
      <ScrollView style={s.scroll} contentContainerStyle={s.content}>
        <View style={s.intro}><Type accessibilityRole="header" style={s.title}>{story.title}</Type>
          {story.title !== story.name && <Type style={s.small}>{story.name}</Type>}</View>
        {enabled && <Button icon="wave" label={failed?'Tentar Libras novamente':'Libras com Lia'} onPress={openLia}/>}
        {failed && <Type accessibilityRole="alert" style={s.small}>Não foi possível abrir a Lia neste aparelho. O texto continua disponível abaixo.</Type>}
        {!story.audio ? <View style={s.panel}><Type selectable style={d.prose}>{story.summary}</Type>
          <Type style={s.small}>O inventário não informa coordenadas individuais para este registro.</Type></View> : <>
        <View style={d.media}>{story.historicPhoto && <View style={d.tabs}>
          {['Foto do atrativo','Foto histórica'].map((label,i)=><Pressable accessibilityRole="tab" key={label}
            accessibilityState={{selected:historical===!!i}} onPress={()=>setHistorical(!!i)}
            style={[d.tab,historical===!!i && d.tabSelected]}><Type style={d.tabText}>{label}</Type></Pressable>)}</View>}
          {source && !historical && !status.didJustFinish && (status.playing || status.currentTime > 0)
            ? <TimelineMedia key={String(source)+'-'+run} source={source} story={story}
                playing={status.playing} rate={speed} time={status.currentTime || 0}/>
            : <>
              <View style={d.image}><Image source={historical?story.historicPhoto:story.photo} style={s.fillPhoto}
                resizeMode={historical?'contain':'cover'} accessible
                accessibilityLabel={historical?(story.historicPhotoDescription || 'Registro histórico do atrativo'):story.photoDescription}/></View>
              <Type style={s.micro}>{historical?story.historicPhotoCredit:['ponte','arquipelago'].includes(story.id)?'Imagem ilustrativa recriada com IA':'Acervo do inventário turístico de Cabrobó'}</Type></>}
        </View>
        <>
          <View style={d.player}><View style={s.inline}><Pressable onPress={listen} disabled={!status.isLoaded} accessibilityRole="button"
            accessibilityState={{disabled:!status.isLoaded}} accessibilityLabel={status.playing?'Pausar história':'Ouvir história'} style={d.play}>
            <Icon name={status.playing?'pause':'play'} tint="#111641" size={22}/></Pressable>
            <View style={s.expand}><Type title style={d.playerTitle}>Ouça a história</Type>
              <Type style={d.playerSub}>{status.isLoaded?'Narração offline':'Preparando áudio'}</Type></View></View>
            {captions && !describing && cue && !status.didJustFinish && <Type style={{fontSize:18,lineHeight:26,color:'white'}}>{cue[1]}</Type>}
            <View accessible accessibilityRole="progressbar"  accessibilityLabel="Progresso da história"
              accessibilityValue={{min:0,max:100,now:Math.round(progress)}} style={d.track}>
              <View style={[d.progress,{width:progress+'%'}]}/></View>
            <View style={d.clock}><Type style={d.playerSub}>{clock(status.currentTime)}</Type>
              <Type style={d.playerSub}>{status.duration?clock(status.duration):times[story.id]}</Type></View></View>
          <View style={[s.inline,{flexWrap:'wrap'}]}>
            <Button secondary label="Voltar 10 s" disabled={!status.isLoaded} onPress={()=>player.seekTo(Math.max(0,status.currentTime-10))}/>
            <Button secondary label="Avançar 10 s" disabled={!status.isLoaded} onPress={()=>player.seekTo(Math.min(status.duration,status.currentTime+10))}/>
            <Button secondary label={'Velocidade '+String(speed).replace('.',',')+'×'} disabled={!status.isLoaded} onPress={()=>{
              const rate = speed===1?1.25:speed===1.25?0.8:1;
              player.setPlaybackRate(rate);
              setSpeed(rate);
            }}/>
            {enabled && <Button secondary label={captions?'Ocultar legendas':'Exibir legendas'} onPress={()=>update({captions:!captions})}/>}
          </View>
          <Button icon={saved?'check':'bookmark'} label={saved?'Remover dos salvos':'Salvar'} onPress={onSave} disabled={saving}/>
          {enabled && <Button secondary icon="headphone" label={describing?'Parar descrição':'Ouvir descrição da imagem'} onPress={describe}/>}
          {enabled && <Button secondary icon="info" label={description?'Ocultar descrição':'Descrição da imagem'} onPress={()=>setDescription(!description)}/>}
          {enabled && description && <Type selectable style={d.prose}>{story.photoDescription}</Type>}
          <Pressable onPress={()=>setReading(!reading)} accessibilityRole="button" accessibilityState={{expanded:reading}} style={s.settingsRow}>
            <Icon name="book" size={20}/><View style={s.expand}><Type style={d.backText}>{reading?'Ocultar transcrição':'Ler transcrição'}</Type></View>
            <Icon name="down" size={17}/></Pressable>
          {reading && <Type selectable style={d.prose}>{story.transcript}</Type>}
          <View style={s.panel}><Type accessibilityRole="header" style={s.panelTitle}>Você sabia?</Type><Type style={d.prose}>{story.curiosity}</Type></View>
          <Type style={s.micro}>Roteiro baseado no inventário turístico de Cabrobó, SEPLAC.</Type>
        </></>}
      </ScrollView>
    </View>}</SafeAreaView>
  </Modal>;
}
const styles=color=>StyleSheet.create({
  mini:{marginHorizontal:12,marginVertical:6,paddingHorizontal:12,paddingVertical:9,borderRadius:20,gap:3,
    backgroundColor:color.contrast?color.paper:color.dark?'#21263BFA':'#F8F9FFFA',
    borderWidth:1,borderColor:color.border,boxShadow:'0px 5px 18px rgba(10,18,58,0.14)' },
  bar:{minHeight:60,paddingHorizontal:20,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:14},
  back:{minHeight:48,flexDirection:'row',alignItems:'center',gap:6},backText:{fontWeight:'600',fontSize:15,color:color.navy},
  media:{gap:9},tabs:{flexDirection:'row',padding:3,gap:3,backgroundColor:color.light,borderRadius:14},
  tab:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:5,paddingVertical:7,borderRadius:11},
  tabSelected:{backgroundColor:color.paper},tabText:{fontSize:13,fontWeight:'500',textAlign:'center'},
  image:{width:'100%',aspectRatio:1.5,borderRadius:17,overflow:'hidden',backgroundColor:color.light},
  player:{backgroundColor:color.contrast?"black":"#111641",borderRadius:18,padding:18,gap:9},
  play:{width:50,height:50,borderRadius:25,alignItems:'center',justifyContent:'center',backgroundColor:'white'},
  playerTitle:{color:'white',fontWeight:'600',fontSize:19},playerSub:{color:color.periwinkle,fontSize:12,lineHeight:18},
  track:{height:4,borderRadius:4,backgroundColor:'#505576',marginTop:8,overflow:'hidden'},progress:{height:'100%',backgroundColor:'white'},
  clock:{flexDirection:'row',justifyContent:'space-between'},prose:{fontSize:16,lineHeight:26,color:color.ink}
});
