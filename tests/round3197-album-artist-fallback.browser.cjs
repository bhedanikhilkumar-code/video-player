const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function u32le(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b;}
function blk(type,last,body){return Buffer.concat([Buffer.from([(last?128:0)|type,(body.length>>16)&255,(body.length>>8)&255,body.length&255]),body]);}
function box(t,...c){const body=Buffer.concat(c);const h=Buffer.alloc(8);h.writeUInt32BE(8+body.length);h.write(t,4,'latin1');return Buffer.concat([h,body]);}
// ID3: TPE2 only
const f=(id,t)=>[...Buffer.from(id),...ss(t.length+1),0,0,3,...Buffer.from(t)];
const fr=[...f('TIT2','Song'),...f('TPE2','Lata Mangeshkar')];
const mp3=[73,68,51,4,0,0,...ss(fr.length),...fr];
// FLAC: ALBUMARTIST only
const en=['TITLE=Song','ALBUMARTIST=Lata Mangeshkar'];
const vorbis=Buffer.concat([u32le(5),Buffer.from('vendo'),u32le(en.length),...en.map(e=>Buffer.concat([u32le(Buffer.byteLength(e)),Buffer.from(e)]))]);
const flac=[...Buffer.concat([Buffer.from('fLaC'),blk(0,false,Buffer.alloc(34)),blk(4,true,vorbis)])];
// M4A: aART only
const data=s=>{const d=Buffer.from(s);return box('data',Buffer.from([0,0,0,1,0,0,0,0]),d);};
const ilst=box('ilst',box('\u00a9nam'.replace('\u00a9','\xa9'),data('Song')),box('aART',data('Lata Mangeshkar')));
const m4a=[...Buffer.concat([box('ftyp',Buffer.from('M4A \0\0\0\0')),box('moov',box('udta',box('meta',Buffer.alloc(4),ilst)))])];
require('./round538-harness.cjs')(async({p})=>{
  const r=await p.evaluate(async(a)=>{const out=[];for(const b of a){const o=await window.vpReadId3(new File([new Uint8Array(b)],'x'));out.push(o&&o.artist);}return out;},[mp3,flac,m4a]);
  assert.deepEqual(r,['Lata Mangeshkar','Lata Mangeshkar','Lata Mangeshkar']);
  console.log('PASS files with only an album artist show it as the artist (MP3, FLAC, M4A)');
}).catch(e=>{console.error(e);process.exitCode=1;});
