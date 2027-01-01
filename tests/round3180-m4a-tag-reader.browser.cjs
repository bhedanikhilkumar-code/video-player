const assert=require('node:assert/strict');
function box(t,payload){const b=Buffer.from(payload);const h=Buffer.alloc(8);h.writeUInt32BE(8+b.length,0);h.write(t,4,'latin1');return Buffer.concat([h,b]);}
function data(flag,body){const h=Buffer.alloc(8);h.writeUInt32BE(flag,0);return box('data',Buffer.concat([h,Buffer.from(body)]));}
const item=(t,flag,body)=>box(Buffer.from(t,'latin1').toString('latin1'),data(flag,body));
const ilst=box('ilst',Buffer.concat([item('\xa9nam',1,'Tum Hi Ho'),item('\xa9ART',1,'Arijit Singh'),item('\xa9alb',1,'Aashiqui 2'),item('covr',13,[255,216,255,1,2,3])]));
const meta=box('meta',Buffer.concat([Buffer.alloc(4),ilst]));
const moov=box('moov',box('udta',meta));
const ftyp=box('ftyp',Buffer.from('M4A \0\0\0\0'));
const mdat=box('mdat',Buffer.alloc(40));
const file=[...Buffer.concat([ftyp,mdat,moov])];
require('./round538-harness.cjs')(async({p})=>{
 const r=await p.evaluate(async(b)=>{const o=await window.vpReadId3(new File([new Uint8Array(b)],'a.m4a',{type:'audio/mp4'}));return o&&{t:o.title,a:o.artist,al:o.album,type:o.art&&o.art.type,size:o.art&&o.art.size};},file);
 assert.deepEqual(r,{t:'Tum Hi Ho',a:'Arijit Singh',al:'Aashiqui 2',type:'image/jpeg',size:6});
 const none=await p.evaluate(async(b)=>window.vpReadId3(new File([new Uint8Array(b)],'x.mp4')),[...Buffer.concat([ftyp,mdat])]);
 assert.equal(none,null);
 console.log('PASS the tag reader reads title, artist, album and cover from M4A files');
}).catch(e=>{console.error(e);process.exitCode=1;});
