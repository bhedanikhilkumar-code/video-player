const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function u32(n){return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];}
function frame(id,body){return [...Buffer.from(id),...u32(body.length),0,0,...body];}
function chap(eid,ms,title){const sub=frame('TIT2',[3,...Buffer.from(title)]);return frame('CHAP',[...Buffer.from(eid),0,...u32(ms),...u32(ms+1000),...u32(0xffffffff),...u32(0xffffffff),...sub]);}
const fr=[...chap('c2',90000,'Verse'),...chap('c1',0,'Intro')];
const mp3=[...Buffer.from('ID3'),3,0,0,...ss(fr.length),...fr];
function box(t,payload){const b=Buffer.from(payload);const h=Buffer.alloc(8);h.writeUInt32BE(8+b.length,0);h.write(t,4,'latin1');return Buffer.concat([h,b]);}
function entry(sec,title){const b=Buffer.alloc(9);b.writeBigUInt64BE(BigInt(sec)*10000000n,0);b[8]=title.length;return Buffer.concat([b,Buffer.from(title)]);}
const chpl=box('chpl',Buffer.concat([Buffer.from([1,0,0,0,0,0,0,0,2]),entry(0,'Chapter 1'),entry(125,'Chapter 2')]));
const m4b=[...Buffer.concat([box('ftyp',Buffer.from('M4B \0\0\0\0')),box('moov',box('udta',chpl))])];
require('./round538-harness.cjs')(async({p})=>{
 const r=await p.evaluate(async([a,b])=>[(await window.vpReadId3(new File([new Uint8Array(a)],'a.mp3'))).chapters,(await window.vpReadId3(new File([new Uint8Array(b)],'a.m4b'))).chapters],[mp3,m4b]);
 assert.deepEqual(r,[[{t:0,title:'Intro'},{t:90,title:'Verse'}],[{t:0,title:'Chapter 1'},{t:125,title:'Chapter 2'}]]);
 console.log('PASS the tag reader returns chapters from MP3 (CHAP) and M4B (chpl)');
}).catch(e=>{console.error(e);process.exitCode=1;});
