import test from 'node:test';
import assert from 'node:assert/strict';
import {matches,command,parseIds,resumeTime} from '../src/actions.js';
import {needsPrecision} from '../src/geo.js';
import {viewport,zoomAt} from '../src/mapView.js';
import {pilotCatalog} from '../src/catalogValidation.js';
import stories from '../src/stories.json' with {type:'json'};

test('busca ignora acentos, pontuação e ordem',()=>{
  assert.ok(matches({title:'O rio',name:'São José'},'jose SAO'));
  assert.deepEqual(stories.filter(s=>matches(s,'matriz')).map(s=>s.id),['matriz','ieadpe']);
});
test('voz em português, ações explícitas e busca',()=>{
  for(const [s,out] of [['Abra o mapa.','map'],['mostrar salvos','saved'],['pausar a história','pause'],
    ['avançar dez segundos','forward'],['voltar 10 segundos','rewind'],['Libras com Lia','lia'],['ouvir','play']]){
    assert.equal(command(s).action,out);
  }
  assert.deepEqual(command('Ouvir a Matriz'),{action:'search',query:'matriz'});
  assert.notEqual(command('não salvar').action,'save');
});
test('dados locais corrompidos e repetidos',()=>{
  for(const raw of ['{',null,'false','{}'])assert.deepEqual(parseIds(raw),[]);
  assert.deepEqual(parseIds('[1,null,"ponte","ponte",""]'),['ponte']);
});
test('retoma apenas a narração em andamento',()=>{
  for(const t of [-1,0,70,99,NaN,Infinity,'x'])assert.equal(resumeTime(t,71),0);
  assert.equal(resumeTime('16.4',71),16.4);
});
test('mapa mantém o foco e os limites de deslocamento',()=>{
  const v=zoomAt({x:0,y:0,zoom:1},3,300,200);
  assert.deepEqual(v,{x:-300,y:-200,zoom:3});
  assert.deepEqual(viewport(7,-9000,100,300,200),{x:-1200,y:0,zoom:5});
  assert.deepEqual(zoomAt(v,1,300,200),{x:0,y:0,zoom:1});
});
test('GPS reduz consumo longe do destino sem oscilar na borda',()=>{
  const target={latitude:0,longitude:0,radius:80};
  const check=(meters,precise)=>needsPrecision({...target,accuracy:5,latitude:meters/111195},[target],precise);
  assert.equal(check(1000,true),false);
  assert.equal(check(600,true),true);
  assert.equal(check(600,false),false);
  assert.equal(check(300,false),true);
});
test('catálogo não substitui transcrição local nem aceita credenciais em vídeos',()=>{
  const changed=stories.map(s=>({...s,transcript:'x',summary:'y',videoUrl:'https://a:b@example.org/filme'}));
  const rows=pilotCatalog(changed,stories);
  assert.equal(rows[0].videoUrl,null);
  assert.equal(rows[0].transcript,stories[0].transcript);
  assert.equal(rows.at(-1).summary,stories.at(-1).summary);
});
