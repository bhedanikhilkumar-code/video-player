const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpUnmuteStartBtn').textContent),/\u0a85\u0ab5\u0abe\u0a9c \u0a9a\u0abe\u0ab2\u0ac1 \u0a95\u0ab0\u0ac0 \u0a9a\u0ab2\u0abe\u0ab5\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Unmute and play button in Gujarati');});
