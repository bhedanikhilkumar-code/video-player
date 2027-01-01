const assert=require('node:assert/strict');
function u32le(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;}
function u32be(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;}
function blk(type,last,body){return Buffer.concat([Buffer.from([(last?128:0)|type,(body.length>>16)&255,(body.length>>8)&255,body.length&255]),body]);}
const entries=['TITLE=Channa Mereya','artist=Arijit Singh','ALBUM=ADHM','LYRICS=Line one\nLine two'];
const vorbis=Buffer.concat([u32le(5),Buffer.from('vendo'),u32le(entries.length),...entries.map(e=>Buffer.concat([u32le(Buffer.byteLength(e)),Buffer.from(e)]))]);
const img=Buffer.from([255,216,255,9,9]);
const pic=Buffer.concat([u32be(3),u32be(10),Buffer.from('image/jpeg'),u32be(0),Buffer.alloc(16),u32be(img.length),img]);
const flac=[...Buffer.concat([Buffer.from('fLaC'),blk(0,false,Buffer.alloc(34)),blk(4,false,vorbis),blk(6,true,pic),Buffer.alloc(30)])];
require('./round538-harness.cjs')(async({p})=>{
 const r=await p.evaluate(async(b)=>{const o=await window.vpReadId3(new File([new Uint8Array(b)],'a.flac'));return o&&{t:o.title,a:o.artist,al:o.album,l:o.lyrics,type:o.art&&o.art.type,size:o.art&&o.art.size};},flac);
 assert.deepEqual(r,{t:'Channa Mereya',a:'Arijit Singh',al:'ADHM',l:'Line one\nLine two',type:'image/jpeg',size:5});
 assert.equal(await p.evaluate(async()=>window.vpReadId3(new File([new Uint8Array([102,76,97,67,128,0,0,34,...new Array(34).fill(0)])],'x.flac'))),null);
 console.log('PASS the tag reader reads title, artist, album, lyrics and cover from FLAC files');
}).catch(e=>{console.error(e);process.exitCode=1;});
