const assert=require('node:assert/strict');
function box(t,payload){const b=Buffer.from(payload);const h=Buffer.alloc(8);h.writeUInt32BE(8+b.length,0);h.write(t,4,'latin1');return Buffer.concat([h,b]);}
const hevcMp4=[...Buffer.concat([box('ftyp',Buffer.from('isom\0\0\0\0')),box('mdat',Buffer.alloc(30)),box('moov',Buffer.from('xxhvc1xx'))])];
const h264Mp4=[...Buffer.concat([box('ftyp',Buffer.from('isom\0\0\0\0')),box('moov',Buffer.from('xxavc1xx'))])];
const mkv=[0x1a,0x45,0xdf,0xa3,0x80,...Buffer.from('matroska')];
const avi=[...Buffer.from('RIFF'),0,0,0,0,...Buffer.from('AVI LIST')];
require('./round538-harness.cjs')(async({p})=>{
 const r=await p.evaluate(async(a)=>{const f=b=>new File([new Uint8Array(b)],'x');const o=[];for(const b of a)o.push(await window.vpSniffMedia(f(b)));return o;},[hevcMp4,h264Mp4,mkv,avi,[1,2,3]]);
 assert.deepEqual(r,[{kind:'MP4',hevc:true,audio:'',video:'HEVC',audioName:''},{kind:'MP4',hevc:false,audio:'',video:'H.264',audioName:''},{kind:'MKV',hevc:false,audio:'',video:'',audioName:''},{kind:'AVI',hevc:false,audio:'',video:'',audioName:''},{kind:'',hevc:false,audio:'',video:'',audioName:''}]);
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.evaluate(async(b)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(b)])));return orig.apply(this,arguments);};Object.defineProperty(lpVideo,'error',{value:{code:4},configurable:true});lpVideo.dispatchEvent(new Event('error'));},mkv);
 await p.waitForFunction(()=>/MKV/.test(document.getElementById('lpSessionMsg').textContent));
 assert.equal(await p.evaluate(()=>lpSessionMsg.textContent),'This MKV file uses a format this browser cannot play. Convert it to an H.264 MP4 with AAC audio.');
 console.log('PASS an unplayable local file gets a reason that names its container or HEVC');
}).catch(e=>{console.error(e);process.exitCode=1;});
