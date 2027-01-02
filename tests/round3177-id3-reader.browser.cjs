const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body,v4){const n=body.length;const sz=v4?ss(n):[(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255];return [...Buffer.from(id),...sz,0,0,...body];}
const txt=(s,enc=3)=>[enc,...Buffer.from(s,'utf8')];
const png=[137,80,78,71,13,10,26,10,1,2,3];
const apic=[3,...Buffer.from('image/png'),0,3,0,...png];
function tag(v4){const frames=[...frame('TIT2',txt('Kesariya'),v4),...frame('TPE1',txt('Arijit Singh'),v4),...frame('TALB',txt('Brahmastra',3),v4),...frame('APIC',apic,v4)];return [...Buffer.from('ID3'),v4?4:3,0,0,...ss(frames.length),...frames,0,0,0,0];}
require('./round538-harness.cjs')(async({p})=>{
 for(const v4 of [false,true]){
  const bytes=tag(v4);
  const r=await p.evaluate(async(b)=>{const f=new File([new Uint8Array(b)],'a.mp3',{type:'audio/mpeg'});const o=await window.vpReadId3(f);return o&&{t:o.title,a:o.artist,al:o.album,type:o.art&&o.art.type,size:o.art&&o.art.size};},bytes);
  assert.deepEqual(r,{t:'Kesariya',a:'Arijit Singh',al:'Brahmastra',type:'image/png',size:png.length},'v2.'+(v4?4:3));
 }
 const none=await p.evaluate(async()=>[await window.vpReadId3(new File([new Uint8Array(50)],'x.mp3')),await window.vpReadId3(null),await window.vpReadId3(new File([new Uint8Array([73,68,51,3,0,0,0,0,0,5,1,2])],'y.mp3'))]);
 assert.deepEqual(none,[null,null,null]);
 console.log('PASS the ID3 reader returns title, artist, album and cover, and null for untagged files');
}).catch(e=>{console.error(e);process.exitCode=1;});
