const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpMuteStartBtn').textContent),/\u0aae\u0acd\u0aaf\u0ac2\u0a9f \u0a95\u0ab0\u0acb \u0a85\u0aa8\u0ac7 \u0ab6\u0ab0\u0ac2\u0a86\u0aa4\u0aae\u0abe\u0a82 \u0a9c\u0abe\u0a93/);
assert.deepEqual(errors,[]);console.log('PASS Mute and go to start button in Gujarati');});
