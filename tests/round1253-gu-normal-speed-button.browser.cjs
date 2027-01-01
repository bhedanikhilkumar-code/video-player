const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpSpeed1Btn').textContent),/\u0ab8\u0abe\u0aae\u0abe\u0aa8\u0acd\u0aaf \u0a9d\u0aa1\u0aaa/);
assert.deepEqual(errors,[]);console.log('PASS Normal speed button in Gujarati');});
