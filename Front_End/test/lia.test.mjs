import {cuePauses,quietPoints} from '../lia/pauses.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {linkPlayback,linked} from '../lia/sync.js';
import {cues} from '../src/cues.js';
import stories from '../src/stories.json' with {type:'json'};

function fixture(t,id='matriz'){
  globalThis.document=new EventTarget();
  const voice=Object.assign(new EventTarget(),{
    paused:true, ended:false, playbackRate:1,currentTime:0,duration:71,
    async play(){this.paused=false},
    pause(){this.paused=true}
  });
  const avatar={status:'idle',countGloss:{count:0,max:0},speed:0,
    play(script){this.status='playing';if(script)this.script=script},
    pause(){this.status='paused'},stop(){this.status='idle'},setSpeed(x){this.speed=x}};
  const link=linkPlayback(voice,cues[id],()=>avatar,()=>assert.fail('Falha da Lia'),{pauses:cuePauses[id],quiet:quietPoints[id]});
  t.after(()=>{link.dispose();delete globalThis.document});
  return {voice,avatar,link};
}
test('Narração espera a primeira glosa e pausa junto com a Lia',async t=>{
  const {voice,avatar,link}=fixture(t);
  link.ready();
  assert.ok(voice.paused);
  assert.ok(avatar.script.startsWith(cues.matriz[0][2]));
  avatar.countGloss={count:1,max:99};
  await wait(105);
  assert.equal(voice.paused,false);
  assert.ok(voice.playbackRate<=.82);
  link.pause();
  assert.ok(voice.paused);
  assert.equal(avatar.status,'paused');
  link.resume();
  assert.equal(voice.paused,false);
  assert.equal(avatar.status,'playing');
});
test('Salto reposiciona na frase e restaura velocidade nominal ao fechar',t=>{
  const {voice,avatar,link}=fixture(t);
  link.ready();
  link.pause();
  link.seek(10);
  assert.equal(link.index,2);
  assert.equal(voice.currentTime,cues.matriz[2][0]);
  link.changeRate(1.25);
  link.resume();
  assert.ok(avatar.script.startsWith(cues.matriz[2][2]));
  link.dispose();
  assert.equal(voice.playbackRate,1.25);
  assert.equal(linked(voice),undefined);
  assert.ok(voice.paused);
});
test('Última legenda aguarda conclusão dos sinais e permite repetir',async t=>{
  const {voice,avatar,link}=fixture(t);
  link.ready();
  avatar.countGloss={count:99,max:99};
  await wait(100);
  voice.ended=true;
  voice.currentTime=71;
  await wait(100);
  assert.equal(link.index,cues.matriz.length-1);
  assert.equal(link.ended,false);
  avatar.status='idle';
  await wait(100);
  assert.ok(link.ended);
  link.resume();
  assert.equal(voice.currentTime,0);
  assert.equal(link.index,0);
});
test('Ao ocultar a tela, gestos e narração são interrompidos',t=>{
  const {voice,avatar,link}=fixture(t);
  link.ready();
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(avatar.status,'paused');
  assert.ok(voice.paused && !link.playing);
});
test('Pacote local contém todos os sinais, resumos e áudios originais',{skip:!existsSync('public/lia/index.html')},()=>{
  const html=readFileSync('public/lia/index.html','utf8');
  const manifest=JSON.parse(html.match(/const manifest=(.*);/)[1]);
  assert.equal(Object.keys(manifest.summaries).length,10);
  assert.deepEqual(Object.keys(manifest.packs).sort(),stories.map(s=>s.id).sort());
  const words=new Set();
  function blob(file){
    const js=readFileSync('public/lia/'+file,'utf8');
    const [key,data]=JSON.parse('['+js.slice(11,-2)+']');
    assert.equal(key,file);
    return Buffer.from(data,'base64');
  }
  for(const file of Object.values(manifest.assets).flat())assert.ok(blob(file).length);
  for(const item of [manifest.common,...Object.values(manifest.packs)]){
    assert.equal(blob(item.url).length,item.size);
    for(const [word,[start,end]] of Object.entries(item.offsets)){
      assert.ok(start>=0 && end>start && end<=item.size);
      words.add(word);
    }
  }
  assert.equal(words.size,428);
  for(const id of Object.keys(cues)){
    assert.deepEqual(readFileSync('public/lia/'+id+'.mp3'),readFileSync('assets/'+id+'.mp3'));
  }
});

test('O evento de áudio atualiza a legenda mesmo entre ciclos do motor gráfico',async t=>{
  const {voice,avatar,link}=fixture(t);
  link.ready();
  avatar.countGloss={count:1,max:99};
  await wait(100);
  voice.currentTime=cues.matriz[3][0]+.01;
  voice.dispatchEvent(new Event('timeupdate'));
  assert.equal(link.index,3);
  link.pause();
  link.seek(0);
  assert.equal(link.index,0);
  link.dispose();
  assert.equal(linked(voice),undefined);
});

test('Soletração prolongada segura a voz no silêncio e respeita pausa e salto',async t=>{
  const {voice,avatar,link}=fixture(t);
  link.ready();
  avatar.countGloss={count:2,max:99};
  await wait(100);
  voice.currentTime=cues.matriz[1][0]-.18;
  await wait(95);
  assert.equal(link.waitingForSign,true);
  assert.ok(voice.paused && link.playing && avatar.status==='playing');
  link.pause();
  link.resume();
  assert.ok(voice.paused);
  avatar.countGloss={count:7,max:99};
  await wait(95);
  assert.ok(!voice.paused && !link.waitingForSign);
  voice.currentTime=cues.matriz[4][0]-.18;
  await wait(95);
  assert.ok(link.waitingForSign);
  link.seek(0);
  assert.equal(link.waitingForSign,false);
  assert.equal(voice.currentTime,0);
});

test('Ilha de Assunção espera o nome do rio antes de passar ao território Truká',async t=>{
  const {voice,avatar,link}=fixture(t,'ilha-assuncao');
  link.ready();
  avatar.countGloss={count:12,max:81};
  await wait(100);
  voice.currentTime=8.75;
  await wait(80);
  assert.ok(link.waitingForSign && voice.paused);
  assert.ok(voice.currentTime>=8.71 && voice.currentTime<8.74);
  assert.equal(link.index,2);
  avatar.countGloss={count:14,max:81};
  await wait(80);
  assert.ok(voice.paused);
  avatar.countGloss={count:15,max:81};
  await wait(80);
  assert.ok(!link.waitingForSign && !voice.paused);
  voice.currentTime=8.82;
  voice.dispatchEvent(new Event('timeupdate'));
  assert.equal(link.index,3);
});

test('Sinais adiantados aguardam a fala e respeitam a pausa manual',async t=>{
  const {voice,avatar,link}=fixture(t,'ilha-assuncao');
  link.ready();
  avatar.countGloss={count:1,max:81};
  await wait(100);
  voice.currentTime=1.4;
  avatar.countGloss={count:5,max:81};
  await wait(90);
  assert.equal(avatar.status,'paused');
  assert.ok(!voice.paused);
  link.pause();
  voice.currentTime=2.41;
  await wait(90);
  assert.equal(avatar.status,'paused');
  link.resume();
  await wait(90);
  assert.equal(avatar.status,'playing');
  link.dispose();
  assert.ok(voice.paused);
  assert.equal(linked(voice),undefined);
});

test('Captação aguarda Francisco na passagem de baixo volume aos 2,865 s',async t=>{
  const {voice,avatar,link}=fixture(t,'captacao-eixo-norte');
  link.ready();
  avatar.countGloss={count:2,max:77};
  await wait(100);
  voice.currentTime=2.865;
  avatar.countGloss={count:4,max:77};
  link.progress();
  assert.ok(link.waitingForSign && voice.paused);
  assert.equal(link.index,0);
  link.pause();
  avatar.countGloss={count:5,max:77};
  link.progress();
  assert.ok(voice.paused);
  link.resume();
  link.progress();
  assert.ok(!link.waitingForSign && !voice.paused);
  assert.equal(voice.currentTime,2.865);
  voice.currentTime=2.91;
  link.progress();
  assert.equal(link.index,1);
});

test('Um quadro atrasado na Captação limita a fala sem repetir o áudio',async t=>{
  const {voice,avatar,link}=fixture(t,'captacao-eixo-norte');
  link.ready();
  avatar.countGloss={count:1,max:77};
  await wait(100);
  voice.currentTime=3.36;
  avatar.countGloss={count:4,max:77};
  link.progress();
  assert.ok(link.waitingForSign && voice.paused);
  assert.equal(voice.currentTime,3.36);
  assert.equal(link.index,1);
  avatar.countGloss={count:5,max:77};
  link.progress();
  assert.ok(!link.waitingForSign && !voice.paused);
  assert.equal(voice.currentTime,3.36);
});

test('A última glosa aguarda a fala antes de cruzar a próxima legenda',async t=>{
  const {voice,avatar,link}=fixture(t,'captacao-eixo-norte');
  link.ready();
  avatar.countGloss={count:1,max:77};
  await wait(100);
  voice.currentTime=1.6;
  avatar.countGloss={count:4,max:77};
  link.progress();
  assert.equal(avatar.status,'paused');
  assert.ok(!voice.paused);
  voice.currentTime=2.4;
  await wait(90);
  assert.equal(avatar.status,'playing');
  link.seek(10.4);
  assert.equal(voice.currentTime,10.25);
  assert.ok(!link.waitingForSign);
});

test('A glosa já enfileirada no motor não antecipa a legenda do Balneário DG',async t=>{
  const {voice,avatar,link}=fixture(t,'balneario-dg');
  link.ready();
  avatar.countGloss={count:1,max:68};
  await wait(100);
  voice.currentTime=49.38;
  avatar.countGloss={count:58,max:68};
  link.progress();
  assert.equal(avatar.status,'paused');
  avatar.countGloss={count:59,max:68};
  link.progress();
  voice.currentTime=50.45;
  await wait(80);
  assert.equal(avatar.status,'paused');
  assert.equal(link.index,10);
  voice.currentTime=51.5;
  await wait(80);
  assert.equal(avatar.status,'playing');
  assert.ok(!voice.paused);
});
