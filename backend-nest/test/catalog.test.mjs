import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import stories from '../../Front_End/src/stories.json' with {type:'json'};

const port = 3137;
const base = 'http://127.0.0.1:'+port+'/api/v1';
let server;
before(async()=>{
  server=spawn(process.execPath,['--env-file-if-exists=.env','dist/main.js'],{
    env:{...process.env,PORT:String(port),NODE_ENV:'production'},stdio:'inherit'
  });
  for(let i=0;i<100;i++){
    assert.equal(server.exitCode,null);
    try { await fetch(base+'/health'); return; } catch { await delay(100); }
  }
  throw Error('Tempo esgotado ao iniciar a API');
});
after(async()=>{
  if(server?.exitCode===null){
    const exit=once(server,'exit');
    server.kill('SIGTERM');
    await exit;
  }
});
test('saúde do serviço e do banco',async()=>{
  const r=await fetch(base+'/health');
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{status:'ok'});
});
test('catálogo em ordem, completo e consistente com o acervo local',async()=>{
  const r=await fetch(base+'/stories');
  assert.equal(r.status,200);
  const list=await r.json();
  assert.equal(list.length,stories.length);
  assert.equal(list.filter(s=>s.latitude!==null).length,13);
  assert.deepEqual(list.map(s=>s.id).sort(),stories.map(s=>s.id).sort());
  assert.ok(list.every((s,i)=>!i||s.displayOrder>list[i-1].displayOrder));
  for (const story of list) {
    const detail=await fetch(base+'/stories/'+story.id);
    assert.equal(detail.status,200);
    assert.deepEqual(await detail.json(),story);
  }
});
test('história ausente',async()=>assert.equal((await fetch(base+'/stories/ausente')).status,404));
test('catálogo apenas para leitura',async()=>assert.equal((await fetch(base+'/stories',{method:'POST'})).status,404));
test('catálogo usa cabeçalhos restritos e recusa identificadores inválidos',async()=>{
  const response=await fetch(base+'/stories');
  assert.equal(response.headers.get('x-powered-by'),null);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.equal((await fetch(base+'/stories/'+'z'.repeat(81))).status,404);
});
