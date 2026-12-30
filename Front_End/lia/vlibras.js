// Lia adaptada de Hosana. Motor e dicionário do VLibras (projeto iGuide).
// Scripts locais entregam dados, sem fetch de file:// ou permissões universais.
let current;
const pending=new Map();
function acceptBlob(url,encoded){
  const request=pending.get(url);
  if (!request) return;
  if(Uint8Array.fromBase64){
    request.resolve(new Blob([Uint8Array.fromBase64(encoded)]));
    return;
  }
  const chunks=[];
  for(let i=0;i<encoded.length;i+=65536){
    const part=atob(encoded.slice(i,i+65536));
    const bytes=new Uint8Array(part.length);
    for(let j=0;j<part.length;j++)bytes[j]=part.charCodeAt(j);
    chunks.push(bytes);
  }
  request.resolve(new Blob(chunks));
}
function resource(url){
  if(!pending.has(url)){
    const script=document.createElement('script');
    let resolve,reject;
    const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail});
    pending.set(url,{promise,resolve});
    script.onerror=()=>{pending.delete(url);reject(Error('Recurso local indisponível'));script.remove()};
    script.onload=()=>script.remove();
    script.src=url;
    document.head.append(script);
  }
  return pending.get(url).promise;
}
async function loadLibrary(id) {

  const assets = {}, signs = Object.create(null);
  const groups = [manifest.common, manifest.packs[id]].filter(Boolean);
  await Promise.all([
    ...Object.entries(manifest.assets).map(async ([name,parts]) => {
      // Lotes curtos limitam o pico de memória sem alterar o modelo.
      const blobs=[];
      for(let i=0;i<parts.length;i+=3){
        if(closed)throw Error('Encerrado');
        blobs.push(...await Promise.all(parts.slice(i,i+3).map(resource)));
      }
      assets[name]=new Blob(blobs);
    }),
    ...groups.map(async ({url, offsets, size}) => {
      const blob = await resource(url);
      if (blob.size !== size) {
        pending.delete(url);
        throw Error("Sinais incompletos");
      }
      for (const [word, [start,end]] of Object.entries(offsets))
        signs[word] = blob.slice(start,end);
    })
  ]);
  return { ...manifest, assets, signs, pauses:manifest.cuePauses[id], quiet:manifest.quietPoints[id] };
}

function status(text) {
  const label = document.querySelector('#librasStatus') || document.querySelector('#guideLibrasStatus');
  if (label) label.textContent = text;
  if(text)sendHost({type:'failure',message:text,time:audio.currentTime,rate:linked(audio)?.nominalRate});
  const transcript = document.querySelector("#transcript");
  if (text && transcript) transcript.open = true;
}
export function stopLibras() {
  const last = current;
  if (!last) return;
  last.link?.dispose();
  last.abort.abort();
  clearTimeout(last.timeout);
  last.cleanup?.();
  current = null;
  last.urls.forEach(url => URL.revokeObjectURL(url));
  last.urls.clear();
  last.dock.replaceChildren();
  last.dock.hidden = true;
  last.dock.classList.remove("loading");
  last.trigger?.setAttribute("aria-expanded","false");
  status("");
}
export async function openLibras(place, audio,libraryTask) {
  if (current) return stopLibras();
  const dock = document.getElementById("signDock");
  if (!dock || !place) return status("Abra um atrativo em Conhecer e toque em Libras.");
  const trigger = document.querySelector('main .librasLink');
  trigger?.setAttribute("aria-expanded","true");
  const abort = new AbortController();
  const session = current = {dock,trigger,abort,urls:new Map()};
  const frame = document.createElement("iframe");
  frame.title = "VLibras · Tradução em Língua Brasileira de Sinais";
  const toolbar = document.createElement("div");
  toolbar.className = "localTools";
  toolbar.innerHTML = '<strong>iGuide · Lia</strong><button type="button" aria-label="Fechar Libras">×</button>';
  toolbar.querySelector("button").onclick = () => {exitLia()};
  const quality = document.createElement("select");
  quality.setAttribute("aria-label","Qualidade do avatar");
  quality.innerHTML = '<option value="auto">Auto</option><option value="low">Leve</option><option value="high">Nítido</option>';
  quality.value = ["low","high"].includes(get("iguide.render"))?get("iguide.render"):"auto";
  toolbar.insertBefore(quality,toolbar.querySelector("button"));
  const progress = document.createElement("div");
  progress.className="localLoad";
  progress.setAttribute("role","status");
  progress.textContent="Preparando o avatar…";
  dock.hidden=false;
  dock.classList.add("loading");
  const loaded=new Promise((resolve,reject)=>{
    frame.onload=resolve;
    frame.onerror=reject;
    frame.srcdoc="<!doctype html><html lang=pt-BR><body></body></html>";
  });
  dock.append(toolbar,frame,progress);
  let library;
  try {
    const deadline = new Promise((_,reject) => {
      session.timeout = setTimeout(() => reject(Error("Tempo esgotado")),120000);
    });
    const payload = Promise.race([Promise.all([loaded,libraryTask]),deadline]);
    const [,bundle] = await payload;
    clearTimeout(session.timeout);
    if(current!==session)return;
    library=bundle;
  } catch {
    if(current===session){
      stopLibras();
      status("Pacote local indisponível. Tente abrir a história de novo.");
    }
    return;
  }
  const doc = frame.contentDocument, view = frame.contentWindow;
  dock.dispatchEvent(new CustomEvent("guideframe",{bubbles:true,detail:{doc,signal:abort.signal}}));
  const track = cues[place.id];
  doc.documentElement.lang="pt-BR";
  doc.title="VLibras";
  const fail = (message) => {
    if (current!==session) return;
    stopLibras();
    status(typeof message==="string" ? message : "Não foi possível iniciar a tradução. Feche outras abas e tente novamente. O texto está disponível abaixo.");
  };
  if (audio && track) session.link = linkPlayback(audio,track,()=>view.vlibras,fail,library);
  session.timeout = setTimeout(()=>fail("O avatar demorou a iniciar. Verifique a aceleração gráfica e tente novamente."),120000);
  requestAnimationFrame(()=>{
    if(current!==session)return;
    const box=dock.getBoundingClientRect();
    if(box.bottom>innerHeight-85 && !dock.closest(".cinema"))
      dock.scrollIntoView({block:"center",behavior:"instant"});
    setTimeout(start,40);
  });
  function start(){
    if(current!==session)return;
    try {
      if(!view.WebAssembly || !doc.createElement("canvas").getContext("webgl"))
        return fail("O avatar precisa de WebGL e WebAssembly. Verifique o suporte do aparelho.");
      const {assets, signs, summaries} = library;
      function file(key, data, type="application/octet-stream") {
        if(!session.urls.has(key)) {
          const blob = data ? data.slice(0,data.size,type) : new Blob([],{type});
          session.urls.set(key,URL.createObjectURL(blob));
        }
        return session.urls.get(key);
      }
      const sheet=doc.createElement("style");
      sheet.textContent="body{margin:0;background:#fff;overflow:hidden}#scene{position:absolute;left:50%;top:50%;transform-origin:center}canvas{width:100%!important;height:100%!important}";
      doc.head.append(sheet);
      doc.body.innerHTML='<div id="scene"></div>';
      const scene = doc.getElementById("scene");
      let adaptive = (navigator.deviceMemory||6)>=4 && (navigator.hardwareConcurrency||4)>=4;
      let frames=0,started=0,slow=0;
      function sample(now){
        if(current!==session)return;
        if(!document.hidden && view.vlibras?.status==='playing' && quality.value==='auto'){
          if(!started)started=now;
          frames++;
          if(now-started>=2500){
            const fps=1000*frames/(now-started);
            slow=fps<19?slow+1:0;
            if(adaptive && slow>=2){adaptive=false;fit()}
            if(!adaptive && fps>51 && (navigator.deviceMemory||6)>=4 && (navigator.hardwareConcurrency||4)>=4 && !session.limited){adaptive=true;fit()}
            if(slow>=2)session.limited=true;
            frames=started=0;
          }
        }else frames=started=0;
        session.animation=view.requestAnimationFrame(sample);
      }
      session.animation=view.requestAnimationFrame(sample);
      session.cleanup=()=>{
        try{
          view.cancelAnimationFrame(session.animation);
          if(view.vlibras?.isLoaded)view.vlibras.stop();
          session.game?.Module?.pauseMainLoop?.();
        }catch{}
        pending.clear();
      };
      session.fit=fit;
      function fit() {
        const high = quality.value === "high" || (quality.value==="auto" && adaptive);
        const height = Math.max(1,Math.min(view.innerHeight,view.innerWidth*1.55));
        const pixels = Math.min(high ? 900 : 430, height * (high ? 1.6 : 1));
        scene.style.height = Math.round(pixels)+"px";
        scene.style.width = Math.round(pixels * Math.min(1.24,view.innerWidth/height))+"px";
        const [z,x,y]=get('framing',[100,0,0]);
        scene.style.left=(50+x)+'%';
        scene.style.top=(50+y)+'%';
        scene.style.transform = "translate(-50%,-50%) scale("+(height*z/(100*pixels))+")";
      }
      quality.onchange=()=>{fit();put("iguide.render",quality.value)};
      view.addEventListener("resize",fit,{signal:abort.signal});
      fit();
      const loader=doc.createElement("script");
      // Preparar um lote pequeno por vez, antes do primeiro gesto. O leitor
      // de sinais abaixo continua disponível se a carga antecipada não terminar.
      const order=track ? track.map(c=>c[2]).join(" ") : summaries[place.id] || "";
      const queue=[...new Set(order.trim().split(/\s+/))].filter(word=>Object.hasOwn(signs,word));
      let cursor=0;
      function prepare(){
        if(current!==session||abort.signal.aborted||view.vlibras?.isLoaded)return;
        const limit=performance.now()+3;
        while(cursor<queue.length && performance.now()<limit){
          const word=queue[cursor++];
          file("sign/"+word,signs[word]);
        }
        if(cursor<queue.length) view.setTimeout(prepare,18);
      }
      view.setTimeout(prepare,0);
      loader.src=file("loader",assets["unity-loader.js"],"text/javascript");
      loader.onerror=()=>fail("O aparelho bloqueou o motor do VLibras.");
      view.addEventListener("error",()=>fail(),{signal:abort.signal});
      const base="https://dicionario2.vlibras.gov.br/2018.3.1/WEBGL/";
      // O Unity usa XMLHttpRequest para consultar o dicionário. Apenas o iframe do
      // avatar resolve os sinais localmente. Sinais ausentes usam a soletração do motor.
      const open=view.XMLHttpRequest.prototype.open;
      view.XMLHttpRequest.prototype.open=function(method,url,...rest){
        if(typeof url==="string" && url.startsWith(base)){
          const word=decodeURIComponent(url.slice(base.length).split("?")[0]);
          url=file("sign/"+word,signs[word]);
        }
        return open.call(this,method,url,...rest);
      };
      loader.onload=()=>{
        if(current!==session)return;
        try {
          const game=view.UnityLoader.instantiate("scene",file("build",assets["playerweb.json"],"application/json"),{
            compatibilityCheck:(_,ok)=>ok(),
            onProgress:(_,n)=>{progress.textContent=n>=1?"Iniciando o avatar…":"Carregando VLibras · "+Math.round(100*n)+"%"}
          });
          session.game=game;
          game.Module.resolveBuildUrl=path=>{
            const id=path.split("?")[0];
            return assets[id]?file(id,assets[id]):path;
          };
          const send=(method,value)=>{
            if(current===session)game.SendMessage("PlayerManager",method,value);
          };
          const player=view.vlibras={
            status:"idle",countGloss:{count:0,max:0},isLoaded:false,
            play(gloss){if(gloss)send("playNow",gloss);else send("setPauseState",0)},
            pause(){send("setPauseState",1)},
            stop(){send("stopAll")},
            setSpeed(rate){send("setSlider",rate)}
          };
          const summary=summaries[place.id];
          let control;
          if(!session.link){
            control=document.createElement("button");
            control.type="button";control.textContent="Pausar";
            control.onclick=()=>{
              if(player.status==="playing")player.pause();
              else if(player.status==="paused")player.play();
              else player.play(summary);
            };
            toolbar.insertBefore(control,quality);
            control.disabled=true;
          }
          view.onPlayingStateChange=(playing,paused,_,loading)=>{
            if(paused==="True")player.status="paused";
            else if(playing==="True")player.status="playing";
            else if(loading!=="True")player.status="idle";
            if(control)control.textContent=player.status==="paused"?"Retomar":player.status==="playing"?"Pausar":"Repetir";
          };
          view.CounterGloss=(count,max)=>{
            player.countGloss={count:Number(count),max:Number(max)};
            // Não reentrar no Unity com setPauseState no callback do motor.
            queueMicrotask(()=>{if(current===session)session.link?.progress()});
          };
          view.GetAvatar=view.FinishWelcome=()=>{};
          view.onLoadPlayer=()=>{
            if(current!==session||player.isLoaded)return;
            player.isLoaded=true;
            send("setBaseUrl",base);
            setTimeout(()=>{
              if(current!==session)return;
              clearTimeout(session.timeout);
              send("Change","hosana");
              send("setSubtitlesState",0);
              doc.querySelector("canvas")?.addEventListener("webglcontextlost",()=>fail("O navegador interrompeu o motor 3D. Toque em Libras para reiniciar."),{once:true,signal:abort.signal});
              dock.classList.remove("loading");
              progress.remove();
              // Os URLs e o dicionário por ficha bastam após o início.
              pending.clear();
              for(const name of Object.keys(assets))delete assets[name];
              sendHost({type:"ready"});
              if(session.link)session.link.ready();
              else if(summary){control.disabled=false;player.setSpeed(.82);if(!suspended)player.play(summary)}
              else fail("Esta ficha não tem tradução preparada.");
            },500);
          };
        } catch {fail()}
      };
      doc.head.append(loader);
    } catch {fail()}
  }
}
