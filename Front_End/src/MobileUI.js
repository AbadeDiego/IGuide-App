import React,{useState,useRef} from 'react';
import {LinearGradient} from 'expo-linear-gradient';
import { Image, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Type } from './Type';
import { Icon } from './Icon';
import { usePalette } from './theme';
import { distance, formatDistance, maxAccuracy } from './geo';

export const times = {
  "matriz": "1:11",
  "ponte": "1:11",
  "morro": "1:09",
  "padre-cicero": "1:09",
  "ilha-assuncao": "1:03",
  "captacao-eixo-norte": "1:03",
  "arquipelago": "1:03",
  "morro-sao-jose": "1:03",
  "espaco-gaviao": "1:03",
  "maria-helloa": "1:03",
  "ilha-do-sol": "1:03",
  "nova-geracao": "1:03",
  "balneario-dg": "1:03"
};
export function Button({ label, icon, secondary, disabled, onPress }) {
  const {s,color}=useUI();
  const ink = secondary ? color.navy : color.paper;
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled: !!disabled}}
    onPress={onPress} style={({pressed}) => [s.button, secondary && s.secondary, (pressed || disabled) && s.dim]}>
    {icon && <Icon name={icon} size={19} tint={ink} />}
    <Type style={[s.control,{color:ink}]}>{label}</Type>
  </Pressable>;
}
export function Brand({children}) {
  const {s,color}=useUI();
  return <View style={s.top}>
    <View style={s.brandGroup}><View style={s.mark}><Icon name="wave" tint={color.paper} size={18}/></View><Type title style={s.brand}>iGuide</Type></View>
    <View style={s.geo}><Icon name="pin" size={15} tint={color.muted}/><Type style={s.geoText}>Cabrobó, PE</Type></View>
    {children}
  </View>;
}
export function Navigation({ page, onChange }) {
  const {s,color}=useUI();
  return <View style={s.nav}>{[['explore','compass','Explorar'],['map','map','Mapa'],['guide','headphone','Guia'],['saved','bookmark','Salvos']].map(([id,icon,label]) =>
    <Pressable key={id} onPress={()=>{color.feedback();onChange(id)}} accessibilityRole="tab" accessibilityState={{selected: page===id}}
      style={({pressed})=>[s.navItem,pressed && s.dim]}>
      <View style={[s.navIcon,page===id && s.navIconOn]}><Icon name={icon} size={21} tint={page===id?color.navy:color.muted}/></View>
      <Type style={[s.navLabel,page===id && s.navOn]}>{label}</Type>
    </Pressable>)}</View>;
}
export function PlaceRow({story,unlocked,position,onOpen}) {
  const {s,color}=useUI();
  if (!story.audio) {
    return <Pressable accessibilityRole="button" accessibilityLabel={story.name + ', ficha de referência'}
      onPress={()=>onOpen(story.id)} style={({pressed})=>[s.settingsRow,pressed && s.dim]}>
      <View style={s.expand}><Type title style={s.rowTitle}>{story.name}</Type>
        <Type style={s.small}>{story.category}</Type></View><Icon name="chevron" size={16}/></Pressable>;
  }
  const dist=position?.accuracy != null && position.accuracy <= maxAccuracy ? formatDistance(distance(position,story)) : '';
  return <Pressable accessibilityRole="button" accessibilityLabel={[story.title,story.name,dist,unlocked?'Visita registrada':'Ouvir história'].filter(Boolean).join(', ')}
    onPress={()=>onOpen(story.id)} style={({pressed})=>[s.row,pressed && s.dim]}>
    <Image source={story.photo} style={s.thumb} accessible={false}/>
    <View style={s.expand}><Type title style={s.rowTitle}>{story.title}</Type>
      <Type style={s.small}>{story.name}</Type>
      <View style={s.meta}><Icon name={unlocked?'check':'headphone'} size={13} tint={color.muted}/>
        <Type style={s.micro}>{times[story.id]}{dist?'  ·  '+dist:''}</Type></View></View>
    <Icon name="chevron" size={16} tint={color.muted}/>
  </Pressable>;
}
export function Carousel({items,unlocked,onOpen,onSlide}) {
  const {s,color}=useUI();
  const [width,setWidth]=useState(0);
  const [index,setIndex]=useState(0);
  const list=useRef(null);
  React.useEffect(()=>onSlide(items[index].id),[index,items,onSlide]);
  function go(delta){
    const next=(index+delta+items.length)%items.length;
    color.feedback();
    setIndex(next);
    list.current?.scrollToIndex({index:next,animated:!color.reduced});
  }
  return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{gap:4}}>
    {width>0 && <FlatList ref={list} key={width} data={items} keyExtractor={item=>item.id}
      horizontal pagingEnabled showsHorizontalScrollIndicator={false} initialScrollIndex={index}
      initialNumToRender={2} windowSize={3} maxToRenderPerBatch={2}
      getItemLayout={(_,i)=>({length:width,offset:width*i,index:i})}
      style={{borderRadius:22,overflow:'hidden',flexGrow:0}}
      onScroll={e=>setIndex(Math.max(0,Math.min(items.length-1,Math.round(e.nativeEvent.contentOffset.x/width))))}
      scrollEventThrottle={60}
      renderItem={({item:story,index:i})=><Pressable accessibilityRole="button"
        accessibilityElementsHidden={index!==i} importantForAccessibility={index===i?'auto':'no-hide-descendants'}
        accessibilityLabel={story.title+', '+story.name+(unlocked.includes(story.id)?', visita registrada':', ouvir história')}
        onPress={()=>onOpen(story.id)} style={({pressed})=>[s.feature,{width},pressed&&s.dim]}>
        <Image source={story.photo} style={s.fillPhoto} resizeMode="cover" accessible={false}/>
        <LinearGradient colors={['#04092300','#04092355',color.contrast?'#000000':'#060D2AF5']}
          style={{minHeight:Math.max(230,width*.71),justifyContent:'flex-end',paddingTop:94}}>
          <View style={s.timeChip}><Icon name="headphone" size={14} tint="white"/><Type style={s.timeText}>{times[story.id]}</Type></View>
          <View style={[s.featureFoot,color.contrast&&{backgroundColor:'#000'}]}>
            <View style={s.expand}><Type style={s.featureCategory}>{story.category}</Type>
              <Type title style={s.featureTitle}>{story.title}</Type></View>
            <View style={s.featureArrow}><Icon name="play" tint="white" size={18}/></View>
          </View>
        </LinearGradient>
      </Pressable>}/>}
    <View style={s.inline}>
      <Pressable accessibilityRole="button" accessibilityLabel="História anterior" style={s.tap} onPress={()=>go(-1)}><Icon name="back"/></Pressable>
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={items[index].title+', '+(index+1)+' de '+items.length}
        style={{flex:1,flexDirection:'row',justifyContent:'center',gap:5}}>
        {items.map((item,i)=><View key={item.id} style={{height:5,borderRadius:4,width:i===index?18:5,backgroundColor:i===index?color.accent:color.border}}/>)}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Próxima história" style={s.tap} onPress={()=>go(1)}><Icon name="chevron"/></Pressable>
    </View>
  </View>;
}
export function Section({title,detail}) {
  const {s,color}=useUI();
  return <View style={s.section}><Type accessibilityRole="header" style={s.sectionTitle}>{title}</Type>{detail && <Type style={s.micro}>{detail}</Type>}</View>;
}
export function useUI(){
  const color=usePalette();
  return React.useMemo(()=>({s:styles(color),color}),[color]);
}
const styles=color=>StyleSheet.create({
  root:{flex:1,backgroundColor:color.paper},phone:{width:'100%',maxWidth:480,alignSelf:'center',flex:1,backgroundColor:color.paper},
  scroll:{flex:1},content:{paddingHorizontal:20,paddingBottom:26,gap:14},expand:{flex:1,minWidth:0,gap:4},
  top:{minHeight:56,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  brandGroup:{flexDirection:'row',gap:8,alignItems:'center'},mark:{width:29,height:29,backgroundColor:color.navy,borderRadius:9,alignItems:'center',justifyContent:'center'},
  brand:{fontSize:23,fontWeight:'700',letterSpacing:-1.1,color:color.navy},geo:{flexDirection:'row',gap:4,alignItems:'center',flexShrink:1},
  geoText:{fontSize:13,color:color.muted,fontWeight:'500',flexShrink:1},title:{fontSize:31,letterSpacing:-1.45,fontWeight:'700',lineHeight:38,color:color.ink},
  intro:{gap:8},body:{fontSize:16,lineHeight:24,color:color.muted},small:{fontSize:14,lineHeight:20,color:color.muted},
  micro:{fontSize:12,lineHeight:17,color:color.muted,fontWeight:'500',flexShrink:1},
  control:{fontSize:15,fontWeight:'600',flexShrink:1,textAlign:'center'},button:{minHeight:50,paddingHorizontal:16,paddingVertical:12,borderRadius:15,
    flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,backgroundColor:color.accent},secondary:{backgroundColor:color.light,borderColor:color.border,borderWidth:color.contrast?1:0},dim:{opacity:.76},
  feature:{borderRadius:22,overflow:'hidden',backgroundColor:'#111641'},
  fillPhoto:{...StyleSheet.absoluteFill,width:'100%',height:'100%'},
  timeChip:{position:'absolute',right:14,top:14,backgroundColor:'#070D2CCE',borderRadius:20,paddingHorizontal:10,paddingVertical:5,flexDirection:'row',gap:6,alignItems:'center'},
  timeText:{color:'white',fontWeight:'600',fontSize:12},featureFoot:{padding:17,flexDirection:'row',alignItems:'center',gap:12},
  featureCategory:{fontSize:13,color:"white",fontWeight:'500'},featureTitle:{fontWeight:'600',fontSize:23,letterSpacing:-.7,lineHeight:28,color:'white'},
  featureArrow:{width:42,height:42,borderRadius:21,alignItems:'center',justifyContent:'center',backgroundColor:'#FFFFFF38',borderWidth:1,borderColor:'#FFFFFF88'},
  section:{gap:10,flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',marginBottom:4},
  sectionTitle:{fontSize:22,letterSpacing:-.65,fontWeight:'700',flexShrink:1},row:{paddingVertical:13,flexDirection:'row',gap:12,alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:color.border},
  thumb:{width:61,height:68,borderRadius:11,backgroundColor:color.light},rowTitle:{fontSize:16,fontWeight:'600',lineHeight:21,letterSpacing:-.2},meta:{flexDirection:'row',alignItems:'center',gap:5},
  nav:{flexDirection:'row',backgroundColor:color.paper,borderTopWidth:StyleSheet.hairlineWidth,borderColor:color.border,paddingTop:5,paddingBottom:6},
  navItem:{flex:1,minHeight:54,alignItems:'center',justifyContent:'center',gap:2},navIcon:{paddingVertical:4,paddingHorizontal:13,borderRadius:14},navIconOn:{backgroundColor:color.light},
  navLabel:{fontSize:12,fontWeight:'500',color:color.muted},navOn:{fontWeight:'700',color:color.navy},
  panel:{padding:18,borderRadius:18,backgroundColor:color.light,gap:12},panelTitle:{fontSize:19,lineHeight:25,fontWeight:'600',letterSpacing:-.45},
  inline:{flexDirection:'row',gap:10,alignItems:'center'},padTop:{marginTop:5},
  info:{backgroundColor:color.light,padding:14,borderRadius:15,gap:7},
  tap:{minWidth:44,minHeight:44,justifyContent:'center',alignItems:'center'},
  rule:{height:StyleSheet.hairlineWidth,backgroundColor:color.border},
  settingsRow:{minHeight:54,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:10,borderBottomColor:color.border,borderBottomWidth:StyleSheet.hairlineWidth},
  status:{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'},dot:{width:8,height:8,borderRadius:4,backgroundColor:color.muted},onDot:{backgroundColor:color.teal}
});
