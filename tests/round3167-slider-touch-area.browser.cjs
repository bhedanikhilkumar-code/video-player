const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:390,height:800});
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(800);
const r=await p.evaluate(()=>['lpGain','lpEqB','lpBal','lpZoom','vol'].map(i=>{const e=document.getElementById(i);if(!e||!e.offsetParent)return [i,null];const b=e.getBoundingClientRect();return [i,Math.round(b.height)];}).filter(x=>x[1]!==null));
assert.ok(r.length>=3,'sliders found '+JSON.stringify(r));for(const [i,h] of r)assert.ok(h>=36,i+' touch height '+h);
console.log('PASS sliders give a thumb-sized touch area on phones');});
