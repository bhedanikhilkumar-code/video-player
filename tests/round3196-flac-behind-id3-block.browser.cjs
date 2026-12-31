const assert=require('node:assert/strict');
function u32le(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;}
function blk(type,last,body){return Buffer.concat([Buffer.from([(last?128:0)|type,(body.length>>16)&255,(body.length>>8)&255,body.length&255]),body]);}
const entries=['TITLE=Raabta','ARTIST=Arijit Singh'];
const vorbis=Buffer.concat([u32le(5),Buffer.from('vendo'),u32le(entries.length),...entries.map(e=>Buffer.concat([u32le(Buffer.byteLength(e)),Buffer.from(e)]))]);
const flac=Buffer.concat([Buffer.from('fLaC'),blk(0,false,Buffer.alloc(34)),blk(4,true,vorbis),Buffer.alloc(30)]);
const id3=Buffer.concat([Buffer.from([73,68,51,3,0,0,0,0,0,40]),Buffer.alloc(40)]); // empty ID3v2 block (40 bytes of padding) before fLaC
const file=[...Buffer.concat([id3,flac])];
require('./round538-harness.cjs')(async({p})=>{
  const r=await p.evaluate(async(b)=>{const o=await window.vpReadId3(new File([new Uint8Array(b)],'a.flac'));return o&&{t:o.title,a:o.artist};},file);
  assert.deepEqual(r,{t:'Raabta',a:'Arijit Singh'});
  console.log('PASS a FLAC file with a leading ID3 block still shows its Vorbis tags');
}).catch(e=>{console.error(e);process.exitCode=1;});
