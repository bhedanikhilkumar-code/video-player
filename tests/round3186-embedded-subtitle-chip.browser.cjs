const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p})=>{
 await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
 assert.equal(await p.evaluate(()=>lpEmbSubBtn.hidden),true,'hidden without embedded subtitle tracks');
 await p.evaluate(()=>{const tr=[{kind:'subtitles',label:'English',language:'en',mode:'disabled'},{kind:'captions',label:'',language:'hi',mode:'disabled'},{kind:'metadata',label:'x',language:'',mode:'disabled'}];tr.addEventListener=()=>{};Object.defineProperty(lpVideo,'textTracks',{value:tr,configurable:true});lpVideo.dispatchEvent(new Event('loadedmetadata'));});
 assert.equal(await p.evaluate(()=>lpEmbSubBtn.hidden),false);
 assert.equal(await p.evaluate(()=>lpEmbSubBtn.textContent),'Embedded subtitles: Off');
 const step=async()=>p.evaluate(()=>{lpEmbSubBtn.click();return {t:lpEmbSubBtn.textContent,m:[...lpVideo.textTracks].map(x=>x.mode)};});
 assert.deepEqual(await step(),{t:'Embedded subtitles: 1/2 (English)',m:['showing','disabled','disabled']});
 assert.deepEqual(await step(),{t:'Embedded subtitles: 2/2 (hi)',m:['disabled','showing','disabled']});
 assert.deepEqual(await step(),{t:'Embedded subtitles: Off',m:['disabled','disabled','disabled']});
 console.log('PASS the embedded subtitle chip steps through the file\'s subtitle tracks and back to off');
}).catch(e=>{console.error(e);process.exitCode=1;});
