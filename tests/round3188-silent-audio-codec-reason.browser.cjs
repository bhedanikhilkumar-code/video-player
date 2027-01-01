const assert=require('node:assert/strict');
function box(t,payload){const b=Buffer.from(payload);const h=Buffer.alloc(8);h.writeUInt32BE(8+b.length,0);h.write(t,4,'latin1');return Buffer.concat([h,b]);}
const ac3=[...Buffer.concat([box('ftyp',Buffer.from('isom\0\0\0\0')),box('moov',Buffer.from('xxavc1xxac-3xx'))])];
const mkvDts=[0x1a,0x45,0xdf,0xa3,0x80,...Buffer.from('matroska A_DTS')];
const aac=[...Buffer.concat([box('ftyp',Buffer.from('isom\0\0\0\0')),box('moov',Buffer.from('xxmp4axx'))])];
require('./round538-harness.cjs')(async({p})=>{
 const r=await p.evaluate(async(a)=>{const o=[];for(const b of a)o.push((await window.vpSniffMedia(new File([new Uint8Array(b)],'x'))).audio);return o;},[ac3,mkvDts,aac]);
 assert.deepEqual(r,['AC-3','DTS','']);
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.evaluate(async(b)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(b)])));return orig.apply(this,arguments);};
  const d=(k,v)=>Object.defineProperty(lpVideo,k,{value:v,configurable:true});d('webkitAudioDecodedByteCount',0);d('paused',false);d('muted',false);d('volume',0.8);d('currentTime',4);lpVideo.dispatchEvent(new Event('timeupdate'));},ac3);
 await p.waitForFunction(()=>/AC-3/.test(document.getElementById('lpSessionMsg').textContent));
 assert.equal(await p.evaluate(()=>lpSessionMsg.textContent),"No sound: this file's audio is AC-3, which this browser cannot play. Convert the audio to AAC, or open the file in Safari or Edge.");
 console.log('PASS a video with an undecodable audio codec says why it has no sound');
}).catch(e=>{console.error(e);process.exitCode=1;});
