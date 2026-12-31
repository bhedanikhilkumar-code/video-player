const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpSpeedUpBtn').textContent),/\u0aa5\u0acb\u0aa1\u0ac0 \u0a9d\u0aa1\u0aaa \u0ab5\u0aa7\u0abe\u0ab0\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Speed up button in Gujarati');});
