import React, {useState} from 'react';
import {Alert, Image, Linking, PanResponder, Platform, Pressable, StyleSheet, View} from 'react-native';
import {Type} from './Type';
import {usePalette} from './theme';
import {Button,PlaceRow} from './MobileUI';
import {viewport,zoomAt} from './mapView';

const maps = {
  regional: {label:'Município', image:require('../assets/mapa-regional.png'), west:-39.43,east:-39.15,north:-8.41,south:-8.57,ratio:1150/730},
  centro: {label:'Centro', image:require('../assets/mapa.png'), west:-39.3258,east:-39.2805,north:-8.4795,south:-8.527,ratio:1.33}
};
function pixelPoint(coords,map,width,height) {
  if (!coords) return null;
  const x=(coords.longitude-map.west)/(map.east-map.west)*width;
  const y=(map.north-coords.latitude)/(map.north-map.south)*height;
  return x>=0 && y>=0 && x<=width && y<=height ? {x,y} : null;
}
// Agrupa os alvos de toque próximos sem deslocar cada ponto para um endereço fictício.
function mapGroups(stories,map,width,height) {
  const groups=[];
  for (const story of stories) {
    const point=pixelPoint(story,map,width,height);
    if (!point) continue;
    const nearby=groups.find(g=>Math.abs(g.x-point.x)<46 && Math.abs(g.y-point.y)<46);
    if (nearby) nearby.stories.push(story);
    else groups.push({...point,stories:[story]});
  }
  return groups;
}
const initial={zoom:1,x:0,y:0};
function span(touches){
  const [a,b]=touches;
  return b?Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY):0;
}
function directions(story){
  const target=story.latitude+','+story.longitude;
  const prefix=Platform.OS==='ios'?'https://maps.apple.com/?daddr=':'https://www.google.com/maps/dir/?api=1&destination=';
  Linking.openURL(prefix+target).catch(()=>Alert.alert('Não foi possível abrir a rota.'));
}
export function CabroboMap({stories,unlocked,position,onOpen}) {
  const color=usePalette();
  const s=React.useMemo(()=>styles(color),[color]);
  const [view,setView]=useState(initial);
  const [region,setRegion]=useState('regional');
  const [groupId,setGroupId]=useState(null);
  const [width,setWidth]=useState(300);
  const map=maps[region], height=width/map.ratio;
  const {zoom,x,y}=view;
  const groups=mapGroups(stories,map,width*zoom,height*zoom);
  const ref=React.useRef(view);
  ref.current=view;
  const gesture=React.useMemo(()=>{
    let start,base;
    return PanResponder.create({
      onMoveShouldSetPanResponder:(_,g)=>g.numberActiveTouches===2 || (ref.current.zoom>1 && Math.abs(g.dx)+Math.abs(g.dy)>6),
      onPanResponderGrant:e=>{start=ref.current;base=span(e.nativeEvent.touches)},
      onPanResponderMove:(e,g)=>{
        const current=span(e.nativeEvent.touches);
        if(current && !base){base=current;start=ref.current}
        if(current && base)setView(zoomAt(start,start.zoom*current/base,width,height));
        else if(!base)setView(viewport(start.zoom,start.x+g.dx,start.y+g.dy,width,height));
      }
    });
  },[width,height]);
  const group=groups.find(g=>g.stories[0].id===groupId);
  const user=pixelPoint(position,map,width*zoom,height*zoom);
  function center(){
    const point=pixelPoint(position,map,width*3,height*3);
    if(point)setView(viewport(3,width/2-point.x,height/2-point.y,width,height));
  }
  return <View style={s.wrapper}>
    <View style={s.tabs}>{Object.entries(maps).map(([key,m])=>
      <Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:region===key}} style={[s.tab,region===key && s.selected]}
        onPress={()=>{setRegion(key);setGroupId(null);setView(initial);}}><Type style={s.label}>{m.label}</Type></Pressable>)}</View>
    <View {...gesture.panHandlers} onLayout={e=>{setWidth(e.nativeEvent.layout.width);setView(initial)}} style={[s.map,{aspectRatio:map.ratio}]}>
      <Image source={map.image} accessible={false} resizeMode="stretch" style={{position:"absolute",left:x,top:y,width:width*zoom,height:height*zoom}}/>
      {groups.map(g=>{
        const first=g.stories[0], several=g.stories.length>1;
        const ready=g.stories.every(story=>unlocked.includes(story.id));
        const left=x+g.x,top=y+g.y;
        if(left<0||top<0||left>width||top>height)return null;
        return <Pressable key={first.id} accessibilityRole="button"
          accessibilityLabel={several?'Ver '+g.stories.length+' pontos: '+g.stories.map(x=>x.name).join(', '):first.name}
          onPress={()=>{color.feedback();setGroupId(groupId===first.id?null:first.id)}} accessibilityState={{expanded:first.id===groupId}} style={[s.marker,{left:Math.max(0,Math.min(width-44,left-22)),top:Math.max(0,Math.min(height-44,top-22))}]}>
          <Image source={first.photo} style={[s.photo,ready && s.done]}/>
          {several&&<View style={s.dot}><Type style={s.number}>{g.stories.length}</Type></View>}</Pressable>;
      })}
      {user && <View pointerEvents="none" style={[s.gps,{left:x+user.x-6,top:y+user.y-6}]}/>}
    </View>
    <View style={s.caption}>
      <Pressable accessibilityRole="button" accessibilityLabel="Diminuir mapa" disabled={zoom<=1} style={s.tool} onPress={()=>setView(zoomAt(view,zoom-1,width,height))}><Type style={s.label}>−</Type></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Redefinir mapa" style={s.tool} onPress={()=>setView(initial)}><Type style={s.label}>{Math.round(zoom*100)}%</Type></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Ampliar mapa" disabled={zoom>=5} style={s.tool} onPress={()=>setView(zoomAt(view,zoom+1,width,height))}><Type style={s.label}>+</Type></Pressable>
      {user&&<Pressable accessibilityRole="button" style={s.tool} onPress={center}><Type style={s.label}>Onde estou</Type></Pressable>}
    </View>
    <View style={s.caption}><Type style={s.hint}>Toque nas fotos para ver os locais.</Type>
      <Pressable accessibilityRole="link" style={s.link} onPress={()=>Linking.openURL('https://www.openstreetmap.org/copyright')}><Type style={s.credit}>© OpenStreetMap</Type></Pressable></View>
    {group && group.stories.map(story=><View key={story.id} style={{gap:6}}>
      <PlaceRow story={story} unlocked={unlocked.includes(story.id)} position={position} onOpen={onOpen}/>
      <Button secondary icon="map" label={'Como chegar · '+story.name} onPress={()=>directions(story)}/>
    </View>)}
  </View>;
}
const styles=color=>StyleSheet.create({
  tool:{minWidth:48,minHeight:46,paddingHorizontal:10,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:color.light},
  photo:{width:37,height:37,borderRadius:20,borderWidth:3,borderColor:'white'},
  wrapper:{gap:5},tabs:{flexDirection:'row',padding:3,backgroundColor:color.light,borderRadius:14},
  tab:{flex:1,minHeight:44,borderRadius:11,alignItems:'center',justifyContent:'center'},selected:{backgroundColor:color.paper},
  label:{fontSize:14,fontWeight:'600',color:color.navy},map:{width:'100%',backgroundColor:'#eeeee4',borderRadius:16,overflow:'hidden'},
  image:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},marker:{position:'absolute',width:44,height:44,alignItems:'center',justifyContent:'center'},
  dot:{position:'absolute',right:-2,top:-2,minWidth:23,height:23,paddingHorizontal:4,borderRadius:16,alignItems:'center',justifyContent:'center',backgroundColor:"#111641",borderWidth:2,borderColor:'white'},
  done:{borderColor:"#13845D"},number:{fontSize:12,fontWeight:'600',color:'white'},gps:{position:'absolute',width:12,height:12,borderRadius:6,backgroundColor:'#3678C9',borderWidth:2,borderColor:'white'},
  caption:{flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between',flexWrap:'wrap'},hint:{flexShrink:1,color:color.muted,fontSize:12},
  link:{minHeight:44,justifyContent:'center'},credit:{fontSize:11,color:color.muted},option:{minHeight:48,padding:10,justifyContent:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:color.border}
});
