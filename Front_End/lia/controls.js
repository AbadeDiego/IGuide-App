const $=s=>document.querySelector(s);
const deck=$('.deck'), audio=$('audio'), caption=$('#subtitles'), panel=$('#panel');
const play=$('#play'), speedButton=$('#speed'), slider=$('#time input');
const dialog=$('#settings'), expand=$('#expand'), cc=$('#cc');
let prefs={},suspended=false,startedSession=false,full=false,closed=false,track,hideTimer,mediaUrl;
const get=(key,fallback)=>prefs[key]??fallback;
let sessionToken;
function sendHost(message){
  message.token=sessionToken;
  if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(message));
  else if(parent!==window)parent.postMessage(message,location.origin);
}
function put(key,value){
  prefs[key]=value;
  sendHost({type:'preferences',prefs});
}
function exitLia(){
  if(closed)return;
  closed=true;
  const time=audio.currentTime,rate=linked(audio)?.nominalRate;
  audio.onloadedmetadata=audio.onerror=null;
  stopLibras();
  audio.pause();
  clearTimeout(hideTimer);
  audio.removeAttribute('src');
  audio.load();
  pending.clear();
  sendHost({type:'exit',time,rate});
}
let keyboard=false;
function reveal(){
  deck.classList.remove('quiet');
  clearTimeout(hideTimer);
  if(full && !dialog.open && !framing.open && !get('reader',false) && (linked(audio)?.playing || !track))
    hideTimer=setTimeout(()=>{
      if(!keyboard && !dialog.open && !framing.open)deck.classList.add('quiet');
    },3200);
}
function setFull(value){
  full=value;
  deck.classList.toggle('full',full);
  expand.textContent=full?'Sair da tela cheia':'Tela cheia';
  sendHost({type:'full',value});
  reveal();
}
const framing=$('#framing');
function installTools(){
  const controls=['zoomLia','xLia','yLia'].map(id=>$('#'+id));
  function setView(values){
    controls.forEach((control,i)=>control.value=values[i]);
  }
  setView(get('framing',[100,0,0]));
  function resize(){
    put('framing',controls.map(el=>el.valueAsNumber));
    current?.fit?.();
  }
  $('#sizeLia').onclick=()=>{framing.showModal();reveal()};
  $('#okLia').onclick=()=>framing.close();
  $('#resetLia').onclick=()=>{setView([100,0,0]);resize()};
  framing.onclose=reveal;
  controls.forEach(el=>el.oninput=resize);
  deck.classList.toggle('contrast',!!get('contrast',false));
  const adjust = deck.querySelector("#captionStyle");
  const tools = deck.querySelector("#captionTools");
  const pages = deck.querySelector("#captionPages");
  const colors = tools.querySelector("#captionColors");
  const ink = tools.querySelector("#customInk");
  const fade = tools.querySelector("#backFade");
  const percent = tools.querySelector("#fadeValue");
  function selectPage(name) {
    colors.hidden = name !== "colors";
    for (const tab of pages.querySelectorAll("button"))
      tab.setAttribute("aria-pressed", String(tab.dataset.page === name));
  }
  pages.onclick = (event) => {
    if (event.target.dataset.page) selectPage(event.target.dataset.page);
  };
  const styleKey = "iguide.libras.captionStyle";
  const saved = get(styleKey, {});
  const style = {
    size: ["large", "extra"].includes(saved.size) ? saved.size : "normal",
    tone: ["high", "light"].includes(saved.tone) ? saved.tone : "default",
    position: saved.position === "top" ? "top" : "bottom",
  };
  function preset() {
    style.ink = style.tone === "light" ? "#000000" : "#ffffff";
    style.fade = style.tone === "default" ? 100 : 0;
  }
  preset();
  if (typeof saved.ink === "string" && /^#[0-9a-f]{6}$/.test(saved.ink))
    style.ink = saved.ink;
  if (Number.isInteger(saved.fade) && saved.fade >= 0 && saved.fade <= 100)
    style.fade = saved.fade;

  // Contorno contrastante quando a cor escolhida se aproxima do fundo.
  function luminance(rgb) {
    return rgb.reduce((sum, channel, i) => {
      const n = channel / 255;
      const linear = n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      return sum + linear * [0.2126, 0.7152, 0.0722][i];
    }, 0);
  }
  function applyStyle() {
    const light = style.tone === "light";
    const alpha = (100 - style.fade) / 100;
    const bg = light ? 255 : 0;
    const fg = luminance(style.ink.slice(1).match(/../g).map(n => parseInt(n, 16)));
    const ratio = Math.min(...[[38, 49, 66], [16, 19, 24]].map(rgb => {
      const fill = luminance(rgb.map(n => bg * alpha + n * (1 - alpha)));
      return (Math.max(fg, fill) + 0.05) / (Math.min(fg, fill) + 0.05);
    }));
    deck.style.setProperty("--caption-ink", style.ink);
    deck.style.setProperty("--caption-fill", `rgba(${bg},${bg},${bg},${alpha})`);
    deck.style.setProperty("--caption-edge", fg > 0.18 ? "#000" : "#fff");
    deck.classList.toggle("outlineCaption", ratio < 4.5);
    ink.value = style.ink;
    fade.value = style.fade;
    percent.value = style.fade + "%";
    fade.setAttribute("aria-valuetext", style.fade + "% transparente");
    ink.parentElement.classList.toggle("customSelected",
      !tools.querySelector('[data-ink="' + style.ink + '"]'));
    deck.dataset.captionSize = style.size;
    deck.dataset.captionTone = style.tone;
    deck.dataset.captionPosition = style.position;
    for (const option of tools.querySelectorAll("button")) {
      const selected =
        option.dataset.size === style.size ||
        option.dataset.tone === style.tone ||
        option.dataset.position === style.position ||
        option.dataset.ink === style.ink;
      if (option.dataset.ink) option.style.setProperty("--ink-sample", option.dataset.ink);
      option.setAttribute("aria-pressed", String(selected));
    }
  }
  applyStyle();
  ink.oninput = () => {
    style.ink = ink.value;
    applyStyle();
    put(styleKey, style);
  };
  fade.oninput = () => {
    style.fade = fade.valueAsNumber;
    applyStyle();
    put(styleKey, style);
  };
  tools.onclick = (event) => {
    const choice = event.target.closest("button");
    if (!choice) return;
    if (choice.dataset.size) style.size = choice.dataset.size;
    if (choice.dataset.tone) {
      style.tone = choice.dataset.tone;
      preset();
    }
    if (choice.dataset.ink) style.ink = choice.dataset.ink;
    if (choice.dataset.position) style.position = choice.dataset.position;
    applyStyle();
    put(styleKey,style);
  };
  adjust.onclick=()=>{
    selectPage('style');
    tools.hidden=false;
    adjust.setAttribute('aria-expanded','true');
    dialog.showModal();
    reveal();
  };
  $('#done').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    adjust.setAttribute('aria-expanded','false');
    adjust.focus({preventScroll:true});
    reveal();
  };
}
function clock(t){
  t=Math.floor(t||0);
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
}
function paint(){
  const link=linked(audio);
  if(!link)return;
  const text=track[link.index]?.[1]||'';
  caption.hidden=!get('captions',true)||link.ended||!text;
  if(caption.textContent!==text)caption.textContent=text;
  play.textContent=link.playing?'Pausar':link.ended?'Repetir':'Retomar';
  play.setAttribute('aria-label',play.textContent+' áudio e Libras');
  speedButton.textContent=String(link.nominalRate).replace('.',',')+'×';
  $('#message').textContent=link.message;
  $('#elapsed').textContent=clock(audio.currentTime);
  $('#duration').textContent=clock(audio.duration);
  slider.max=audio.duration||1;
  if(!slider.matches(':active'))slider.value=audio.currentTime;
  slider.setAttribute('aria-valuetext',clock(audio.currentTime)+' de '+clock(audio.duration));
}
function onPause(){
  suspended=true;
  linked(audio)?.pause();
  if(!track)$('#signDock iframe')?.contentWindow?.vlibras?.pause();
  reveal();
}
function actionBack(){
  if(framing.open)framing.close();
  else if(dialog.open)dialog.close();
  else if(full)setFull(false);
  else exitLia();
}
function bind(doc){
  doc.addEventListener('pointerdown',()=>{keyboard=false;reveal()},true);
  doc.addEventListener('pointermove',e=>{if(e.pointerType==='mouse' && (e.movementX||e.movementY)){keyboard=false;reveal()}},true);
  doc.addEventListener('focusin',reveal);
  doc.addEventListener('keydown',e=>{
    keyboard=true;
    reveal();
    if(e.key==='Escape'){e.preventDefault();actionBack()}
    if(e.code==='Space' && e.target===doc.body && track){e.preventDefault();play.click()}
  });
}
bind(document);
document.addEventListener('guideframe',e=>bind(e.detail.doc));
document.addEventListener('visibilitychange',()=>{if(document.hidden)onPause()});
window.addEventListener('pagehide',exitLia);
expand.onclick=()=>setFull(!full);
let lastSecond=-1;
audio.addEventListener('timeupdate',()=>{
  paint();
  if(closed || !linked(audio) || lastSecond===Math.floor(audio.currentTime))return;
  lastSecond=Math.floor(audio.currentTime);
  sendHost({type:'progress',time:audio.currentTime,rate:linked(audio).nominalRate});
});
let previousPlaying=false;
audio.addEventListener('guidechange',()=>{
  paint();
  const playing=!!linked(audio)?.playing;
  if(playing!==previousPlaying){
    previousPlaying=playing;
    reveal();
  }
});
audio.addEventListener('pause',()=>{
  if(!audio.ended && linked(audio)?.playing && !linked(audio).waitingForSign && !audio.seeking && audio.paused && !linked(audio).message)onPause();
});
play.onclick=()=>{
  const link=linked(audio);
  if(!link)return;
  suspended=false;
  if(link.playing)link.pause();else link.resume();
};
cc.onclick=()=>{
  put('captions',!get('captions',true));
  cc.setAttribute('aria-pressed',String(prefs.captions));
  paint();
};
speedButton.onclick=()=>{
  const link=linked(audio);
  if(!link)return;
  link.changeRate(link.nominalRate===1?1.25:link.nominalRate===1.25?.8:1);
  paint();
};
for(const button of document.querySelectorAll('[data-jump]')){
  button.onclick=()=>linked(audio)?.seek(Math.max(0,Math.min(audio.duration,audio.currentTime+Number(button.dataset.jump))));
}
slider.onchange=()=>linked(audio)?.seek(slider.valueAsNumber);
window.liaCommand=async function(message){
  if(closed)return;
  if(message.type==='pause')return onPause();
  if(message.type==='back')return actionBack();
  if(message.type==='close')return exitLia();
  if(message.type==='full')return setFull(message.value);
  if(message.type!=='open'||startedSession||!Object.hasOwn(manifest.packs,message.id))return;
  startedSession=true;
  sessionToken=message.token;
  const id=message.id;
  prefs=message.prefs||{};
  installTools();
  track=cues[id];
  cc.setAttribute('aria-pressed',String(get('captions',true)));
  for(const e of [cc,$('#captionStyle'),$('#time'),$('#transport')])e.hidden=!track;
  try{
    const library=loadLibrary(id);
    library.catch(()=>{});
    if(track){
      mediaUrl=id+'.mp3';
      await new Promise((ok,fail)=>{
        audio.onloadedmetadata=ok;
        audio.onerror=fail;
        audio.src=mediaUrl;
      });
      if(closed)return;
      audio.currentTime=message.time>=audio.duration-.1 ? 0 : message.time||0;
      audio.playbackRate=message.rate||1;
      audio.onerror=()=>status('Não foi possível reproduzir a narração.');
    }
    $('#librasStatus').textContent='';
    await openLibras({id},track?audio:null,library);
    if(suspended)onPause();
    paint();
  }catch{if(!closed)status('Não foi possível preparar a tradução local.')}
};
window.addEventListener('message',e=>{if(e.source===parent && e.origin===location.origin && parent!==window)window.liaCommand(e.data)});
sendHost({type:'boot'});
