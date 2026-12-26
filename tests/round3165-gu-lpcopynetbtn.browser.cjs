const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpCopyNetBtn').textContent),/\u0aa8\u0ac7\u0a9f\u0ab5\u0ab0\u0acd\u0a95 \u0ab8\u0acd\u0aa5\u0abf\u0aa4\u0abf \u0a95\u0ac9\u0aaa\u0abf \u0a95\u0ab0\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Copy network state button in Gujarati');});
