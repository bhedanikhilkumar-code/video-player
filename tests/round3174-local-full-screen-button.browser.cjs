const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const vis=await p.evaluate(()=>{const b=document.getElementById('lpFullBtn');return !!b&&!b.hidden});assert.equal(vis,true,'Full screen button visible');
await p.evaluate(()=>{window.__fs=0;Object.defineProperty(lpVideo,'requestFullscreen',{value:undefined,configurable:true});Object.defineProperty(lpVideo,'webkitRequestFullscreen',{value:undefined,configurable:true});const fwfs=document.getElementById('lpFullWrap');Object.defineProperty(fwfs,'requestFullscreen',{value:undefined,configurable:true});Object.defineProperty(fwfs,'webkitRequestFullscreen',{value:undefined,configurable:true});lpVideo.webkitEnterFullscreen=()=>{window.__fs++};});
await p.evaluate(()=>lpFullBtn.click());await p.waitForTimeout(200);
assert.equal(await p.evaluate(()=>window.__fs),1,'iPhone call made once');
assert.equal(await p.evaluate(()=>lpFullBtn.textContent.trim()),'Full screen');
console.log('PASS the local player has a Full screen button that works on iPhone too');});
