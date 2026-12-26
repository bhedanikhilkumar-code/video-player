const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body){const n=body.length;return [...Buffer.from(id),(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255,0,0,...body];}
const uslt=[3,...Buffer.from('eng'),...Buffer.from('desc'),0,...Buffer.from('[00:01.00]Pehla line\n[00:04.00]Doosra line')];
const fr=[...frame('TIT2',[3,...Buffer.from('Song')]),...frame('USLT',uslt)];
const mp3=[...Buffer.from('ID3'),3,0,0,...ss(fr.length),...fr];
function box(t,payload){const b=Buffer.from(payload);const h=Buffer.alloc(8);h.writeUInt32BE(8+b.length,0);h.write(t,4,'latin1');return Buffer.concat([h,b]);}
const d=Buffer.concat([Buffer.alloc(8),Buffer.from('Gaana ke bol')]);d.writeUInt32BE(1,0);
const m4a=[...Buffer.concat([box('ftyp',Buffer.from('M4A \0\0\0\0')),box('moov',box('udta',box('meta',Buffer.concat([Buffer.alloc(4),box('ilst',box('\xa9lyr',box('data',d)))]))))])];
require('./round538-harness.cjs')(async({p})=>{
 const r=await p.evaluate(async([a,b])=>[(await window.vpReadId3(new File([new Uint8Array(a)],'a.mp3'))).lyrics,(await window.vpReadId3(new File([new Uint8Array(b)],'a.m4a'))).lyrics],[mp3,m4a]);
 assert.deepEqual(r,['[00:01.00]Pehla line\n[00:04.00]Doosra line','Gaana ke bol']);
 console.log('PASS the tag reader returns embedded lyrics from MP3 and M4A');
}).catch(e=>{console.error(e);process.exitCode=1;});
