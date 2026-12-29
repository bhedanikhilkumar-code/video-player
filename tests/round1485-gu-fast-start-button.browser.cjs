const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpFastStartBtn').textContent),/\u0a9d\u0aa1\u0aaa\u0ac0 \u0a97\u0aa4\u0abf\u0a8f \u0aab\u0ab0\u0ac0 \u0a9a\u0ab2\u0abe\u0ab5\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Fast replay from start button in Gujarati');});
