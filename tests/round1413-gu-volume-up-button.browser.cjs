const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpVolUpBtn').textContent),/\u0ab5\u0acb\u0ab2\u0acd\u0aaf\u0ac1\u0aae \u0aa5\u0acb\u0aa1\u0acb \u0ab5\u0aa7\u0abe\u0ab0\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Volume up a little button in Gujarati');});
