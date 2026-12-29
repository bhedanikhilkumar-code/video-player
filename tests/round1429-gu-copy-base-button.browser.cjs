const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpCopyBaseBtn').textContent),/\u0a8f\u0a95\u0acd\u0ab8\u0acd\u0a9f\u0ac7\u0a82\u0ab6\u0aa8 \u0ab5\u0abf\u0aa8\u0abe \u0aa8\u0abe\u0aae \u0a95\u0ac9\u0aaa\u0abf \u0a95\u0ab0\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Copy name without extension button in Gujarati');});
