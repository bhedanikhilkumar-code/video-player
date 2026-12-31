const assert=require('node:assert/strict');
function box(t,payload){const b=Buffer.from(payload);const h=Buffer.alloc(8);h.writeUInt32BE(8+b.length,0);h.write(t,4,'latin1');return Buffer.concat([h,b]);}
const mp4=[...Buffer.concat([box('ftyp',Buffer.from('isom\0\0\0\0')),box('moov',Buffer.from('xxhvc1xxmp4axx'))])];
require('./round538-harness.cjs')(async({p})=>{
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 await p.evaluate((b)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(b)])));return orig.apply(this,arguments);};},mp4);
 await p.evaluate(()=>lpInfoBtn278.click());
 await p.waitForFunction(()=>/Format:/.test(document.getElementById('lpInfo278').textContent));
 const t=await p.evaluate(()=>lpInfo278.textContent);
 assert.match(t,/Format: MP4 · HEVC · AAC/);assert.match(t,/Name:/);assert.equal((t.match(/Format:/g)||[]).length,1);
 console.log('PASS File info shows the container and codecs');
}).catch(e=>{console.error(e);process.exitCode=1;});
