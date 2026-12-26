const assert=require('node:assert/strict');
function ss(n){return [(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127];}
function frame(id,body){const n=body.length;return [...Buffer.from(id),(n>>24)&255,(n>>16)&255,(n>>8)&255,n&255,0,0,...body];}
const fr=[...frame('TIT2',[3,...Buffer.from('Kesariya')]),...frame('TPE1',[3,...Buffer.from('Arijit Singh')]),...frame('APIC',[3,...Buffer.from('image/png'),0,3,0,137,80,78,71,13,10,26,10,1])];
const tagBytes=[...Buffer.from('ID3'),3,0,0,...ss(fr.length),...fr];
require('./round538-harness.cjs')(async({p})=>{
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 // Feed a tagged blob through the same playing event the player fires.
 await p.evaluate(async(tb)=>{const orig=window.fetch;window.fetch=function(u){if(String(u)===(lpVideo.currentSrc||lpVideo.getAttribute('src')))return Promise.resolve(new Response(new Blob([new Uint8Array(tb)],{type:'audio/mpeg'})));return orig.apply(this,arguments);};document.dispatchEvent(new Event('vp-local-playing'));},tagBytes);
 await p.waitForFunction(()=>!document.getElementById('lpTagLine').hidden);
 assert.equal(await p.evaluate(()=>lpTagLine.textContent),'Kesariya \u00b7 Arijit Singh');
 const md=await p.evaluate(()=>navigator.mediaSession.metadata&&{t:navigator.mediaSession.metadata.title,a:navigator.mediaSession.metadata.artist,art:navigator.mediaSession.metadata.artwork.length});
 assert.deepEqual(md,{t:'Kesariya',a:'Arijit Singh',art:1});
 const pz=await p.evaluate(()=>lpVideo.poster);assert.match(pz,/^blob:/,'cover art becomes the poster of an audio file');
 console.log('PASS a tagged local MP3 shows its title and artist and sets the lock screen metadata and the poster');
}).catch(e=>{console.error(e);process.exitCode=1;});
