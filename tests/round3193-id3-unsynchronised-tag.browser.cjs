const assert=require('node:assert/strict');
function frame(id,body){const n=body.length;return [...Buffer.from(id),(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255,0,0,...body];}
const artRaw=[255,0,1,255,224,2,3]; // JPEG-like bytes holding FF 00 and FF E0
const apic=[3,...Buffer.from('image/png'),0,3,0,...artRaw];
const raw=[...frame('TIT2',[3,...Buffer.from('Tum Hi Ho')]),...frame('APIC',apic)]; // v2.3: frame sizes are pre-unsync
const frames=[]; // unsynchronise the whole tag body: FF 00 -> FF 00 00, FF E0+ -> FF 00 E0+
raw.forEach((x,i)=>{frames.push(x);const nx=raw[i+1];if(x===255&&(nx===undefined||nx===0||nx>=224))frames.push(0);});
const n=frames.length;
const tag=[73,68,51,3,0,128,(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127,...frames];
require('./round538-harness.cjs')(async({p})=>{
  const r=await p.evaluate(async(b)=>{const o=await window.vpReadId3(new File([new Uint8Array(b)],'a.mp3',{type:'audio/mpeg'}));if(!o||!o.art)return null;const a=new Uint8Array(await o.art.arrayBuffer());return {t:o.title,bytes:Array.from(a)};},tag);
  assert.deepEqual(r,{t:'Tum Hi Ho',bytes:artRaw});
  console.log('PASS an unsynchronised ID3v2.3 tag gives back the exact cover bytes');
}).catch(e=>{console.error(e);process.exitCode=1;});
