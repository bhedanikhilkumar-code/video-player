const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body,flag){return [...Buffer.from(id),...ss(body.length),0,flag||0,...body];}
const art=[255,0,5,255,216,9];                       // original bytes with FF 00
const artEnc=[255,0,0,5,255,216,9];                   // unsynchronised
const apic=[3,...Buffer.from('image/png'),0,3,0];
const frames=[
 ...frame('TIT2',[...ss(5),3,...Buffer.from('Song')],1),            // data-length indicator frame
 ...frame('APIC',[...apic,...artEnc],2)                              // per-frame unsync
];
const n=frames.length;
const tag=[73,68,51,4,0,0,...ss(n),...frames];
require('./round538-harness.cjs')(async({p})=>{
  const r=await p.evaluate(async(b)=>{const o=await window.vpReadId3(new File([new Uint8Array(b)],'a.mp3',{type:'audio/mpeg'}));if(!o)return null;return {t:o.title,bytes:o.art?Array.from(new Uint8Array(await o.art.arrayBuffer())):null};},tag);
  assert.deepEqual(r,{t:'Song',bytes:art});
  console.log('PASS ID3v2.4 frames with a data-length field or their own unsync flag read correctly');
}).catch(e=>{console.error(e);process.exitCode=1;});
