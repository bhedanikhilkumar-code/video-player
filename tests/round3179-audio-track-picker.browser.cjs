const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 assert.equal(await p.evaluate(()=>document.getElementById('lpAudioTrackBtn').hidden),true,'hidden without extra tracks');
 await p.evaluate(()=>{const tr=[{enabled:true,label:'English',language:'en'},{enabled:false,label:'',language:'hi'}];tr.addEventListener=()=>{};Object.defineProperty(lpVideo,'audioTracks',{value:tr,configurable:true});lpVideo.dispatchEvent(new Event('loadedmetadata'));});
 assert.equal(await p.evaluate(()=>document.getElementById('lpAudioTrackBtn').hidden),false);
 assert.equal(await p.evaluate(()=>lpAudioTrackBtn.textContent),'Audio track 1/2 (English)');
 await p.evaluate(()=>lpAudioTrackBtn.click());
 const st=await p.evaluate(()=>({t:lpAudioTrackBtn.textContent,e:[...lpVideo.audioTracks].map(x=>x.enabled)}));
 assert.deepEqual(st,{t:'Audio track 2/2 (hi)',e:[false,true]});
 await p.evaluate(()=>lpAudioTrackBtn.click());
 assert.deepEqual(await p.evaluate(()=>[...lpVideo.audioTracks].map(x=>x.enabled)),[true,false]);
 console.log('PASS the audio track chip appears for multi-track files and cycles tracks');
}).catch(e=>{console.error(e);process.exitCode=1;});
