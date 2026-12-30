import {cuePauses,quietPoints} from '../lia/pauses.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {distance, storiesInRange, formatDistance} from '../src/geo.js';
import {pilotCatalog} from '../src/catalogValidation.js';
import {cues} from '../src/cues.js';
import stories from '../src/stories.json' with {type:'json'};
import config from '../app.json' with {type:'json'};

const located=stories.filter(s=>s.latitude!==null);
const here={...located[0],accuracy:5};
test('13 pontos geográficos e 10 referências sem GPS',()=>{
  assert.equal(located.length,13);
  assert.equal(stories.length,23);
  assert.equal(new Set(stories.map(s=>s.id)).size,23);
  for(const item of located) {
    assert.equal(storiesInRange({...item,accuracy:5},stories)[0].id,item.id);
  }
});
test('distância e apresentação em português',()=>{
  assert.equal(distance(here,here),0);
  assert.ok(Math.abs(distance({latitude:0,longitude:0},{latitude:0,longitude:1})-111195)<1);
  assert.equal(formatDistance(1500),'1,5 km');
  assert.equal(formatDistance(52),'50 m');
});
test('precisão insuficiente, coordenadas inválidas ou passeio distante',()=>{
  for (const sample of [null, {...here,accuracy:null},{...here,accuracy:76},{...here,accuracy:-1},{...here,accuracy:NaN},{...here,latitude:91},{...here,longitude:190},{...here,latitude:0}]) {
    assert.deepEqual(storiesInRange(sample,stories),[]);
  }
});
test('ordem de proximidade em raios sobrepostos',()=>{
  const near={...here,latitude:here.latitude+.0001,id:'near'};
  assert.deepEqual(storiesInRange(here,[near,here]),[here,near]);
});
test('catálogo remoto mantém ordem e associações mesmo fora de ordem',()=>{
  assert.deepEqual(pilotCatalog(stories.toReversed(),stories).map(s=>s.id),stories.map(s=>s.id));
});
test('atualização incompleta, duplicada ou inválida conserva o catálogo local',()=>{
  for(const data of [null,[],stories.slice(1),[...stories,here],[stories[1],...stories.slice(1)]]) {
    assert.equal(pilotCatalog(data,stories),null);
  }
  for(const invalid of [{radius:-1},{name:''},{latitude:120},{transcript:null}]) {
    assert.equal(pilotCatalog([{...here,...invalid},...stories.slice(1)],stories),null);
  }
});
test('recusa vídeo sem HTTPS',()=>{
  const data=[{...here,videoUrl:'http://exemplo.test/video'},...stories.slice(1)];
  assert.equal(pilotCatalog(data,stories)[0].videoUrl,null);
});
test('ícone opaco 1024 × 1024 e identificadores de distribuição',()=>{
  const icon=readFileSync(config.expo.icon);
  assert.equal(icon.readUInt32BE(16),1024);
  assert.equal(icon.readUInt32BE(20),1024);
  assert.equal(icon[25],2);
  assert.equal(config.expo.android.package,config.expo.ios.bundleIdentifier);
  assert.ok(!config.expo.android.blockedPermissions.includes('android.permission.RECORD_AUDIO'));
  assert.ok(config.expo.plugins.find(p=>p[0]==='expo-speech-recognition')[1].microphonePermission.includes('Voz'));
  assert.ok(config.expo.android.blockedPermissions.includes('android.permission.READ_MEDIA_IMAGES'));
});
for(const {id} of located) test('mídia e legendas de '+id,()=>{
  const audio='assets/'+id+'.mp3';
  assert.ok(statSync(audio).size>100000);
  assert.ok(statSync('assets/'+id+'.jpg').size>1000);
  const lines=cues[id];
  assert.ok(lines.length>2);
  assert.ok(lines.every(([time,text],i)=>text.trim() && time>=0 && (!i||time>lines[i-1][0])));
  if(process.env.CHECK_MEDIA==='1'){
    const seconds=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',audio]));
    assert.ok(lines.at(-1)[0]<seconds);
    const scan=spawnSync('ffmpeg',['-hide_banner','-nostats','-xerror','-i',audio,
      '-af','silencedetect=n=-35dB:d=0.18','-f','null','-'],{encoding:'utf8'});
    assert.equal(scan.status,0);
    const pauses=[...scan.stderr.matchAll(/silence_end: ([.\d]+) \| silence_duration: ([.\d]+)/g)]
      .map(([,end,len])=>[end-len,Number(end)]);
    const intervals=Object.entries(cuePauses[id]||{});
    if(intervals.length){
      const short=spawnSync('ffmpeg',['-hide_banner','-nostats','-xerror','-i',audio,
        '-af','silencedetect=n=-32dB:d=0.04','-f','null','-'],{encoding:'utf8'});
      assert.equal(short.status,0);
      const gaps=[...short.stderr.matchAll(/silence_end: ([.\d]+) \| silence_duration: ([.\d]+)/g)]
        .map(([,end,len])=>[end-len,Number(end)]);
      for(const [at,[from,to]] of intervals){
        assert.ok(lines.some(([time])=>time===Number(at)));
        assert.ok(from<to && gaps.some(([a,b])=>a<from && b>to),'Janela fora do silêncio em '+id+' '+at);
      }
    }
    for(const [at,point] of Object.entries(quietPoints[id]||{})){
      assert.ok(lines.some(([time])=>time===Number(at)));
      assert.ok(Math.abs(at-point)<.4);
      const bytes=execFileSync('ffmpeg',['-v','error','-i',audio,'-ac','1','-ar','16000',
        '-f','f32le','-'],{maxBuffer:8*1024*1024});
      const begin=Math.round(point*16000)-320;
      let sum=0;
      for(let j=begin;j<begin+640;j++)sum+=bytes.readFloatLE(j*4)**2;
      assert.ok(10*Math.log10(sum/640)<-32,'Volume alto em '+id+' '+point);
    }
    lines.forEach(([start],i)=>{
      if(!i || !/[.?!]$/.test(lines[i-1][1].trim()))return;
      assert.ok(pauses.some(([a,b])=>a<start-.28 && b>start+.02),'Pausa sem silêncio em '+id+' '+start);
    });
  }
});
