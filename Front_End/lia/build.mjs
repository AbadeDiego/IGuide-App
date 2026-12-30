// Empacota o motor e o dicionário originais uma vez, antes da compilação nativa.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import {cuePauses,quietPoints} from './pauses.js';
import { pack } from './pack.mjs';
import { cues } from '../src/cues.js';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const commit='9ded572c31ba5be4c8b33f64c7fbf024aab449b1';
const digest='6642dd1416d97d82c6524e570de5061ce32ca96f9174b7f554057c8eb7609428';
const cache='.lia-cache';
const source=process.env.IGUIDE_LIA_DIR || cache;
const part=i=>resolve(source,String(i).padStart(3,'0')+'.part');
if (!process.env.IGUIDE_LIA_DIR && !existsSync(part(27))) {
  mkdirSync(cache,{recursive:true});
  const git=(...args)=>execFileSync('git',args,{cwd:cache,stdio:'inherit'});
  git('init','-q');
  git('fetch','-q','--no-tags','--depth=1','https://github.com/AbadeDiego/iGuide.git',commit);
  git('checkout','-q',commit,'--','web/lia');
  for(let i=0;i<28;i++)writeFileSync(part(i),readFileSync(part(i).replace(resolve(cache),resolve(cache,'web/lia'))));
  rmSync(cache+'/web',{recursive:true});
  rmSync(cache+'/.git',{recursive:true});
}
const raw=Buffer.concat(Array.from({length:28},(_,i)=>readFileSync(part(i))));
if(createHash('sha256').update(raw).digest('hex')!==digest) throw Error('Pacote da Lia inválido. Confira a origem ou remova .lia-cache e repita.');
const data=JSON.parse(raw);
if(Object.keys(data.signs).length!==428)throw Error('Dicionário incompleto');
const out='public/lia/';
rmSync(out,{recursive:true,force:true});
const manifest={...pack(data),cuePauses,quietPoints};
for(const id of Object.keys(cues)){
  writeFileSync(out+id+'.mp3',readFileSync('assets/'+id+'.mp3'));
}
const read=file=>readFileSync('lia/'+file,'utf8');
const sync=read('sync.js').replaceAll('export ','');
const engine=read('vlibras.js').replaceAll('export ','');
writeFileSync(out+'idle.html','<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title></title>');
writeFileSync(out+'index.html',read('index.html').replace('/*STYLE*/',()=>read('style.css'))
 .replace('/*PLAYER*/',()=>[
   'const manifest='+JSON.stringify(manifest)+';',
   'const cues='+JSON.stringify(cues)+';',
   sync,engine,read('controls.js')
 ].join('\n')));
console.log('Lia 3D •',Object.keys(manifest.packs).length,'fichas •',Object.keys(data.signs).length,'sinais');
