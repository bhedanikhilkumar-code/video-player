const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{window.__fs=0;Object.defineProperty(lpVideo,'requestFullscreen',{value:undefined,configurable:true});Object.defineProperty(lpVideo,'webkitRequestFullscreen',{value:undefined,configurable:true});const fwfs=document.getElementById('lpFullWrap');Object.defineProperty(fwfs,'requestFullscreen',{value:undefined,configurable:true});Object.defineProperty(fwfs,'webkitRequestFullscreen',{value:undefined,configurable:true});lpVideo.webkitEnterFullscreen=()=>{window.__fs++};document.activeElement&&document.activeElement.blur();});
await p.keyboard.press('f');await p.waitForTimeout(300);
const n=await p.evaluate(()=>window.__fs);assert.equal(n,1,'iPhone full screen call count '+n);
console.log('PASS the F key uses the iPhone full-screen call when requestFullscreen is missing');});
