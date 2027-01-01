const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body){return [...Buffer.from(id),...ss(body.length),0,0,...body];}
const frames=[...frame('TIT2',[3,...Buffer.from('Song')]),...frame('TPE1',[3,...Buffer.from('Asha\u0000Kishore\u0000')])]; // ID3v2.4 multi-value artist
const n=frames.length;
const tag=[73,68,51,4,0,0,...ss(n),...frames];
require('./round538-harness.cjs')(async({p})=>{
  const r=await p.evaluate(async(b)=>{const o=await window.vpReadId3(new File([new Uint8Array(b)],'a.mp3',{type:'audio/mpeg'}));return o&&{t:o.title,a:o.artist};},tag);
  assert.deepEqual(r,{t:'Song',a:'Asha, Kishore'});
  console.log('PASS multi-value ID3v2.4 artists show as a clean comma list, no NUL characters');
}).catch(e=>{console.error(e);process.exitCode=1;});
