import {LiaProvider} from './Lia';
import {command,matches} from './actions';
import {Voice} from './Voice';
import {distance,maxAccuracy} from './geo';
import * as SplashScreen from 'expo-splash-screen';
import React, {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {Alert, Animated, AppState, Platform, Pressable, TextInput, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {setAudioModeAsync} from 'expo-audio';
import {useFonts} from 'expo-font';
import {CabroboMap} from './CabroboMap';
import {withMedia} from './content';
import {subscribeCatalog, getSnapshot, refreshCatalog} from './catalogStore';
import {readDiscoveries, subscribeDiscoveries} from './discoveries';
import {storiesInRange} from './geo';
import * as guide from './guide';
import {Icon} from './Icon';
import {Type,fonts} from './Type';
import {Brand, Button, Carousel, Navigation, PlaceRow, Section, useUI} from './MobileUI';
import {AccessButton,AccessProvider} from './Access';
import {Story} from './Story';
import {loadSaved, changeSaved} from './library';

if(Platform.OS!=='web')SplashScreen.preventAutoHideAsync().catch(()=>{});
const hasDemo = Platform.OS==='web' && (globalThis.__IGUIDE_DEMO__ || new URLSearchParams(globalThis.location?.search).get('demo')==='1');
function Explorer() {
  const {s,color}=useUI();
  const [query,setQuery]=useState('');
  const [mini,setMini]=useState(false);
  const fade=useRef(new Animated.Value(1)).current;
  const stories = useSyncExternalStore(subscribeCatalog, getSnapshot, getSnapshot);
  const catalog = useMemo(() => withMedia(stories), [stories]);
  const [page,setPage]=useState('explore');
  const [simulator,setSimulator]=useState(false);
  const [saved,setSaved] = useState([]);
  const [saving,setSaving] = useState(false);
  async function toggleSaved() {
    if (saving) return;
    setSaving(true);
    try { setSaved(await changeSaved(selected));color.feedback(); }
    catch { Alert.alert('Não foi possível atualizar seus salvos.'); }
    finally { setSaving(false); }
  }
  const [ids, setIds] = useState([]);
  const [demoIds, setDemoIds] = useState([]);
  const [demoPosition, setDemoPosition] = useState(null);
  const [position, setPosition] = useState(null);
  const [selected, select] = useState(null);
  function setSelected(id){
    setMini(false);
    select(id);
  }
  useEffect(()=>{
    if(Platform.OS!=='web')SplashScreen.hideAsync().catch(()=>{});
    if(color.reduced){fade.setValue(1);return}
    fade.setValue(.35);
    const transition=Animated.timing(fade,{toValue:1,duration:220,useNativeDriver:Platform.OS!=='web'});
    transition.start();
    return ()=>transition.stop();
  },[page,color.reduced,fade]);
  const [discovered, setDiscovered] = useState(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [background, setBackground] = useState(false);
  const cancelWatch = useRef(null);
  const follow = useRef(false);

  function onPosition(coords) {
    if (!follow.current) return;
    setPosition(coords);
    guide.processPosition(coords).catch(() => setNotice('Não foi possível registrar a descoberta. Tente novamente.'));
  }

  const startWatch = () => guide.watchPosition(onPosition, message => {
    if (follow.current) setNotice(typeof message === 'string' ? message : 'A localização está indisponível.');
  });

  useEffect(() => {
    loadSaved().then(setSaved).catch(()=>setNotice("Não foi possível ler os salvos."));
    refreshCatalog();
    readDiscoveries().then(setIds).catch(() => {});
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    const unsubscribe = subscribeDiscoveries((next, story) => {
      setIds(next);
      setDiscovered(story.id);
    });
    const notification = guide.onNotificationOpen(id => {
      readDiscoveries().then(setIds).catch(() => {});
      setSelected(id);
    });
    const lifecycle = AppState.addEventListener('change', value => {
      if (value === 'active') {
        refreshCatalog();
        readDiscoveries().then(setIds).catch(() => {});
      }
    });
    let mounted = true;
    guide.isBackgroundActive().then(async resumed => {
      if (!resumed || !mounted || follow.current) return;
      follow.current = true;
      setActive(true);
      setBackground(true);
      cancelWatch.current=guide.observeBackground(setPosition);
    }).catch(() => {});
    return () => {
      mounted = false;
      follow.current = false;
      cancelWatch.current?.();
      lifecycle.remove();
      notification();
      unsubscribe();
    };
  }, []);

  function confirmGuide() {
    if (active || Platform.OS === 'web') return toggleGuide();
    Alert.alert('Usar sua localização?',
      'O iGuide usa sua localização durante o passeio para registrar visitas e avisar quando você se aproxima de um atrativo. Se você ativar os avisos com a tela bloqueada, o iGuide também coleta a localização em segundo plano, mesmo com o app fechado ou fora de uso. As coordenadas são processadas no aparelho. Você pode ouvir as histórias sem ativar o guia.',
      [{text:'Agora não',style:'cancel'}, {text:'Continuar',onPress:toggleGuide}]);
  }
  function confirmBackground() {
    Alert.alert('Localização em segundo plano',
      'O iGuide coleta sua localização mesmo quando o app está fechado ou fora de uso para avisar sobre atrativos próximos e registrar visitas durante o passeio. As coordenadas ficam no aparelho. Toque em Parar guia para encerrar.',
      [{text:'Cancelar',style:'cancel'}, {text:'Continuar',onPress:activateBackground}]);
  }
  async function toggleGuide() {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      if (active) {
        await guide.stopBackground();
        follow.current = false;
        cancelWatch.current?.();
        cancelWatch.current = null;
        setActive(false);
        setBackground(false);
        setPosition(null);
      } else {
        await guide.requestWhileUsing();
        follow.current = true;
        cancelWatch.current = await startWatch();
        setActive(true);
        if (guide.supportsBackground && !await guide.enableNotifications()) {
          setNotice('Avisos do celular desativados. As descobertas aparecem dentro do guia.');
        }
      }
    } catch (error) {
      if (!active && !cancelWatch.current) follow.current = false;
      setNotice(error?.message || 'Não foi possível mudar o estado do guia.');
    } finally { setBusy(false); }
  }

  async function activateBackground() {
    setBusy(true);
    setNotice('');
    try {
      if (!await guide.enableNotifications()) {
        setNotice('Permita as notificações do iGuide nas configurações do celular.');
        return;
      }
      await guide.enableBackground();
      cancelWatch.current?.();
      cancelWatch.current=guide.observeBackground(setPosition);
      setBackground(true);
    } catch (error) {
      setNotice(error?.message || 'Não foi possível ativar os avisos em segundo plano.');
    } finally { setBusy(false); }
  }

  function simulate(story) {
    const testPosition = { latitude: story.latitude, longitude: story.longitude, accuracy: 5 };
    const [closest] = storiesInRange(testPosition, catalog);
    if (!closest) return;
    setDemoPosition(testPosition);
    setDemoIds(previous => previous.includes(closest.id) ? previous : [...previous, closest.id]);
    setDiscovered(closest.id);
  }

  const unlocked = [...new Set([...ids, ...demoIds])];
  const opened = catalog.find(story => story.id === selected);
  const newStory = catalog.find(story => story.id === discovered);
  const shownPosition = demoPosition || position;

  const [featured,setFeatured]=useState('padre-cicero');
  const located=useMemo(()=>[catalog.find(story=>story.id==='padre-cicero'), ...catalog.filter(story=>story.audio && story.id!=='padre-cicero')].filter(Boolean),[catalog]);
  const references=catalog.filter(story=>!story.audio);
  const nearby=shownPosition?.accuracy!=null && shownPosition.accuracy<=maxAccuracy;
  const places=nearby?[...located].sort((a,b)=>distance(shownPosition,a)-distance(shownPosition,b)):located;
  function navigate(id){
    setQuery('');
    setPage(id);
  }
  function respond(text){
    const {action,query:term}=command(text);
    if(['map','guide','saved','explore'].includes(action))return navigate(action);
    if(action!=='search'||!term)return Alert.alert('Comandos de voz','Diga “mapa”, “salvos”, “guia” ou o nome de um local.');
    const results=catalog.filter(story=>matches(story,term));
    if(results.length===1)return setSelected(results[0].id);
    setPage('explore');
    setQuery(term);
  }
  const results=query.trim()?catalog.filter(story=>matches(story,query)):null;
  const guideButton=<Button label={busy?'Aguarde…':active?'Parar guia':'Ativar guia'}
    icon={active?'stop':'locate'} disabled={busy} onPress={confirmGuide}/>;
  const stateLabel=active?'Guia ativo':'Guia desativado';
  const progress=unlocked.length+' de '+located.length+' descobertas';
  return <SafeAreaView style={s.root}><StatusBar style={color.dark?"light":"dark"}/><View style={s.phone}>
    <Animated.ScrollView key={page} keyboardShouldPersistTaps="handled"
      style={[s.scroll,{opacity:fade,transform:[{translateY:fade.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}]} contentContainerStyle={s.content}>
      <Brand><AccessButton/></Brand>
      {!!notice && <View style={s.info}><Type accessibilityLiveRegion="polite" style={s.small}>{notice}</Type></View>}
      {newStory && <View style={s.info}><View style={s.inline}><View style={s.expand}>
        <Type accessibilityLiveRegion="polite" title style={s.panelTitle}>História descoberta</Type>
        <Type style={s.small}>{newStory.name}</Type></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Dispensar aviso" onPress={()=>setDiscovered(null)} style={s.tap}><Icon name="close" size={18}/></Pressable></View>
        <Button secondary label="Abrir história" icon="headphone" onPress={()=>{setSelected(newStory.id);setDiscovered(null);}}/></View>}
      {page==='explore' && <>
        <View style={s.intro}><Type accessibilityRole="header" style={s.title}>Histórias de Cabrobó</Type>
        </View>
        <View style={[s.inline,{backgroundColor:color.light,borderRadius:16,paddingLeft:14,borderWidth:color.contrast?1:0,borderColor:color.ink}]}>
          <Icon name="search" tint={color.muted} size={18}/>
          <TextInput accessibilityLabel="Buscar lugares e histórias" placeholder="Buscar lugares e histórias"
            value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search" maxLength={100}
            placeholderTextColor={color.muted} style={{flex:1,minWidth:0,minHeight:46,color:color.ink,fontSize:15}}/>
          {query.length>0 && <Pressable style={s.tap} accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={()=>setQuery('')}><Icon name="close" size={18}/></Pressable>}
          <Voice compact onCommand={respond}/>
        </View>
        {results?<View><Type accessibilityLiveRegion="polite" style={s.small}>{results.length?results.length+' resultado(s)':'Nenhum lugar encontrado. Experimente “igreja” ou “ilha”.'}</Type>
          {results.map(story=><PlaceRow key={story.id} story={story} position={shownPosition} unlocked={unlocked.includes(story.id)} onOpen={setSelected}/>)}</View>:<>
        <Carousel onSlide={setFeatured} items={located} unlocked={unlocked} onOpen={setSelected}/>
        {guideButton}
        <View><Section title={nearby?"Mais perto de você":"Mais histórias"} />{places.filter(story=>nearby||story.id!==featured).map(story=><PlaceRow key={story.id} story={story} position={shownPosition}
          unlocked={unlocked.includes(story.id)} onOpen={setSelected}/>)}</View>
        <View><Section title="Outros locais do inventário"/><Type style={s.small}>Referências disponíveis para consulta, com localização a confirmar.</Type>
          {references.map(story=><PlaceRow key={story.id} story={story} onOpen={setSelected}/>)}</View>
        <View style={s.panel}><Type accessibilityRole="header" style={s.panelTitle}>Patrimônio imaterial</Type>
          <Type style={s.small}>O apêndice registra a Festa de Nossa Senhora da Conceição, o Toré do povo Truká, as vaquejadas e as festas juninas.</Type></View></>}</>}
      {page==='map' && <>
        <View style={s.intro}><Type accessibilityRole="header" style={s.title}>Mapa de Cabrobó</Type><Type style={s.body}>{progress}</Type></View>
        <CabroboMap stories={located} position={shownPosition} unlocked={unlocked} onOpen={setSelected}/>
        {guideButton}
        <View><Section title="Pontos no mapa"/>{places.map(story=><PlaceRow key={story.id} story={story} position={shownPosition}
          unlocked={unlocked.includes(story.id)} onOpen={setSelected}/>)}</View></>}
      {page==='saved' && <>
        <View style={s.intro}><Type accessibilityRole="header" style={s.title}>Salvos</Type>
          <Type style={s.body}>{saved.length?'Ouça de novo, mesmo sem internet.':'Abra uma história e toque em Salvar para ouvir depois.'}</Type></View>
        {located.filter(story=>saved.includes(story.id)).map(story=><PlaceRow key={story.id} story={story}
          position={shownPosition} unlocked={unlocked.includes(story.id)} onOpen={setSelected}/>)}
      </>}
      {page==='guide' && <>
        <View style={s.intro}><Type accessibilityRole="header" style={s.title}>Seu guia</Type>
          <Type style={s.body}>Receba um aviso ao chegar perto de um lugar com história.</Type></View>
        <View style={s.panel}><View style={s.status}><View style={[s.dot,active && s.onDot]}/><Type title style={s.panelTitle}>{stateLabel}</Type></View>
          <Type style={s.small}>{background?'Avisos com a tela bloqueada ativados.':active?'Buscando pontos próximos à sua localização.':'Ative a localização quando começar o passeio.'}</Type>
          {guideButton}
          {active && !background && guide.supportsBackground && <Button secondary label="Avisos com a tela bloqueada" icon="bell" disabled={busy} onPress={confirmBackground}/>}</View>
        <View><Section title="Suas descobertas"/><Type style={s.small}>{progress}</Type>
          {catalog.filter(story=>unlocked.includes(story.id)).map(story=><PlaceRow key={story.id} story={story} unlocked position={shownPosition} onOpen={setSelected}/>)}</View>
        <View style={s.panel}>
          <Type accessibilityRole="header" style={s.panelTitle}>Privacidade</Type>
          <Type style={s.small}>A localização é opcional. O guia compara as coordenadas no aparelho e guarda apenas os identificadores de lugares visitados e salvos. Os avisos são locais. Pare o guia para encerrar o uso da localização ou revogue a permissão nos ajustes do aparelho.</Type>
          <Type style={s.small}>O modo Voz só usa o microfone ao tocar no botão. O reconhecimento exige suporte local a português do Brasil. O iGuide não salva as gravações. O progresso das histórias e suas preferências ficam no aparelho.</Type>
          <Type style={s.small}>A descrição das fotos usa a voz do sistema, que pode precisar de conexão. O catálogo pode ser atualizado pela internet. Nesse caso, o servidor recebe o endereço IP da conexão, sem suas coordenadas. Não há conta ou publicidade. Remova um salvo pela história. Para apagar todos os registros locais, limpe os dados do app ou exclua o aplicativo.</Type>
        </View>
        {hasDemo && <View><Pressable accessibilityRole="button" accessibilityState={{expanded:simulator}} onPress={()=>setSimulator(!simulator)} style={s.settingsRow}>
          <Icon name="locate" size={20}/><View style={s.expand}><Type title style={s.rowTitle}>Simular uma visita</Type></View><Icon name="down" size={17}/></Pressable>
          {simulator && <><Type style={[s.small,s.padTop]}>Escolha um lugar para testar a descoberta sem GPS.</Type>
            {located.map(story=><Pressable key={story.id} accessibilityRole="button" accessibilityLabel={'Simular visita: '+story.name}
              onPress={()=>{simulate(story);setSimulator(false);}} style={s.settingsRow}>
              <View style={s.expand}><Type style={s.small}>{story.name}</Type></View><Icon name="chevron" size={15}/></Pressable>)}</>}</View>}
      </>}
    </Animated.ScrollView>
    {opened && <Story mini={mini} setMini={setMini} key={opened.id} story={opened} saved={saved.includes(opened.id)} saving={saving} onSave={toggleSaved}
      onClose={()=>setSelected(null)}/>}
    <Navigation page={page} onChange={navigate}/>
  </View></SafeAreaView>;
}
class Recovery extends React.Component{
  state={failed:false};
  componentDidCatch(){if(Platform.OS!=='web')SplashScreen.hideAsync().catch(()=>{})}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed)return this.props.children;
    return <SafeAreaView style={{flex:1,padding:24,justifyContent:'center',gap:18,backgroundColor:'white'}}>
      <Type accessibilityRole="alert">Algo interrompeu o passeio. Seus dados locais foram mantidos.</Type>
      <Button label="Reabrir guia" onPress={()=>this.setState({failed:false})}/>
    </SafeAreaView>;
  }
}
export default function App() {
  const [loaded,error]=useFonts(fonts);
  if (!loaded && !error) return null;
  return <SafeAreaProvider><Recovery><AccessProvider><LiaProvider><Explorer/></LiaProvider></AccessProvider></Recovery></SafeAreaProvider>;
}
